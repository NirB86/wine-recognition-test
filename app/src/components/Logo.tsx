// Cépage's mark: a grape cluster with its stem and a vine leaf, in ink and oxblood.
// The same drawing is in public/icon.svg (the app icon).
const GRAPES: [number, number][] = [
  [186, 236], [256, 236], [326, 236],
  [221, 296], [291, 296],
  [256, 356],
];

export function LogoMark({ size = 40, title }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="96 96 320 320" role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      <path d="M256 202 C256 172 262 150 280 132" stroke="#2B2622" strokeWidth="12" fill="none" strokeLinecap="round" />
      <path d="M272 150 C300 118 352 116 378 134 C366 166 330 190 290 178 C300 170 312 160 322 146 C306 156 290 160 272 150 Z" fill="#2B2622" />
      {GRAPES.map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="33" fill="#8C2F2B" />
          <circle cx={x - 11} cy={y - 12} r="7" fill="#F4EEE3" opacity="0.35" />
        </g>
      ))}
    </svg>
  );
}

/** The name, set in Fraunces italic with the accent in oxblood. */
export function Wordmark({ size = 44 }: { size?: number }) {
  return (
    <span className="wordmark" style={{ fontSize: size }} aria-label="Cépage">
      <span aria-hidden="true">C<span className="accent">é</span>page</span>
    </span>
  );
}
