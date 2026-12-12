import { Asterisk } from '../../glyphs/Asterisk';
import { relativeTime } from '../../../lib/formatters';
import { NOTIFICATION } from '../sampleData';
import { useCardTilt } from '../useCardTilt';
import type { MosaicLiveData, MosaicVariant } from '../types';

interface ChangeToastProps {
  variant: MosaicVariant;
  data?: MosaicLiveData;
  onOpenEntity?: (entityType: string, entityId: number) => void;
}

function initialsOf(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export function ChangeToast({ variant, data, onOpenEntity }: ChangeToastProps) {
  const tiltRef = useCardTilt<HTMLElement>();
  const live = variant === 'live';
  const activities = live ? (data?.activities ?? []) : [];
  const activity = data?.activity ?? null;

  if (live) {
    return (
      <article
        ref={tiltRef}
        className="mosaic__card mosaic-card notif notif--live"
        aria-label="Latest activity"
      >
        <div className="notif__head">
          <strong className="notif__title">Latest activity</strong>
          {activities.length ? (
            <span className="mosaic-mono-tag">{activities.length} recent</span>
          ) : null}
        </div>

        {activities.length === 0 ? (
          <p className="mosaic-empty">No activity recorded yet.</p>
        ) : (
          <ul className="activity-list">
            {activities.slice(0, 5).map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  className="activity-row"
                  onClick={() => onOpenEntity?.(entry.entity_type, entry.entity_id)}
                >
                  <span className="activity-row__avatar" aria-hidden>
                    {initialsOf(entry.actor_name || '—')}
                  </span>
                  <span className="activity-row__body">
                    <span className="activity-row__text">{entry.summary}</span>
                    <span className="activity-row__time">{relativeTime(entry.created_at)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </article>
    );
  }

  const detail = activity ? activity.summary : NOTIFICATION.detail;
  const time = activity ? relativeTime(activity.created_at) : NOTIFICATION.time;

  return (
    <article ref={tiltRef} className="mosaic__card mosaic-card notif" aria-label="Approved change">
      <span className="mosaic-glare" aria-hidden="true" />
      <div className="notif__ledge" aria-hidden="true" />
      <div className="notif__toast">
        <span className="notif__badge" aria-hidden="true">
          <Asterisk size={17} color="#f6f2e6" />
        </span>
        <div className="notif__body">
          <strong className="notif__title">{NOTIFICATION.title}</strong>
          <p className="notif__sub">{detail}</p>
        </div>
        {time ? <span className="notif__time">{time}</span> : null}
      </div>
    </article>
  );
}
