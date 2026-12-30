import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AppShell } from '../components/AppShell';
import { api, ApiError, type AccountOverview } from '../lib/api';
import { formatMoney } from '../lib/format';

export function WalletPage() {
  const navigate = useNavigate();
  const [overview, setOverview] = useState<AccountOverview | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const data = await api.overview();
      setOverview(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        navigate('/login', { replace: true, state: { from: '/wallet' } });
        return;
      }
      setError('We could not load your wallet right now. Please try again.');
    }
  }, [navigate]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <AppShell>
      <section className="placeholder-card">
        <span className="home-kicker">Wallet</span>
        <h1 className="home-title">Your wallet</h1>
        {error ? (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        ) : (
          <>
            <p className="placeholder-copy">Available balance</p>
            <p className="wallet-amount placeholder-balance">
              {overview ? formatMoney(overview.wallet.balanceCents, overview.wallet.currency) : '—'}
            </p>
          </>
        )}
        <p className="placeholder-copy">
          Top-ups and transaction history will be available in an upcoming step.
        </p>
        <Link to="/" className="btn btn-primary">
          Back to Home
        </Link>
      </section>
    </AppShell>
  );
}
