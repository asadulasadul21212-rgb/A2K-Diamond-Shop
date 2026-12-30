import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const SESSION_COOKIE = 'a2k_session';
export const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days
export const BCRYPT_ROUNDS = 12;

let cachedSecret: string | null = null;

export function getJwtSecret(): string {
  if (cachedSecret) return cachedSecret;
  const fromEnv = process.env.JWT_SECRET;
  if (fromEnv && fromEnv.length >= 32) {
    cachedSecret = fromEnv;
    return cachedSecret;
  }
  if (fromEnv) {
    console.warn('[security] JWT_SECRET is shorter than 32 characters; add a longer secret via environment variables.');
  }
  // Ephemeral fallback so the app runs out of the box; sessions reset on restart.
  if (process.env.NODE_ENV === 'production') {
    console.warn('[security] JWT_SECRET is not set; using an ephemeral secret (sessions reset on restart).');
  }
  cachedSecret = crypto.randomBytes(48).toString('hex');
  return cachedSecret;
}

export function signSessionToken(userId: string): string {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: SESSION_TTL_SECONDS
  });
}

export function verifySessionToken(token: string): string | null {
  try {
    const payload = jwt.verify(token, getJwtSecret(), { algorithms: ['HS256'] });
    if (typeof payload === 'object' && payload && typeof (payload as jwt.JwtPayload).sub === 'string') {
      return (payload as jwt.JwtPayload).sub as string;
    }
    return null;
  } catch {
    return null;
  }
}

// A pre-computed hash used to equalize timing when a login identifier is unknown.
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password-9481', BCRYPT_ROUNDS);

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(password: string, hash: string | undefined): Promise<boolean> {
  const target = hash || DUMMY_HASH;
  const matches = await bcrypt.compare(password, target);
  return Boolean(hash) && matches;
}

// ---------- Validation ----------

export type FieldErrors = Record<string, string>;

export const USERNAME_PATTERN = /^[a-zA-Z0-9_]{3,24}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function validateUsername(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return 'Username is required.';
  const trimmed = value.trim();
  if (!USERNAME_PATTERN.test(trimmed)) {
    return 'Username must be 3–24 characters using letters, numbers, or underscores.';
  }
  return null;
}

export function validateEmail(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return 'Email address is required.';
  const trimmed = value.trim();
  if (trimmed.length > 254 || !EMAIL_PATTERN.test(trimmed)) return 'Enter a valid email address.';
  return null;
}

export function validatePassword(value: unknown): string | null {
  if (typeof value !== 'string' || value.length === 0) return 'Password is required.';
  if (value.length < 8) return 'Password must be at least 8 characters.';
  if (value.length > 128) return 'Password must be 128 characters or fewer.';
  if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
    return 'Password must include at least one letter and one number.';
  }
  return null;
}

export const PLAYER_UID_PATTERN = /^[0-9]{8,12}$/;

export function validatePlayerUid(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return 'Free Fire Player UID is required.';
  const trimmed = value.trim();
  if (!PLAYER_UID_PATTERN.test(trimmed)) {
    return 'Enter a valid Free Fire Player UID: 8–12 digits, numbers only.';
  }
  return null;
}

// ---------- Rate limiting (in-memory sliding window) ----------

interface Bucket {
  timestamps: number[];
}

export class RateLimiter {
  private buckets = new Map<string, Bucket>();

  constructor(
    private readonly limit: number,
    private readonly windowMs: number
  ) {}

  /** Returns seconds to wait if limited, otherwise 0. */
  check(key: string, now = Date.now()): number {
    const bucket = this.prune(key, now);
    if (bucket.timestamps.length >= this.limit) {
      const oldest = bucket.timestamps[0];
      return Math.max(1, Math.ceil((oldest + this.windowMs - now) / 1000));
    }
    return 0;
  }

  consume(key: string, now = Date.now()): void {
    const bucket = this.prune(key, now);
    bucket.timestamps.push(now);
  }

  reset(key: string): void {
    this.buckets.delete(key);
  }

  clear(): void {
    this.buckets.clear();
  }

  private prune(key: string, now: number): Bucket {
    const existing = this.buckets.get(key);
    const fresh = existing ? existing.timestamps.filter((t) => now - t < this.windowMs) : [];
    const bucket: Bucket = { timestamps: fresh };
    this.buckets.set(key, bucket);
    return bucket;
  }
}
