import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { DiamondMark } from '../components/DiamondMark';
import { useAuth } from '../context/AuthContext';
import { api, ApiError, type HomeData } from '../lib/api';
import { formatDate, formatMoney, numberFormat } from '../lib/format';

export function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<HomeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const home = await api.home();
      setData(home);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/login', { replace: true, state: { from: '/' } });
        return;
      }
      setError('We could not load your home page right now. Please try again.');
    } finally {
      setLoading(false);
    }
  }, [navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!user) return null;

  return (
    <AppShell>
      <section className="home-greeting">
        <span className="home-kicker">Welcome back</span>
        <h1 className="home-title">Hello, {user.username}</h1>
        <p className="home-sub">Your diamonds, wallet and membership at a glance.</p>
      </section>

      {error && (
        <div className="home-error">
          <div className="alert alert-error" role="alert">
            {error}
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}

      {loading && !data && (
        <div className="home-loading" role="status" aria-live="polite">
          <span className="app-loader-ring" aria-hidden="true" />
          <span>Loading your home page…</span>
        </div>
      )}

      {data && (
        <>
          <section className="home-section" aria-labelledby="wallet-balance-title">
            <div className="wallet-card">
              <div className="wallet-card-head">
                <span className="wallet-label" id="wallet-balance-title">
                  Wallet balance
                </span>
                <DiamondMark size={34} />
              </div>
              <p className="wallet-amount">{formatMoney(data.wallet.balanceCents, data.wallet.currency)}</p>
              <p className="wallet-note">Live balance from your A2K account</p>
              <Link to="/wallet" className="wallet-link">
                Open wallet
              </Link>
            </div>
          </section>

          <section className="home-section" aria-labelledby="diamond-packages-title">
            <div className="section-head">
              <h2 className="section-title" id="diamond-packages-title">
                Diamond Packages
              </h2>
              <Link to="/shop" className="section-link">
                Go to Shop
              </Link>
            </div>
            <div className="package-grid">
              {data.diamondPackages.map((pkg) => (
                <article className="package-card" key={pkg.id}>
                  <div className="package-top">
                    <span className="package-gems">
                      {numberFormat.format(pkg.diamonds)} <small>diamonds</small>
                    </span>
                    {pkg.badge && <span className="package-badge">{pkg.badge}</span>}
                  </div>
                  <h3 className="package-name">{pkg.name}</h3>
                  <p className="package-tagline">{pkg.tagline}</p>
                  {pkg.bonusDiamonds > 0 && (
                    <p className="package-bonus">
                      Includes {numberFormat.format(pkg.bonusDiamonds)} bonus diamonds
                    </p>
                  )}
                  <p className="package-price">{formatMoney(Math.round(pkg.priceUsd * 100), 'USD')}</p>
                </article>
              ))}
            </div>
          </section>

          <div className="membership-grid">
            {data.memberships.map((plan) => {
              const activePlan = data.membership.active && data.membership.plan === plan.plan;
              return (
                <section
                  key={plan.plan}
                  className="home-section"
                  aria-labelledby={`membership-${plan.plan}-title`}
                >
                  <div className={`membership-card${activePlan ? ' is-active' : ''}`}>
                    <div className="section-head">
                      <h2 className="section-title" id={`membership-${plan.plan}-title`}>
                        {plan.name}
                      </h2>
                      <span className={`membership-status${activePlan ? ' is-active' : ''}`}>
                        {activePlan ? 'Active' : 'Not active'}
                      </span>
                    </div>
                    <p className="membership-price">
                      {formatMoney(Math.round(plan.priceUsd * 100), 'USD')} <span>/ {plan.period}</span>
                    </p>
                    <p className="membership-tagline">{plan.tagline}</p>
                    {plan.highlight && <p className="membership-highlight">{plan.highlight}</p>}
                    <ul className="membership-perks">
                      {plan.perks.map((perk) => (
                        <li key={perk}>{perk}</li>
                      ))}
                    </ul>
                    {activePlan && data.membership.renewsAt && (
                      <p className="membership-renew">Renews on {formatDate(data.membership.renewsAt)}</p>
                    )}
                  </div>
                </section>
              );
            })}
          </div>

          <section className="home-section" aria-labelledby="vip-offers-title">
            <div className="section-head">
              <h2 className="section-title" id="vip-offers-title">
                Special VIP Offers
              </h2>
            </div>
            <div className="vip-grid">
              {data.vipOffers.map((offer) => (
                <article className="vip-card" key={offer.id}>
                  <span className="vip-tag">{offer.tag}</span>
                  <h3 className="vip-title">{offer.title}</h3>
                  <p className="vip-desc">{offer.description}</p>
                </article>
              ))}
            </div>
          </section>

          <section className="home-section" aria-labelledby="recent-orders-title">
            <div className="section-head">
              <h2 className="section-title" id="recent-orders-title">
                Recent Orders
              </h2>
            </div>
            {data.recentOrders.length === 0 ? (
              <div className="orders-empty">
                <p className="orders-empty-title">No orders yet</p>
                <p className="orders-empty-copy">
                  When you place an order it will appear here with its status and total.
                </p>
              </div>
            ) : (
              <ul className="orders-list">
                {data.recentOrders.map((order) => (
                  <li className="order-row" key={order.id}>
                    <div>
                      <span className="order-ref">{order.reference}</span>
                      <span className="order-date">{formatDate(order.createdAt)}</span>
                    </div>
                    <div className="order-meta">
                      <span className="order-status">{order.status}</span>
                      <span className="order-total">{formatMoney(order.totalCents, order.currency)}</span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </AppShell>
  );
}
