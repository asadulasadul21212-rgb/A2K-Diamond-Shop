import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './DiamondMark';

interface AuthLayoutProps {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

export function AuthLayout({ eyebrow, title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <div className="auth-shell">
      <aside className="auth-aside" aria-hidden="true">
        <div className="auth-aside-inner">
          <Link to="/" className="auth-aside-brand">
            <BrandLogo />
          </Link>
          <div className="auth-aside-copy">
            <span className="eyebrow">Certified brilliance</span>
            <h2>
              Every stone graded. <br />
              Every purchase <em>brilliant.</em>
            </h2>
            <p>
              A2K Diamond Shop pairs certified, ethically sourced diamonds with a secure account
              experience — so your journey from browsing to unboxing feels effortless.
            </p>
          </div>
          <ul className="auth-aside-points">
            <li>
              <span className="dot" /> Bank-grade password protection
            </li>
            <li>
              <span className="dot" /> Private, encrypted session cookies
            </li>
            <li>
              <span className="dot" /> Member-only drops &amp; wishlist
            </li>
          </ul>
        </div>
        <div className="auth-aside-glow" />
      </aside>

      <main className="auth-main">
        <div className="auth-mobile-brand">
          <Link to="/">
            <BrandLogo compact />
          </Link>
        </div>

        <div className="auth-card">
          <span className="eyebrow">{eyebrow}</span>
          <h1 className="auth-title">{title}</h1>
          <p className="auth-subtitle">{subtitle}</p>
          {children}
          <div className="auth-footer">{footer}</div>
        </div>
      </main>
    </div>
  );
}
