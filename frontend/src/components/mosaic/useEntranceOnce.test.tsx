import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useEntranceOnce } from './useEntranceOnce';

function Probe() {
  const { ref, state } = useEntranceOnce<HTMLDivElement>();
  return <div ref={ref}>{state}</div>;
}

let trigger: ((entries: Array<{ isIntersecting: boolean }>) => void) | null = null;

class MockIntersectionObserver {
  root = null;
  rootMargin = '0px';
  thresholds: number[] = [];
  constructor(callback: IntersectionObserverCallback) {
    trigger = (entries) =>
      callback(entries as IntersectionObserverEntry[], this as unknown as IntersectionObserver);
  }
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
}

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

describe('useEntranceOnce', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    trigger = null;
    Object.defineProperty(window, 'IntersectionObserver', {
      writable: true,
      configurable: true,
      value: MockIntersectionObserver,
    });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('starts pending, runs once when visible and finishes after 1850ms', async () => {
    setReducedMotion(false);
    render(<Probe />);
    expect(screen.getByText('pending')).toBeInTheDocument();

    await act(async () => {
      trigger?.([{ isIntersecting: true }]);
      await Promise.resolve();
    });
    expect(screen.getByText('running')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1849);
    });
    expect(screen.getByText('running')).toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(screen.getByText('done')).toBeInTheDocument();
  });

  it('does nothing under reduced motion and is visible immediately', () => {
    setReducedMotion(true);
    render(<Probe />);
    expect(screen.getByText('done')).toBeInTheDocument();
    expect(trigger).toBeNull();
  });
});
