export function Tooltip({ text, children }: { text: string; children: React.ReactNode }) {
  return (
    <span className="tooltip" tabIndex={0}>
      {children}
      <span className="tooltip__bubble" role="tooltip">
        {text}
      </span>
    </span>
  );
}
