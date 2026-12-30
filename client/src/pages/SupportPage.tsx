import { Link } from 'react-router-dom';
import { AppShell } from '../components/AppShell';

export function SupportPage() {
  return (
    <AppShell>
      <section className="placeholder-card">
        <span className="home-kicker">Support</span>
        <h1 className="home-title">We are here to help</h1>
        <p className="placeholder-copy">
          The A2K support desk — help articles, live chat and order assistance — is being prepared for an
          upcoming release.
        </p>
        <p className="placeholder-copy">In the meantime, you can review your recent orders on the Home Page.</p>
        <Link to="/" className="btn btn-primary">
          Back to Home
        </Link>
      </section>
    </AppShell>
  );
}
