interface SearchGlyphProps {
  size?: number;
  className?: string;
}

export function SearchGlyph({ size = 18, className }: SearchGlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 18 18"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="7.8" cy="7.8" r="4.6" stroke="currentColor" strokeWidth="1.5" />
      <path d="m11.4 11.4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}
