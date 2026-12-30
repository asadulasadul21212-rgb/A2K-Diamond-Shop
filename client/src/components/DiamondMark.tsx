export function DiamondMark({ size = 32 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-label="A2K Diamond Shop logo"
      className="diamond-mark"
    >
      <defs>
        <linearGradient id="dm-top" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#f4fbff" />
          <stop offset="100%" stopColor="#b9e8ff" />
        </linearGradient>
        <linearGradient id="dm-left" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7fd0f2" />
          <stop offset="100%" stopColor="#3d9ad1" />
        </linearGradient>
        <linearGradient id="dm-right" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#d9f2ff" />
          <stop offset="100%" stopColor="#77bfe4" />
        </linearGradient>
      </defs>
      <polygon points="16,8 48,8 62,26 32,60 2,26" fill="url(#dm-top)" />
      <polygon points="16,8 48,8 40,26 24,26" fill="#ffffff" opacity="0.65" />
      <polygon points="2,26 24,26 32,60" fill="url(#dm-left)" />
      <polygon points="40,26 62,26 32,60" fill="url(#dm-right)" />
      <polygon points="24,26 40,26 32,60" fill="#e6f7ff" opacity="0.55" />
      <polyline points="2,26 62,26" stroke="#ffffff" strokeOpacity="0.6" strokeWidth="1.2" />
    </svg>
  );
}

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`brand ${compact ? 'brand--compact' : ''}`}>
      <DiamondMark size={compact ? 26 : 30} />
      <span className="brand-text">
        <span className="brand-name">A2K</span>
        <span className="brand-sub">Diamond Shop</span>
      </span>
    </span>
  );
}
