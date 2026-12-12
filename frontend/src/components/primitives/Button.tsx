import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, CSSProperties } from 'react';

import { BUTTON_PALETTE } from './buttonPalette';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  loading?: boolean;
  size?: 'sm' | 'md';
}

export function Button({
  variant = 'secondary',
  loading = false,
  size = 'md',
  className = '',
  children,
  disabled,
  style,
  ...rest
}: ButtonProps) {
  const variantClass =
    variant === 'primary'
      ? 'btn--primary'
      : variant === 'ghost'
        ? 'btn--ghost'
        : variant === 'danger'
          ? 'btn--danger'
          : '';
  const palette = BUTTON_PALETTE[variant];
  const paletteStyle = {
    '--btn-bg': palette.background,
    '--btn-bg-hover': palette.backgroundHover,
    '--btn-border': palette.border,
    '--btn-label': palette.label,
    ...style,
  } as CSSProperties;
  return (
    <button
      className={`btn ${variantClass} ${size === 'sm' ? 'btn--sm' : ''} ${className}`}
      style={paletteStyle}
      disabled={disabled || loading}
      {...rest}
    >
      {loading ? <Loader2 size={14} className="spin" aria-hidden /> : null}
      {children}
    </button>
  );
}
