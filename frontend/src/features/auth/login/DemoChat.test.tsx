import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DemoChat } from './DemoChat';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('DemoChat', () => {
  it('types the question, the answer and then the sources', async () => {
    render(<DemoChat reduced={false} />);

    // The question types in first.
    expect(screen.getByText('W')).toBeInTheDocument();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });

    expect(screen.getByText('Who can join within 30 days?')).toBeInTheDocument();
    expect(screen.getByText('4 candidates can join within 30 days.')).toBeInTheDocument();
    expect(screen.getByText('[candidate:42]')).toBeInTheDocument();
    expect(screen.getByText('[leave_policy.pdf p.2]')).toBeInTheDocument();
  });

  it('shows the first exchange finished under reduced motion', () => {
    render(<DemoChat reduced />);

    expect(screen.getByText('Who can join within 30 days?')).toBeInTheDocument();
    expect(screen.getByText('4 candidates can join within 30 days.')).toBeInTheDocument();
    expect(screen.getByText('[candidate:42]')).toBeInTheDocument();
  });
});
