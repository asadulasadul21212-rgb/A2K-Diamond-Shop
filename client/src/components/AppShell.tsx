import { useState, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { BrandLogo } from './DiamondMark';
import { BottomNav } from './BottomNav';
import { useAuth } from '../context/AuthContext';

function initialsOf(username: string): string {
  const parts = username.trim().split(/[\s_-]+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return username.trim().slice(0, 2).toUpperCase() || 'A2';
}

export function AppShell({ children }: { children: ReactNode }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);

  const onSignOut = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
      navigate('/', { replace: true });
    }
  };

  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="app-brand" aria-label="A2K Diamond Shop home">
          <BrandLogo compact />
        </Link>
        <div className="app-header-right">
          {user?.role === 'admin' && (
            <Link to="/admin/orders" className="app-admin-link">
              Admin
            </Link>
          )}
          {user && (
            <span className="app-user" title={user.email}>
              <span className="app-avatar" aria-hidden="true">
                {initialsOf(user.username)}
              </span>
              <span className="app-user-name">{user.username}</span>
            </span>
          )}
          <button type="button" className="app-signout" onClick={() => void onSignOut()} disabled={signingOut}>
            {signingOut ? 'Signing out…' : 'Sign out'}
          </button>
        </div>
      </header>
      <main className="app-main">{children}</main>
      <BottomNav />
    </div>
  );
}
