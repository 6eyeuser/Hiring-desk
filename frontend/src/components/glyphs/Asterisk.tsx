const PETALS = [0, 72, 144, 216, 288];

interface AsteriskProps {
  size?: number;
  color?: string;
  stroke?: string;
  className?: string;
}

export function Asterisk({ size = 24, color = '#f6f2e6', stroke, className }: AsteriskProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={color}
      stroke={stroke}
      strokeWidth={stroke ? 0.9 : 0}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {PETALS.map((angle) => (
        <ellipse
          key={angle}
          cx="12"
          cy="12"
          rx="2.7"
          ry="7.4"
          transform={`rotate(${angle} 12 12)`}
          opacity="0.96"
        />
      ))}
      <circle cx="12" cy="12" r="2.1" fill={stroke ?? color} opacity="0.9" />
    </svg>
  );
}
