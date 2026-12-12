import { Skeleton } from '../ui/Skeleton';

interface CardStatusProps {
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  rows?: number;
  label: string;
}

/**
 * Flat skeleton or one-line error with a maroon retry, in the same chrome
 * on every live card.
 */
export function CardStatus({ loading, error, onRetry, rows = 3, label }: CardStatusProps) {
  if (loading) {
    return (
      <div className="mosaic-status" role="status" aria-label={`Loading ${label}`}>
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton key={index} height={index === 0 ? 30 : 18} width={index === 0 ? '70%' : '100%'} />
        ))}
      </div>
    );
  }
  if (error) {
    return (
      <div className="mosaic-status mosaic-status--error" role="alert">
        <p>{label} did not load.</p>
        {onRetry ? (
          <button type="button" className="mosaic-retry" onClick={onRetry}>
            Retry
          </button>
        ) : null}
      </div>
    );
  }
  return null;
}
