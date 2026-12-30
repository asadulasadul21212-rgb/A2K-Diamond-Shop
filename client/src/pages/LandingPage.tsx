import { Link } from 'react-router-dom';
import { BrandLogo, DiamondMark } from '../components/DiamondMark';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { status, user } = useAuth();
  const authed = status === 'authenticated';

  return (
    <div className="landing">
      <header className="landing-nav">
        <Link to="/" className="topbar-brand">
          <BrandLogo />
        </Link>
        <nav className="landing-nav-links" aria-label="Main navigation">
          {authed ? (
            <>
              <Link to="/dashboard" className="btn btn-ghost btn-sm">
                Dashboard
              </Link>
              <span className="nav-user" title={user?.email}>
                {user?.username}
              </span>
            </>
          ) : (
            <>
              <Link to="/login" className="btn btn-ghost btn-sm">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Create account
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="landing-main">
        <section className="hero">
          <span className="eyebrow">Certified · Conflict-free · Brilliant</span>
          <h1 className="hero-title">
            Diamonds that <em>keep their promise</em>
          </h1>
          <p className="hero-copy">
            A2K Diamond Shop is a modern maison for certified diamonds and fine jewellery. Create your
            account today and get ready for curated collections, personal wishlists and members-only
            releases.
          </p>
          <div className="hero-actions">
            {authed ? (
              <Link to="/dashboard" className="btn btn-primary btn-lg">
                Go to your dashboard
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  Create your account
                </Link>
                <Link to="/login" className="btn btn-ghost btn-lg">
                  I already have an account
                </Link>
              </>
            )}
          </div>
        </section>

        <section className="hero-visual" aria-hidden="true">
          <div className="halo" />
          <div className="gem-card">
            <DiamondMark size={180} />
            <span className="gem-shine" />
          </div>
        </section>

        <section className="landing-features">
          <article>
            <h3>Secure by design</h3>
            <p>Passwords are hashed with bcrypt and sessions live in encrypted, httpOnly cookies.</p>
          </article>
          <article>
            <h3>Made for your phone</h3>
            <p>Every screen, from sign-up to dashboard, is responsive and touch-friendly.</p>
          </article>
          <article>
            <h3>Built to grow</h3>
            <p>Catalogue, cart and checkout plug straight into your account — arriving step by step.</p>
          </article>
        </section>
      </main>

      <footer className="landing-footer">
        <span>© {new Date().getFullYear()} A2K Diamond Shop</span>
        <span>Account system · v0.1</span>
      </footer>
    </div>
  );
}
