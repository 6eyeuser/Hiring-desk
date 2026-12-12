import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Mosaic } from './Mosaic';
import type { MosaicLiveData } from './types';

function allowMotion() {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query: string) =>
      ({
        matches: query.includes('prefers-reduced-motion'),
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

const DATA: MosaicLiveData = {
  stages: { applied: 4, screening: 2, interview: 1, offer: 0, hired: 0, rejected: 0 },
  total: 7,
  activity: {
    id: 1,
    summary: 'Ananya Iyer moved from Screening to Interview',
    actor_name: 'Riya Kapoor',
    entity_type: 'candidate',
    entity_id: 4,
    via: 'manual',
    created_at: new Date().toISOString(),
  },
  imports: [
    {
      id: 9,
      filename: 'candidates.csv',
      status: 'committed',
      created_at: new Date().toISOString(),
    },
  ],
  candidates: [],
};

describe('live mosaic', () => {
  it('shows skeletons while loading', () => {
    allowMotion();
    render(<Mosaic variant="live" loading data={DATA} />);
    expect(screen.getAllByRole('status', { name: /Loading/ }).length).toBeGreaterThanOrEqual(3);
  });

  it('shows an error state with a working retry', async () => {
    allowMotion();
    const onRetry = vi.fn();
    render(<Mosaic variant="live" error="Network down" onRetry={onRetry} data={DATA} />);
    expect(screen.queryByText('Network down')).toBeNull();
    expect(screen.getAllByText(/did not load/).length).toBeGreaterThanOrEqual(3);

    await userEvent.click(screen.getAllByRole('button', { name: 'Retry' })[0]);
    expect(onRetry).toHaveBeenCalled();
  });

  it('hides write actions from a viewer', () => {
    allowMotion();
    render(<Mosaic variant="live" data={DATA} canWrite={false} />);
    expect(screen.queryByRole('button', { name: /New import/ })).toBeNull();
    expect(screen.getByText('read only')).toBeInTheDocument();
  });

  it('shows write actions to a recruiter', () => {
    allowMotion();
    render(<Mosaic variant="live" data={DATA} canWrite />);
    expect(screen.getByRole('button', { name: /New import/ })).toBeInTheDocument();
  });
});
