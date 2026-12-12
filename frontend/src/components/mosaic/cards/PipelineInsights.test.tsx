import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PipelineInsights } from './PipelineInsights';
import type { MosaicLiveData } from '../types';

const LIVE: MosaicLiveData = {
  stages: {
    applied: 3,
    screening: 5,
    interview: 9,
    offer: 2,
    hired: 1,
    rejected: 1,
  },
  total: 21,
  activity: null,
  imports: [],
  candidates: [],
};

function barHeights(container: HTMLElement) {
  return Array.from(container.querySelectorAll<HTMLElement>('.bar')).map((bar) => {
    const match = /calc\((\d+) \*/.exec(bar.style.height);
    return Number(match?.[1] ?? 0);
  });
}

describe('PipelineInsights', () => {
  it('lists every stage in the chart aria label', () => {
    render(<PipelineInsights variant="marketing" />);
    const chart = screen.getByRole('img', { name: /Candidates per stage/ });
    expect(chart).toHaveAccessibleName(
      /Applied 14, Screening 11, Interview 9, Offer 3, Hired 2, Rejected 1/,
    );
  });

  it('scales live bar heights to their counts and highlights the largest', () => {
    const { container } = render(<PipelineInsights variant="live" data={LIVE} />);
    const heights = barHeights(container);
    expect(heights).toHaveLength(6);

    const counts = [3, 5, 9, 2, 1, 1];
    const unit = heights[2] / counts[2];
    heights.forEach((height, index) => {
      expect(Math.abs(height - counts[index] * unit)).toBeLessThanOrEqual(2);
    });

    const highlighted = container.querySelector('.bar--highlight');
    expect(highlighted?.closest('.bar-col')?.textContent).toContain('INTERVIEW');
  });
});
