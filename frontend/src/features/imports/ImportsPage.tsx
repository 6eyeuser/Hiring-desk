import { useQuery } from '@tanstack/react-query';
import { FileUp } from 'lucide-react';
import { Link } from 'react-router-dom';

import { listImports } from '../../api/imports';
import { Card } from '../../components/primitives/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../lib/formatters';
import { useAuth } from '../auth/AuthContext';

const STATUS_LABELS: Record<string, string> = {
  uploaded: 'Uploaded',
  previewed: 'Previewed',
  committed: 'Committed',
  discarded: 'Discarded',
};

export default function ImportsPage() {
  const { can } = useAuth();
  const imports = useQuery({ queryKey: ['imports'], queryFn: listImports });

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Data in</p>
          <h1>Imports</h1>
          <p>Upload a messy CSV, review every fix, then commit on purpose.</p>
        </div>
        {can('import.create') ? (
          <Link to="/app/imports/new" className="btn btn--primary">
            <FileUp size={15} /> New import
          </Link>
        ) : null}
      </header>

      <Card className="card">
        {imports.isLoading ? (
          <SkeletonTable rows={4} />
        ) : imports.isError ? (
          <ErrorState message={(imports.error as Error).message} onRetry={() => void imports.refetch()} />
        ) : imports.data?.results.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>File</th>
                  <th>Uploaded by</th>
                  <th>Status</th>
                  <th>Rows</th>
                  <th>Clean</th>
                  <th>Fixed</th>
                  <th>Rejected</th>
                  <th>Duplicates</th>
                  <th>When</th>
                </tr>
              </thead>
              <tbody>
                {imports.data.results.map((batch) => (
                  <tr key={batch.id}>
                    <td>
                      <Link to={`/app/imports/${batch.id}`} className="strong">
                        {batch.filename}
                      </Link>
                    </td>
                    <td className="small muted">{batch.uploaded_by_name || '—'}</td>
                    <td>
                      <span className="chip">{STATUS_LABELS[batch.status] ?? batch.status}</span>
                    </td>
                    <td>{batch.total_rows}</td>
                    <td>{batch.clean_rows}</td>
                    <td>{batch.fixed_rows}</td>
                    <td>{batch.rejected_rows}</td>
                    <td>{batch.duplicate_rows}</td>
                    <td className="tiny faint">{formatDateTime(batch.created_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No imports yet"
            description="Start with sample-data/messy_candidates.csv to see the cleaning report."
            action={
              can('import.create') ? (
                <Link to="/app/imports/new" className="btn btn--primary">
                  Upload a CSV
                </Link>
              ) : undefined
            }
          />
        )}
      </Card>
    </div>
  );
}
