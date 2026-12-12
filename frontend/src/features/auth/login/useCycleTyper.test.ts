import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useCycleTyper } from './useCycleTyper';

const WORDS = ['ab', 'cd'] as const;
const OPTS = { typeMs: 10, deleteMs: 5, holdMs: 100 };

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function setup(enabled: boolean) {
  return renderHook(
    ({ force }: { force?: { index: number; nonce: number } }) => useCycleTyper(WORDS, OPTS, enabled, force),
    { initialProps: { force: undefined } as { force?: { index: number; nonce: number } } },
  );
}

describe('useCycleTyper', () => {
  it('types, holds, deletes and moves to the next word', () => {
    const { result } = setup(true);
    expect(result.current).toEqual({ index: 0, count: 0 });

    act(() => vi.advanceTimersByTime(400));
    expect(result.current).toEqual({ index: 0, count: 1 });

    act(() => vi.advanceTimersByTime(10));
    expect(result.current).toEqual({ index: 0, count: 2 });

    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toEqual({ index: 0, count: 1 });

    // The word empties first, then the cycle moves on to the next one.
    act(() => vi.advanceTimersByTime(5));
    expect(result.current).toEqual({ index: 0, count: 0 });

    act(() => vi.advanceTimersByTime(280));
    expect(result.current).toEqual({ index: 1, count: 1 });
  });

  it('loops back to the first word', () => {
    const { result } = setup(true);

    act(() => vi.advanceTimersByTime(400 + 10 + 100 + 5 + 280));
    expect(result.current.index).toBe(1);

    act(() => vi.advanceTimersByTime(10 + 100 + 5 + 280));
    expect(result.current.index).toBe(0);
  });

  it('jumps to a forced word when the nonce changes', () => {
    const { result, rerender } = setup(true);

    act(() => vi.advanceTimersByTime(400));
    expect(result.current).toEqual({ index: 0, count: 1 });

    rerender({ force: { index: 1, nonce: 1 } });
    expect(result.current).toEqual({ index: 1, count: 0 });
  });

  it('shows the whole first word when motion is disabled', () => {
    const { result } = setup(false);

    act(() => vi.advanceTimersByTime(2000));
    expect(result.current).toEqual({ index: 0, count: WORDS[0].length });
  });
});
