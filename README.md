# A2K Diamond Shop

Modern, mobile-friendly e-commerce foundation for **A2K Diamond Shop**, built with **React + TypeScript** (Vite) on the client and **Express + TypeScript** on the server.

## Step 1 — Login & Registration (delivered)

- **Register** with username, email and password (client + server validation, password strength meter).
- **Sign in** with email *or* username, **sign out**, and a protected **member dashboard** with an account overview.
- **Security**
  - Passwords hashed with **bcrypt** (cost 12); never stored or logged in plain text.
  - Sessions issued as **httpOnly, SameSite=Lax** JWT cookies (7-day expiry, `Secure` when served over HTTPS).
  - Rate limiting on login (8 attempts / 15 min per identifier) and registration.
  - Input validation, generic auth errors (no account enumeration), security headers + CSP, no-store API responses.
- **Design**: dark diamond-themed UI with gold/ice accents, split-panel auth pages, fully responsive down to small phones.

## Step 2 — Home Page (delivered)

- **Home Page** for signed-in customers at `/` (guests still see the landing page): A2K logo + name in the header, the customer's name, and their real wallet balance.
- **Sections**: Diamond Packages (4), Weekly Membership and Monthly Membership cards, special VIP offers, and Recent Orders (latest 5 real orders, empty state when none).
- **Bottom navigation**: Home, Shop, Wallet, Support (routed pages, active state).
- **Theme**: blue / dark navy, mobile-first, swipeable package rail on phones, grid layouts on tablet/desktop.
- **Honest data**: `/api/home` serves only values stored on the account record; Step 1 accounts without wallet/order fields read as `$0.00` and an empty orders list — nothing is fabricated and existing accounts are preserved untouched.
- Auth, login and registration pages are unchanged.

## Project layout

```
client/            React + TypeScript client (Vite)
  src/pages        HomePage, ShopPage, WalletPage, SupportPage, LandingPage, LoginPage, RegisterPage, DashboardPage
  src/components   AppShell, BottomNav, AuthLayout, FormField, ProtectedRoute, DiamondMark
  src/context      AuthContext (session state)
  src/lib          api client, format, validation, password strength
server/            Express + TypeScript API
  src/app.ts       createApp() — routes, middleware, static serving
  src/security.ts  bcrypt, JWT, validation, rate limiter
  src/store.ts     JSON-file user store (data/users.json)
  src/catalog.ts   Home Page shop content (packages, memberships, VIP offers)
  src/index.ts     entrypoint (0.0.0.0:$PORT)
tests/             API tests (node --test)
```

## Scripts

```bash
npm install
npm run dev:server   # API on http://localhost:3000
npm run dev:client   # Vite dev server on http://localhost:5173 (proxies /api)
npm run build        # builds client/dist and server/dist
npm start            # serves API + built client on :3000
npm test             # API tests
npm run typecheck
```

## Environment variables

| Variable      | Required | Purpose |
| ------------- | -------- | ------- |
| `JWT_SECRET`  | Recommended | Secret for signing session tokens. If unset, an ephemeral random secret is generated (sessions reset on restart). Use a random string of 32+ characters. |
| `A2K_DATA_DIR`| Optional | Directory for `users.json` (defaults to `./data`). |
| `PORT`        | Platform | Port the server listens on (default `3000`). |

## API

| Method | Route | Auth | Description |
| ------ | ----- | ---- | ----------- |
| POST | `/api/auth/register` | — | Create account, sets session cookie, returns `{ user }` |
| POST | `/api/auth/login` | — | Sign in with `identifier` (email or username) + `password` |
| POST | `/api/auth/logout` | — | Clears the session cookie |
| GET | `/api/auth/me` | Cookie | Current user |
| GET | `/api/account/overview` | Cookie | Member dashboard data (real wallet, membership and order count) |
| GET | `/api/home` | Cookie | Home Page data: user, wallet, membership, shop content, recent orders |
| GET | `/api/health` | — | Health check |

## Notes & next steps

- Accounts are stored in `data/users.json`. On AppJet's Free plan the filesystem is ephemeral, so accounts survive restarts but not a redeploy; swap `server/src/store.ts` for a database (e.g. Supabase/Postgres) when accounts must persist permanently.
- Planned next steps (Step 3+): interactive catalogue, wishlist/cart, checkout, top-up and membership purchases, order tracking, support desk.
