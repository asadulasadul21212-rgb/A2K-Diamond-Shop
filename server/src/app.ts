import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import cookieParser from 'cookie-parser';
import {
  UserStore,
  membershipOf,
  ordersOf,
  toPublicUser,
  walletBalanceCentsOf,
  type StoredOrder,
  type StoredUser
} from './store.js';
import { DIAMOND_PACKAGES, MEMBERSHIP_PLANS, VIP_OFFERS } from './catalog.js';
import {
  RateLimiter,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  hashPassword,
  signSessionToken,
  validateEmail,
  validatePassword,
  validateUsername,
  verifyPassword,
  verifySessionToken,
  type FieldErrors
} from './security.js';

interface AppOptions {
  dataDir?: string;
}

interface AuthedRequest extends Request {
  user?: StoredUser;
}

const LOGIN_LIMIT = 8;
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const REGISTER_LIMIT = 20;
const REGISTER_WINDOW_MS = 60 * 60 * 1000;

export interface AppBundle {
  app: express.Express;
  store: UserStore;
  limiters: { loginByIp: RateLimiter; loginByIdentifier: RateLimiter; register: RateLimiter };
}

export function createApp(options: AppOptions = {}): AppBundle {
  const store = new UserStore(options.dataDir);
  const loginByIp = new RateLimiter(30, LOGIN_WINDOW_MS);
  const loginByIdentifier = new RateLimiter(LOGIN_LIMIT, LOGIN_WINDOW_MS);
  const register = new RateLimiter(REGISTER_LIMIT, REGISTER_WINDOW_MS);

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com data:",
        "img-src 'self' data:",
        "connect-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'"
      ].join('; ')
    );
    next();
  });

  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());

  const api = express.Router();

  // API responses must never be cached.
  api.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  const clientIp = (req: Request): string => req.ip || req.socket.remoteAddress || 'unknown';

  const isHttps = (req: Request): boolean =>
    req.secure || req.headers['x-forwarded-proto'] === 'https';

  const setSessionCookie = (req: Request, res: Response, userId: string): void => {
    const token = signSessionToken(userId);
    res.cookie(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps(req),
      maxAge: SESSION_TTL_SECONDS * 1000,
      path: '/'
    });
  };

  const clearSessionCookie = (req: Request, res: Response): void => {
    res.clearCookie(SESSION_COOKIE, {
      httpOnly: true,
      sameSite: 'lax',
      secure: isHttps(req),
      path: '/'
    });
  };

  const getSessionUser = (req: AuthedRequest): StoredUser | undefined => {
    const token = req.cookies?.[SESSION_COOKIE];
    if (typeof token !== 'string' || !token) return undefined;
    const userId = verifySessionToken(token);
    if (!userId) return undefined;
    return store.findById(userId);
  };

  const requireAuth = (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const user = getSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
      return;
    }
    req.user = user;
    next();
  };

  const bodyOf = (req: Request): Record<string, unknown> => {
    const body = req.body as unknown;
    return body && typeof body === 'object' && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
  };

  api.get('/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'a2k-diamond-shop-api' });
  });

  // ---- Registration ----
  api.post('/auth/register', async (req: Request, res: Response) => {
    const ip = clientIp(req);
    const wait = register.check(ip);
    if (wait > 0) {
      res.setHeader('Retry-After', String(wait));
      res.status(429).json({ error: 'Too many accounts created from this network. Please try again later.' });
      return;
    }

    const body = bodyOf(req);
    const { username, email, password, confirmPassword } = body;

    const fieldErrors: FieldErrors = {};
    const usernameError = validateUsername(username);
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    if (usernameError) fieldErrors.username = usernameError;
    if (emailError) fieldErrors.email = emailError;
    if (passwordError) fieldErrors.password = passwordError;
    if (confirmPassword !== undefined && confirmPassword !== password) {
      fieldErrors.confirmPassword = 'Passwords do not match.';
    }

    if (Object.keys(fieldErrors).length > 0) {
      res.status(400).json({ error: 'Please correct the highlighted fields.', fieldErrors });
      return;
    }

    const cleanUsername = (username as string).trim();
    const cleanEmail = (email as string).trim().toLowerCase();

    if (store.findByEmail(cleanEmail)) {
      res.status(409).json({
        error: 'An account with this email already exists.',
        fieldErrors: { email: 'This email is already registered.' }
      });
      return;
    }
    if (store.findByUsername(cleanUsername)) {
      res.status(409).json({
        error: 'That username is already taken.',
        fieldErrors: { username: 'This username is already taken.' }
      });
      return;
    }

    const passwordHash = await hashPassword(password as string);
    const user: StoredUser = {
      id: crypto.randomUUID(),
      username: cleanUsername,
      usernameLower: cleanUsername.toLowerCase(),
      email: cleanEmail,
      emailLower: cleanEmail,
      passwordHash,
      role: 'customer',
      createdAt: new Date().toISOString(),
      walletBalanceCents: 0,
      membership: null,
      orders: []
    };

    try {
      await store.create(user);
    } catch (err) {
      console.error('[auth] Failed to persist new user:', (err as Error).message);
      res.status(500).json({ error: 'We could not create your account right now. Please try again.' });
      return;
    }

    register.consume(ip);
    setSessionCookie(req, res, user.id);
    res.status(201).json({ user: toPublicUser(user) });
  });

  // ---- Login ----
  api.post('/auth/login', async (req: Request, res: Response) => {
    const ip = clientIp(req);
    const body = bodyOf(req);
    const identifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    const ipWait = loginByIp.check(ip);
    if (ipWait > 0) {
      res.setHeader('Retry-After', String(ipWait));
      res.status(429).json({ error: 'Too many sign-in attempts from this network. Please try again later.' });
      return;
    }

    if (!identifier || !password) {
      const fieldErrors: FieldErrors = {};
      if (!identifier) fieldErrors.identifier = 'Enter your email or username.';
      if (!password) fieldErrors.password = 'Enter your password.';
      res.status(400).json({ error: 'Please fill in both fields.', fieldErrors });
      return;
    }

    const key = `${ip}:${identifier.toLowerCase()}`;
    const wait = loginByIdentifier.check(key);
    if (wait > 0) {
      res.setHeader('Retry-After', String(wait));
      res.status(429).json({
        error: `Too many failed attempts. Please try again in ${Math.ceil(wait / 60)} minute(s).`,
        retryAfterSeconds: wait
      });
      return;
    }

    const user = store.findByLogin(identifier);
    const valid = await verifyPassword(password, user?.passwordHash);

    if (!user || !valid) {
      loginByIdentifier.consume(key);
      loginByIp.consume(ip);
      res.status(401).json({ error: 'Invalid email/username or password.' });
      return;
    }

    loginByIdentifier.reset(key);
    setSessionCookie(req, res, user.id);
    res.json({ user: toPublicUser(user) });
  });

  // ---- Logout ----
  api.post('/auth/logout', (req: Request, res: Response) => {
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  // ---- Current session ----
  api.get('/auth/me', requireAuth, (req: AuthedRequest, res: Response) => {
    res.json({ user: toPublicUser(req.user!) });
  });

  // ---- Protected account data (only real values stored on the user record) ----
  const WALLET_CURRENCY = 'USD';

  const membershipSummaryOf = (user: StoredUser) => {
    const membership = membershipOf(user);
    return {
      active: Boolean(membership && membership.status === 'active'),
      plan: membership?.plan ?? null,
      status: membership?.status ?? null,
      startedAt: membership?.startedAt ?? null,
      renewsAt: membership?.renewsAt ?? null
    };
  };

  const toOrderSummary = (order: StoredOrder) => ({
    id: order.id,
    reference: order.reference,
    createdAt: order.createdAt,
    status: order.status,
    currency: order.currency || WALLET_CURRENCY,
    totalCents: Number.isFinite(order.totalCents) ? order.totalCents : 0,
    itemCount: Array.isArray(order.items)
      ? order.items.reduce(
          (sum, item) => sum + (Number.isFinite(item?.quantity) ? item.quantity : 0),
          0
        )
      : 0
  });

  api.get('/account/overview', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    res.json({
      user: toPublicUser(user),
      memberSince: user.createdAt,
      wallet: { balanceCents: walletBalanceCentsOf(user), currency: WALLET_CURRENCY },
      membership: membershipSummaryOf(user),
      stats: { orders: ordersOf(user).length, wishlist: 0, loyaltyPoints: 0 }
    });
  });

  // ---- Home page: real account values plus the shop catalogue ----
  api.get('/home', requireAuth, (req: AuthedRequest, res: Response) => {
    const user = req.user!;
    const recentOrders = ordersOf(user)
      .slice()
      .sort((a, b) => {
        const aTime = Date.parse(a.createdAt);
        const bTime = Date.parse(b.createdAt);
        return (Number.isNaN(bTime) ? 0 : bTime) - (Number.isNaN(aTime) ? 0 : aTime);
      })
      .slice(0, 5)
      .map(toOrderSummary);

    res.json({
      user: toPublicUser(user),
      wallet: { balanceCents: walletBalanceCentsOf(user), currency: WALLET_CURRENCY },
      membership: membershipSummaryOf(user),
      diamondPackages: DIAMOND_PACKAGES,
      memberships: MEMBERSHIP_PLANS,
      vipOffers: VIP_OFFERS,
      recentOrders
    });
  });

  api.use((_req: Request, res: Response) => {
    res.status(404).json({ error: 'Not found.' });
  });

  app.use('/api', api);

  // ---- Static client (production build) ----
  const clientDist = path.join(process.cwd(), 'client', 'dist');
  const indexHtml = path.join(clientDist, 'index.html');
  if (fs.existsSync(indexHtml)) {
    app.use(
      express.static(clientDist, {
        index: false,
        maxAge: '1h',
        setHeaders: (res, filePath) => {
          if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
          }
        }
      })
    );
  }

  // SPA fallback for any non-API GET
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && req.accepts('html') && fs.existsSync(indexHtml)) {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(indexHtml);
      return;
    }
    next();
  });

  // Central error handler
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    const e = err as { status?: number; type?: string; message?: string };
    if (e?.type === 'entity.parse.failed' || e?.status === 400) {
      res.status(400).json({ error: 'Invalid request body.' });
      return;
    }
    if (e?.type === 'entity.too.large') {
      res.status(413).json({ error: 'Request body too large.' });
      return;
    }
    console.error('[error]', e?.message || err);
    res.status(500).json({ error: 'Something went wrong on our side. Please try again.' });
  });

  return { app, store, limiters: { loginByIp, loginByIdentifier, register } };
}
