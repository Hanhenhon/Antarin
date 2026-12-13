export function Logo({ size = 40 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" role="img" aria-label="Logo Antarin">
      <defs>
        <linearGradient id="lg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FFB020" />
          <stop offset="1" stopColor="#F07800" />
        </linearGradient>
      </defs>
      <rect width="48" height="48" rx="14" fill="url(#lg)" />
      <path d="M24 9a9.5 9.5 0 0 0-9.5 9.5C14.5 26 24 39 24 39s9.5-13 9.5-20.5A9.5 9.5 0 0 0 24 9Z" fill="#fff" />
      <circle cx="24" cy="18.5" r="4" fill="#F59000" />
    </svg>
  )
}