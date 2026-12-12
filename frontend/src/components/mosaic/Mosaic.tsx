import './Mosaic.css';

import { AskSearch } from './cards/AskSearch';
import { ChangeToast } from './cards/ChangeToast';
import { CleanHero } from './cards/CleanHero';
import { DataIn } from './cards/DataIn';
import { PipelineInsights } from './cards/PipelineInsights';
import { useEntranceOnce } from './useEntranceOnce';
import { useMediaQuery } from './useMediaQuery';
import type { MosaicProps } from './types';

export function Mosaic({
  variant,
  data,
  loading,
  error,
  onRetry,
  canWrite,
  onOpenImport,
  onNewImport,
  onOpenCandidate,
  onAsk,
}: MosaicProps) {
  const { ref, state } = useEntranceOnce<HTMLDivElement>();
  const mobile = useMediaQuery('(max-width: 700px)');
  const motionClass = state === 'pending' ? 'motion-pending' : state === 'running' ? 'entrance-run' : '';

  return (
    <div
      ref={ref}
      className={`mosaic ${mobile ? 'mosaic--mobile' : ''} ${motionClass}`.trim()}
      role="group"
      aria-label="Feature overview"
    >
      <ChangeToast
        variant={variant}
        data={data}
        onOpenEntity={(entityType, entityId) =>
          entityType === 'candidate' ? onOpenCandidate?.(entityId) : undefined
        }
      />
      <DataIn
        variant={variant}
        data={data}
        loading={loading}
        error={error}
        onRetry={onRetry}
        canWrite={canWrite}
        onOpenImport={onOpenImport}
        onNewImport={onNewImport}
      />
      <CleanHero
        variant={variant}
        data={data}
        loading={loading}
        error={error}
        onRetry={onRetry}
        canWrite={canWrite}
        onOpenCandidate={onOpenCandidate}
      />
      <PipelineInsights variant={variant} data={data} loading={loading} error={error} onRetry={onRetry} />
      <AskSearch variant={variant} onAsk={onAsk} />
    </div>
  );
}
