import { NavLink } from 'react-router-dom';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
  icon: React.ReactNode;
}

const items: NavItem[] = [
  {
    to: '/',
    label: 'Home',
    end: true,
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5.5 9.5V21h13V9.5" />
        <path d="M10 21v-5.5h4V21" />
      </svg>
    )
  },
  {
    to: '/shop',
    label: 'Shop',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M6.5 3.5h11L21 9l-9 11.5L3 9z" />
        <path d="M3 9h18" />
        <path d="M9 3.5 12 9l3-5.5" />
      </svg>
    )
  },
  {
    to: '/wallet',
    label: 'Wallet',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <rect x="3" y="6.5" width="18" height="13" rx="2.5" />
        <path d="M3 10.5h18" />
        <path d="M16.5 15h2" />
      </svg>
    )
  },
  {
    to: '/support',
    label: 'Support',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
        <path d="M4 13.5a8 8 0 1 1 16 0" />
        <rect x="3" y="13.5" width="4" height="6" rx="1.6" />
        <rect x="17" y="13.5" width="4" height="6" rx="1.6" />
        <path d="M20 19.5a3 3 0 0 1-3 2.5h-3" />
      </svg>
    )
  }
];

export function BottomNav() {
  return (
    <nav className="bottom-nav" aria-label="Main navigation">
      <div className="bottom-nav-inner">
        {items.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `bottom-nav-item${isActive ? ' is-active' : ''}`}
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
