import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from '../components/DiamondMark';
import { useAuth } from '../context/AuthContext';
import { api, ApiError, type AccountOverview } from '../lib/api';

function initialsOf(username: string): string {
  const parts = username.trim().split(/[\s_]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return username.slice(0, 2).toUpperCase();
}

export function DashboardPage() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [overview, setOverview] = useState<AccountOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let cancelled = false;
    api
      .overview()
      .then((data) => {
        if (!cancelled) setOverview(data);
      })
      .catch((err) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          navigate('/login', { replace: true });
          return;
        }
        setError('We could not load your account summary right now.');
      });
    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const onLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
      navigate('/login', { replace: true });
    }
  };

  if (!user) return null;

  const memberSince = new Date(overview?.memberSince || user.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  return (
    <div className="dash-shell">
      <header className="topbar">
        <Link to="/" className="topbar-brand">
          <BrandLogo compact />
        </Link>
        <div className="topbar-actions">
          <Link to="/" className="btn btn-ghost btn-sm">
            Home page
          </Link>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onLogout} disabled={signingOut}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </header>

      <main className="dash-main">
        <section className="dash-hero">
          <div className="avatar" aria-hidden="true">
            {initialsOf(user.username)}
          </div>
          <div>
            <span className="eyebrow">Member dashboard</span>
            <h1 className="dash-title">Welcome, {user.username}</h1>
            <p className="dash-sub">
              Signed in as {user.email} · Member since {memberSince}
            </p>
          </div>
        </section>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <section className="dash-grid">
          <article className="panel">
            <h2 className="panel-title">Account details</h2>
            <dl className="detail-list">
              <div>
                <dt>Username</dt>
                <dd>{user.username}</dd>
              </div>
              <div>
                <dt>Email</dt>
                <dd>{user.email}</dd>
              </div>
              <div>
                <dt>Account type</dt>
                <dd className="capitalize">{user.role}</dd>
              </div>
              <div>
                <dt>Member since</dt>
                <dd>{memberSince}</dd>
              </div>
            </dl>
          </article>

          <article className="panel panel-accent">
            <h2 className="panel-title">Your shop</h2>
            <div className="stat-row">
              <div className="stat">
                <span className="stat-value">{overview?.stats.orders ?? '—'}</span>
                <span className="stat-label">Orders</span>
              </div>
              <div className="stat">
                <span className="stat-value">{overview?.stats.wishlist ?? '—'}</span>
                <span className="stat-label">Wishlist</span>
              </div>
              <div className="stat">
                <span className="stat-value">{overview?.stats.loyaltyPoints ?? '—'}</span>
                <span className="stat-label">Loyalty pts</span>
              </div>
            </div>
            <p className="panel-note">
              Catalogue browsing, wishlist and checkout arrive in the next releases — your account
              is ready for them.
            </p>
          </article>
        </section>

        <section className="panel panel-wide">
          <h2 className="panel-title">Coming next</h2>
          <ul className="roadmap">
            <li>
              <span className="roadmap-tag">Step 2</span>
              <span>Home Page with diamond packages, memberships and VIP offers — live now</span>
            </li>
            <li>
              <span className="roadmap-tag">Step 3</span>
              <span>Catalogue, wishlist, cart and secure checkout</span>
            </li>
            <li>
              <span className="roadmap-tag">Step 4</span>
              <span>Order tracking and certificate downloads</span>
            </li>
          </ul>
        </section>
      </main>
    </div>
  );
}
