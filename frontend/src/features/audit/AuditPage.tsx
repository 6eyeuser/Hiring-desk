import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { listAudit } from '../../api/admin';
import type { AuditEntry } from '../../api/types';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { Input } from '../../components/primitives/Input';
import { Modal } from '../../components/primitives/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../lib/formatters';

export default function AuditPage() {
  const [entityType, setEntityType] = useState('');
  const [action, setAction] = useState('');
  const [detail, setDetail] = useState<AuditEntry | null>(null);

  const audit = useQuery({
    queryKey: ['audit', { entityType, action }],
    queryFn: () => listAudit({ entity_type: entityType, action, page: 1 }),
  });

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Admin</p>
          <h1>Audit log</h1>
          <p>Every write through the API, including assistant approvals and imports.</p>
        </div>
      </header>

      <div className="filter-bar">
        <Input
          label="Entity"
          placeholder="candidate, job"
          value={entityType}
          onChange={(event) => setEntityType(event.target.value)}
        />
        <Input
          label="Action"
          placeholder="candidate.stage_change"
          value={action}
          onChange={(event) => setAction(event.target.value)}
        />
      </div>

      <Card className="card">
        {audit.isLoading ? (
          <SkeletonTable rows={8} />
        ) : audit.isError ? (
          <ErrorState message={(audit.error as Error).message} onRetry={() => void audit.refetch()} />
        ) : audit.data?.results.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>When</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Via</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {audit.data.results.map((entry) => (
                  <tr key={entry.id}>
                    <td className="tiny faint">{formatDateTime(entry.created_at)}</td>
                    <td>{entry.actor_name || 'System'}</td>
                    <td>{entry.action}</td>
                    <td>
                      {entry.entity_type} #{entry.entity_id}
                    </td>
                    <td>
                      <span className="chip">{entry.via}</span>
                    </td>
                    <td>
                      <Button size="sm" variant="ghost" onClick={() => setDetail(entry)}>
                        Diff
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No audit entries match" />
        )}
      </Card>

      <Modal open={detail !== null} title="Before and after" onClose={() => setDetail(null)}>
        {detail ? (
          <div className="stack">
            <p className="small muted">
              {detail.action} on {detail.entity_type} #{detail.entity_id} by {detail.actor_name || 'System'} (
              {detail.via})
            </p>
            <div className="grid grid--2">
              <div>
                <p className="eyebrow" style={{ marginBottom: 6 }}>
                  Before
                </p>
                <pre className="small" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                  {JSON.stringify(detail.before, null, 2)}
                </pre>
              </div>
              <div>
                <p className="eyebrow" style={{ marginBottom: 6 }}>
                  After
                </p>
                <pre className="small" style={{ whiteSpace: 'pre-wrap', margin: 0 }}>
                  {JSON.stringify(detail.after, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
