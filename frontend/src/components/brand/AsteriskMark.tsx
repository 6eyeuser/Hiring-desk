export function AsteriskMark({ size = '1em', color = '#fff' }: { size?: string; color?: string }) {
  return (
    <svg viewBox="-12 -12 24 24" width={size} height={size} aria-hidden="true" focusable="false">
      {[0, 72, 144, 216, 288].map((angle) => (
        <path
          key={angle}
          transform={`rotate(${angle})`}
          d="M0 0 C-3.2 -3 -3.6 -8 0 -11 C3.6 -8 3.2 -3 0 0Z"
          fill={color}
        />
      ))}
    </svg>
  );
}
