import { FileGlyph } from '../../glyphs/FileGlyph';
import { DATA_IN } from '../sampleData';
import { CardStatus } from '../CardStatus';
import { useCardTilt } from '../useCardTilt';
import type { MosaicLiveData, MosaicQueryState, MosaicVariant } from '../types';

interface DataInProps extends MosaicQueryState {
  variant: MosaicVariant;
  data?: MosaicLiveData;
  canWrite?: boolean;
  onOpenImport?: (id: number) => void;
  onNewImport?: () => void;
}

const STATUS_LABEL: Record<string, string> = {
  uploaded: 'uploaded',
  previewed: 'previewed',
  committed: 'committed',
  discarded: 'discarded',
};

export function DataIn({ variant, data, loading, error, onRetry, canWrite, onOpenImport, onNewImport }: DataInProps) {
  const tiltRef = useCardTilt<HTMLElement>();
  const live = variant === 'live';

  return (
    <article
      ref={tiltRef}
      className="mosaic__card mosaic-card connect"
      aria-label={live ? 'Recent imports' : 'Connect your data'}
    >
      <span className="mosaic-glare" aria-hidden="true" />
      <h2 className="connect__title">
        {live ? (
          <>
            Recent
            <br />
            imports.
          </>
        ) : (
          <>
            {DATA_IN.heading[0]}
            <br />
            {DATA_IN.heading[1]}
          </>
        )}
      </h2>
      <p className="connect__sub">{live ? 'Last three batches' : DATA_IN.sub}</p>

      <CardStatus loading={loading} error={error} onRetry={onRetry} rows={3} label="Imports" />

      {!loading && !error ? (
        live ? (
          <div className="connect__rows">
            {data?.imports.length ? (
              data.imports.slice(0, 3).map((batch) => (
                <button
                  key={batch.id}
                  type="button"
                  className="data-chip data-chip--button"
                  onClick={() => onOpenImport?.(batch.id)}
                >
                  <FileGlyph size={18} />
                  <span className="data-chip__name">{batch.filename}</span>
                  <span className={`data-chip__status data-chip__status--${batch.status}`}>
                    {STATUS_LABEL[batch.status] ?? batch.status}
                  </span>
                </button>
              ))
            ) : (
              <p className="mosaic-empty">No imports yet.</p>
            )}
            {canWrite ? (
              <button type="button" className="data-chip data-chip--new" onClick={onNewImport}>
                <span className="data-chip__plus" aria-hidden="true">
                  +
                </span>
                New import
              </button>
            ) : null}
          </div>
        ) : (
          <div className="connect__rows">
            {DATA_IN.chips.map((row, rowIndex) => (
              <div className="connect__row" key={rowIndex}>
                {row.map((chip) => (
                  <span className="data-chip" key={chip.name}>
                    <FileGlyph size={18} />
                    <span className="data-chip__name">{chip.name}</span>
                    <span className="data-chip__ext">{chip.ext}</span>
                  </span>
                ))}
              </div>
            ))}
            <span className="chip-floating-wrap" aria-hidden="true">
              <span className="data-chip chip-floating">
                <FileGlyph size={18} />
                <span className="data-chip__name">{DATA_IN.floating.name}</span>
                <span className="data-chip__ext">{DATA_IN.floating.ext}</span>
                <span className="chip-floating__dot" />
              </span>
            </span>
          </div>
        )
      ) : null}
    </article>
  );
}
