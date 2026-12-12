import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { PipelineStage } from '../../api/types';
import { STAGES } from '../../lib/constants';
import { KanbanBoard } from './KanbanBoard';

const stages: PipelineStage[] = STAGES.map((stage) => ({
  key: stage.value,
  label: stage.label,
  count: stage.value === 'screening' ? 7 : 0,
  candidates:
    stage.value === 'screening'
      ? [
          {
            id: 1,
            full_name: 'Ananya Iyer',
            job_title: 'Product Designer',
            skills: ['figma', 'research'],
            notice_period_days: 15,
            updated_at: '2026-01-01T00:00:00Z',
          },
        ]
      : [],
  has_more: stage.value === 'screening',
}));

describe('KanbanBoard', () => {
  it('renders six columns with the server counts', () => {
    render(<KanbanBoard stages={stages} onMove={vi.fn()} />);
    expect(screen.getByLabelText('Screening column, 7 candidates')).toBeInTheDocument();
    expect(screen.getByLabelText('Applied column, 0 candidates')).toBeInTheDocument();
    expect(screen.getByText('Ananya Iyer')).toBeInTheDocument();
  });

  it('notes when a column is truncated', () => {
    render(<KanbanBoard stages={stages} onMove={vi.fn()} />);
    expect(screen.getByText('Showing 1 of 7')).toBeInTheDocument();
  });

  it('opens a candidate when the card is activated', async () => {
    const onOpen = vi.fn();
    render(<KanbanBoard stages={stages} onMove={vi.fn()} onOpen={onOpen} />);
    await userEvent.click(screen.getByRole('button', { name: /Ananya Iyer/ }));
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  it('explains that viewers cannot drag', () => {
    render(<KanbanBoard stages={stages} onMove={vi.fn()} readOnly />);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Viewers can look but cannot move candidates.');
  });
});
