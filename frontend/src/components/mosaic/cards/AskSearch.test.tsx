import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { AskSearch } from './AskSearch';
import { SEARCH_EXAMPLES } from '../sampleData';

function setReducedMotion(reduce: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: reduce && query.includes('prefers-reduced-motion'),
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

describe('AskSearch typing loop', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('types the first example question', () => {
    setReducedMotion(false);
    vi.useFakeTimers();
    const { container } = render(<AskSearch variant="marketing" />);
    expect(container.querySelector('.search-bar__text')?.textContent).toBe('');

    act(() => {
      vi.advanceTimersByTime(600 + 45 * (SEARCH_EXAMPLES[0].length + 1));
    });

    expect(container.querySelector('.search-bar__text')?.textContent).toContain(SEARCH_EXAMPLES[0]);
  });

  it('stays static on the first question under reduced motion', () => {
    setReducedMotion(true);
    const { container } = render(<AskSearch variant="marketing" />);
    expect(container.querySelector('.search-bar__text')?.textContent).toContain(SEARCH_EXAMPLES[0]);
  });
});
