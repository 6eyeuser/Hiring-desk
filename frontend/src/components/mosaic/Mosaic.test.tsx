import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { Mosaic } from './Mosaic';

function setMobile(mobile: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: mobile && query.includes('max-width: 700px'),
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }) as unknown as MediaQueryList,
  );
}

describe('Mosaic', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders the five cards inside the feature group', () => {
    setMobile(false);
    render(<Mosaic variant="marketing" />);
    expect(screen.getByRole('group', { name: 'Feature overview' })).toBeInTheDocument();
    expect(screen.getByLabelText('Approved change')).toBeInTheDocument();
    expect(screen.getByLabelText('Connect your data')).toBeInTheDocument();
    expect(screen.getByLabelText('Clean your data')).toBeInTheDocument();
    expect(screen.getByLabelText('Pipeline insights')).toBeInTheDocument();
    expect(screen.getByLabelText('Ask anything, see the source')).toBeInTheDocument();
  });

  it('switches to the single-column layout on mobile', () => {
    setMobile(true);
    const { container } = render(<Mosaic variant="marketing" />);
    expect(container.querySelector('.mosaic')).toHaveClass('mosaic--mobile');
  });

  it('contains no third-party brand names in its markup', () => {
    setMobile(false);
    const { container } = render(<Mosaic variant="marketing" />);
    expect(container.innerHTML).not.toMatch(/slack|microsoft teams|notion|github|google drive|figma/i);
  });
});
