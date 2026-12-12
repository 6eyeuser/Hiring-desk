interface FileGlyphProps {
  size?: number;
  className?: string;
}

export function FileGlyph({ size = 21, className }: FileGlyphProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 21 21"
      fill="none"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M5 1.9h7.2L17.1 6.8v12.3H5z"
        fill="currentColor"
        fillOpacity="0.18"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path
        d="M12.2 1.9v4.9h4.9"
        stroke="currentColor"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <path d="M7.4 11h7.2M7.4 14.2h5.2" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}
