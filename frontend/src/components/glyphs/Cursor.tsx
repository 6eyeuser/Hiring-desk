interface CursorProps {
  size?: number;
  className?: string;
}

export function Cursor({ size = 26, className }: CursorProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 26 26"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5.4 2.6 19.9 12l-6.1 1.5-3.2 5.6z"
        fill="#f6f2e6"
        stroke="#2b2b2b"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  );
}
