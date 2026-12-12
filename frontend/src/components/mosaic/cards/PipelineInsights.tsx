import { STAGES } from '../../../lib/constants';
import { PIPELINE } from '../sampleData';
import { CardStatus } from '../CardStatus';
import { useCardTilt } from '../useCardTilt';
import type { MosaicLiveData, MosaicQueryState, MosaicVariant } from '../types';

interface PipelineInsightsProps extends MosaicQueryState {
  variant: MosaicVariant;
  data?: MosaicLiveData;
}

const MAX_HEIGHT = 265;

interface Bar {
  label: string;
  count: number;
  height: number;
}

export function PipelineInsights({ variant, data, loading, error, onRetry }: PipelineInsightsProps) {
  const tiltRef = useCardTilt<HTMLElement>();
  const live = variant === 'live';

  const counts = live
    ? STAGES.map((stage) => ({ label: stage.label.toUpperCase(), count: data?.stages[stage.value] ?? 0 }))
    : PIPELINE.map((item) => ({ label: item.label, count: item.count }));

  const maxCount = Math.max(1, ...counts.map((item) => item.count));
  const bars: Bar[] = live
    ? counts.map((item) => ({
        ...item,
        height: item.count === 0 ? 6 : Math.max(14, Math.round((item.count / maxCount) * MAX_HEIGHT)),
      }))
    : PIPELINE.map((item) => ({ label: item.label, count: item.count, height: item.height }));

  const peak = Math.max(...bars.map((bar) => bar.count));
  const total = live ? (data?.total ?? 0) : 40;
  const summary = bars.map((bar) => `${bar.label[0]}${bar.label.slice(1).toLowerCase()} ${bar.count}`).join(', ');

  return (
    <article ref={tiltRef} className="mosaic__card mosaic-card insights" aria-label="Pipeline insights">
      <span className="mosaic-glare" aria-hidden="true" />
      <span className="insights__tag">Pipeline Insights</span>

      {loading ? (
        <CardStatus loading rows={3} label="Pipeline insights" />
      ) : error ? (
        <CardStatus error={error} onRetry={onRetry} label="Pipeline insights" />
      ) : (
        <>
          <h2 className="insights__number">{total} candidates</h2>
          <p className="insights__sub">{live ? 'in your pipeline' : 'tracked this week'}</p>

          <div className="insights__chart" role="img" aria-label={`Candidates per stage: ${summary}`}>
            {bars.map((bar) => {
              const highlighted = live
                ? (bar.count === peak && peak > 0)
                : bar.label === 'INTERVIEW';
              return (
                <div className="bar-col" key={bar.label}>
                  <div
                    className={highlighted ? 'bar bar--highlight' : 'bar'}
                    style={{ height: `calc(${bar.height} * var(--u))` }}
                  >
                    <span className="bar__value">{bar.count}</span>
                  </div>
                  <span className="bar-col__label">{bar.label}</span>
                  <span className="bar__tip" aria-hidden="true">
                    {bar.label} · {bar.count}
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </article>
  );
}
