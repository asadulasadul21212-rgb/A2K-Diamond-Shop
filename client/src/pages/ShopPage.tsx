import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';

export function ShopPage() {
  return (
    <AppShell>
      <section className="placeholder-card">
        <span className="home-kicker">Shop</span>
        <h1 className="home-title">The diamond shop is opening soon</h1>
        <p className="placeholder-copy">
          The full catalogue, package checkout and secure payments arrive in the next step. Your Diamond
          Packages are already previewed on the Home Page.
        </p>
        <Link to="/" className="btn btn-primary">
          Back to Home
        </Link>
      </section>
    </AppShell>
  );
}
