import { initials } from '../../lib/formatters';

export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  return (
    <span
      aria-hidden
      style={{
        display: 'inline-grid',
        placeItems: 'center',
        width: size,
        height: size,
        borderRadius: 2,
        background: 'var(--oxblood)',
        color: 'var(--cream)',
        fontFamily: 'var(--font-mono)',
        fontSize: size * 0.34,
        fontWeight: 500,
        letterSpacing: '0.02em',
        flexShrink: 0,
      }}
    >
      {initials(name)}
    </span>
  );
}
