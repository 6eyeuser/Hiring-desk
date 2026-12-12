import { AlertTriangle } from 'lucide-react';

import { Button } from '../primitives/Button';

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="empty-state" role="alert">
      <span className="empty-state__icon" style={{ color: 'var(--danger)' }}>
        <AlertTriangle size={22} aria-hidden />
      </span>
      <p className="strong">Something did not load</p>
      <p className="small faint" style={{ marginTop: 6 }}>{message}</p>
      {onRetry ? (
        <div style={{ marginTop: 16 }}>
          <Button onClick={onRetry}>Try again</Button>
        </div>
      ) : null}
    </div>
  );
}
