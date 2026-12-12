import { Asterisk } from '../../glyphs/Asterisk';
import { Cursor } from '../../glyphs/Cursor';
import { Tick } from '../../glyphs/Tick';
import { STAGES } from '../../../lib/constants';
import { noticeLabel } from '../../../lib/formatters';
import { CLEAN_ROWS, CLEANED_TABLE } from '../sampleData';
import { CardStatus } from '../CardStatus';
import { useCardTilt } from '../useCardTilt';
import type { MosaicLiveData, MosaicQueryState, MosaicVariant } from '../types';

interface CleanHeroProps extends MosaicQueryState {
  variant: MosaicVariant;
  data?: MosaicLiveData;
  canWrite?: boolean;
  onOpenCandidate?: (id: number) => void;
}

const MESSY_ROWS = [
  { cells: ['  rAHUL sharma ', '98765 43210', '2 months'], dirty: [0, 1] },
  { cells: ['python;django', 'rahul@@gmail', '12 LPA'], dirty: [0, 1] },
  { cells: [' meera nair', 'react / typescript', '15 days'], dirty: [1] },
  { cells: ['IMRAN qureshi', 'sql; tableau', '60 days'], dirty: [0] },
  { cells: [' aditi menon ', 'design, research', 'immediate'], dirty: [2] },
  { cells: ['kabir shah', 'node.js;aws', '45 days'], dirty: [1] },
];

export function CleanHero({ variant, data, loading, error, onRetry, canWrite, onOpenCandidate }: CleanHeroProps) {
  const tiltRef = useCardTilt<HTMLElement>();
  const live = variant === 'live';

  if (live) {
    const stages = data?.stages;
    const active = STAGES.reduce(
      (best, stage) => ((stages?.[stage.value] ?? 0) > (stages?.[best.value] ?? 0) ? stage : best),
      STAGES[0],
    );
    const activeCount = stages?.[active.value] ?? 0;

    return (
      <article ref={tiltRef} className="mosaic__card mosaic-card automate automate--live" aria-label="Pipeline">
        <span className="mosaic-glare" aria-hidden="true" />
        <div className="automate__copy">
          <div className="row row--between" style={{ gap: 8 }}>
            <h2>
              Your
              <br />
              <span className="g">pipeline.</span>
            </h2>
            {canWrite ? (
              <span className="mosaic-mono-tag">6 stages</span>
            ) : (
              <span className="mosaic-mono-tag" title="Your role cannot move candidates">
                read only
              </span>
            )}
          </div>
          <p className="automate__sub">Where every candidate stands right now.</p>
        </div>

        <CardStatus loading={loading} error={error} onRetry={onRetry} rows={3} label="Pipeline" />

        {!loading && !error ? (
          <>
            <ul className="live-stages">
              {STAGES.map((stage) => (
                <li key={stage.value} className={stage.value === active.value ? 'live-stage live-stage--active' : 'live-stage'}>
                  <span className="live-stage__label">{stage.label}</span>
                  <span className="live-stage__count">{stages?.[stage.value] ?? 0}</span>
                </li>
              ))}
            </ul>

            <div className="live-candidates">
              <p className="mosaic-mono-tag">
                Top {Math.min(3, activeCount)} in {active.label}
              </p>
              {data?.candidates.length ? (
                data.candidates.slice(0, 3).map((candidate) => (
                  <button
                    key={candidate.id}
                    type="button"
                    className="live-candidate"
                    onClick={() => onOpenCandidate?.(candidate.id)}
                  >
                    <span className="live-candidate__name">{candidate.full_name}</span>
                    <span className="live-candidate__meta">{noticeLabel(candidate.notice_period_days)}</span>
                  </button>
                ))
              ) : (
                <p className="mosaic-empty">No candidates in this stage.</p>
              )}
            </div>
          </>
        ) : null}
      </article>
    );
  }

  return (
    <article ref={tiltRef} className="mosaic__card mosaic-card automate" aria-label="Clean your data">
      <span className="mosaic-glare" aria-hidden="true" />
      <div className="automate__copy">
        <h2>
          <span className="g">Clean</span> your data.
          <br />
          Hire with confidence.
        </h2>
        <p className="automate__sub">From messy spreadsheet to a tracked pipeline, with every change reviewed.</p>
      </div>

      <div className="automate__windows" aria-hidden="true">
        <div className="window window--back">
          <div className="window__bar">
            <span className="window__dot" />
            <span className="window__dot" />
            <span className="window__dot" />
          </div>
          <div className="sheet sheet--messy">
            <div className="sheet__rail">
              {MESSY_ROWS.map((_, index) => (
                <span key={index}>{index + 1}</span>
              ))}
            </div>
            <div className="sheet__body">
              {MESSY_ROWS.map((row, index) => (
                <div className="sheet__row" key={index}>
                  {row.cells.map((cell, cellIndex) => (
                    <span
                      key={cellIndex}
                      className={row.dirty.includes(cellIndex) ? 'sheet__cell sheet__cell--dirty' : 'sheet__cell'}
                    >
                      {cell}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="window window--front">
          <div className="window__bar">
            <span className="window__dot" />
            <span className="window__dot" />
            <span className="window__dot" />
          </div>
          <div className="sheet sheet--clean">
            <div className="sheet__body">
              <div className="clean-row clean-row--head">
                <span>Name</span>
                <span>Notice</span>
                <span>Skills</span>
              </div>
              {CLEANED_TABLE.map((row, index) => {
                const isFixed = index === 0;
                return (
                  <div className="clean-row" key={row.name}>
                    <span className="clean-cell">{row.name}</span>
                    <span className={isFixed ? 'clean-cell clean-cell--changed' : 'clean-cell'}>
                      {row.notice}
                      {isFixed ? (
                        <em className="clean-cell__was">
                          was {CLEAN_ROWS[0].fixed.find((item) => item.column === 1)?.was}
                        </em>
                      ) : null}
                    </span>
                    <span className={isFixed ? 'clean-cell clean-cell--changed' : 'clean-cell'}>
                      {row.skills}
                      {isFixed ? (
                        <em className="clean-cell__was">
                          was {CLEAN_ROWS[0].fixed.find((item) => item.column === 2)?.was}
                        </em>
                      ) : null}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <span className="hero-pill hero-pill--done">
        <span className="hero-pill__disc">
          <Tick size={15} />
        </span>
        Import cleaned
      </span>
      <span className="hero-pill hero-pill--count" aria-hidden="true">
        14 rows fixed
      </span>

      <span className="pill-ai" aria-hidden="true">
        <span className="pill-ai__lines">
          <span />
          <span />
        </span>
        <Asterisk size={18} color="#eff4e6" stroke="var(--mosaic-sage-ink)" />
      </span>

      <span className="hero-cursor" aria-hidden="true">
        <Cursor size={30} />
      </span>
    </article>
  );
}
