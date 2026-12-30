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

## Project layout

```
client/            React + TypeScript client (Vite)
  src/pages        LandingPage, LoginPage, RegisterPage, DashboardPage
  src/components   AuthLayout, FormField, ProtectedRoute, DiamondMark
  src/context      AuthContext (session state)
  src/lib          api client, validation, password strength
server/            Express + TypeScript API
  src/app.ts       createApp() — routes, middleware, static serving
  src/security.ts  bcrypt, JWT, validation, rate limiter
  src/store.ts     JSON-file user store (data/users.json)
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
| GET | `/api/account/overview` | Cookie | Member dashboard data |
| GET | `/api/health` | — | Health check |

## Notes & next steps

- Accounts are stored in `data/users.json`. On AppJet's Free plan the filesystem is ephemeral, so accounts survive restarts but not a redeploy; swap `server/src/store.ts` for a database (e.g. Supabase/Postgres) when accounts must persist permanently.
- Planned next steps: catalogue & product details, wishlist/cart, checkout, order tracking.
