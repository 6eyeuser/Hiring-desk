import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { BUTTON_PALETTE } from './buttonPalette';
import { Button } from './Button';

const PAGE_BEIGE = '#e4e0d1';

function channel(value: number) {
  const ratio = value / 255;
  return ratio <= 0.03928 ? ratio / 12.92 : ((ratio + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

function contrast(first: string, second: string) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

describe('Button', () => {
  it.each(['primary', 'secondary', 'ghost', 'danger'] as const)(
    'keeps the %s label readable against its background',
    (variant) => {
      render(<Button variant={variant}>Readable label</Button>);
      const palette = BUTTON_PALETTE[variant];
      const background = palette.background === 'transparent' ? PAGE_BEIGE : palette.background;
      expect(contrast(palette.label, background)).toBeGreaterThanOrEqual(4.5);
      expect(screen.getByRole('button', { name: 'Readable label' })).toHaveStyle({
        '--btn-label': palette.label,
      });
    },
  );

  it.each(['primary', 'secondary', 'ghost', 'danger'] as const)(
    'keeps the %s label readable on hover',
    (variant) => {
      const palette = BUTTON_PALETTE[variant];
      expect(contrast(palette.label, palette.backgroundHover)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it('renders its label and handles a click', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save job</Button>);
    await userEvent.click(screen.getByRole('button', { name: 'Save job' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is keyboard reachable', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Approve</Button>);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalled();
  });

  it('blocks clicks while loading', async () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Saving
      </Button>,
    );
    expect(screen.getByRole('button')).toBeDisabled();
  });
});
