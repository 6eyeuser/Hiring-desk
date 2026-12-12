import { useQuery } from '@tanstack/react-query';
import { ArrowUpRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { listCandidates } from '../../api/candidates';
import { getDashboardSummary } from '../../api/dashboard';
import type { Stage } from '../../api/types';
import { Mosaic } from '../../components/mosaic/Mosaic';
import { Card } from '../../components/primitives/Card';
import { Button } from '../../components/primitives/Button';
import { Skeleton } from '../../components/ui/Skeleton';
import { STAGES } from '../../lib/constants';
import { useAuth } from '../auth/AuthContext';

const EMPTY_STAGES: Record<Stage, number> = {
  applied: 0,
  screening: 0,
  interview: 0,
  offer: 0,
  hired: 0,
  rejected: 0,
};

export default function DashboardPage() {
  const { user, can } = useAuth();
  const navigate = useNavigate();

  const summary = useQuery({ queryKey: ['dashboard'], queryFn: getDashboardSummary });

  const stages = summary.data?.stage_counts ?? EMPTY_STAGES;
  const activeStage = STAGES.reduce(
    (best, stage) => (stages[stage.value] > stages[best] ? stage.value : best),
    STAGES[0].value as Stage,
  );

  const candidates = useQuery({
    queryKey: ['candidates', 'mosaic', activeStage],
    queryFn: () => listCandidates({ stage: activeStage, page_size: 3 }),
    enabled: Boolean(summary.data),
  });

  const error = summary.error ?? candidates.error;
  const loading =
    summary.isLoading || (Boolean(summary.data) && candidates.isLoading);

  const retry = () => {
    void summary.refetch();
    void candidates.refetch();
  };

  const data = summary.data;
  const buckets = data?.joinable_buckets;

  const figures = [
    { label: 'Candidates', value: data?.total_candidates ?? 0 },
    { label: 'Open roles', value: data?.open_jobs ?? 0 },
    { label: 'Joinable ≤ 30 days', value: data?.joinable_total ?? 0 },
    { label: 'Stale for 14+ days', value: data?.stale_count ?? 0 },
  ];

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Hiring desk</p>
          <h1>Good to see you, {user?.full_name?.split(' ')[0]}</h1>
          <p>Here is where your pipeline stands today.</p>
        </div>
        <Button variant="primary" onClick={() => navigate('/app/candidates')}>
          Open candidates <ArrowUpRight size={15} />
        </Button>
      </header>

      {summary.isError ? null : (
        <div className="grid grid--4" aria-label="Desk figures" style={{ marginBottom: 18 }}>
          {figures.map((figure) => (
            <Card key={figure.label} className="card">
              {summary.isLoading ? (
                <Skeleton height={34} width="55%" />
              ) : (
                <p className="stat-value">{figure.value}</p>
              )}
              <p className="stat-label">{figure.label}</p>
              {figure.label === 'Joinable ≤ 30 days' && buckets ? (
                <p className="tiny faint" style={{ marginTop: 4 }}>
                  {buckets.immediate} immediate · {buckets.within_15} ≤15d · {buckets.within_30} ≤30d
                </p>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      <Mosaic
        variant="live"
        loading={loading}
        error={error ? (error as Error).message : null}
        onRetry={retry}
        canWrite={can('import.create')}
        data={{
          stages,
          total: data?.total_candidates ?? 0,
          activity: data?.recent_activity[0] ?? null,
          activities: data?.recent_activity ?? [],
          imports: data?.recent_imports ?? [],
          candidates: candidates.data?.results ?? [],
        }}
        onNewImport={() => navigate('/app/imports/new')}
        onOpenImport={(id) => navigate(`/app/imports/${id}`)}
        onOpenCandidate={(id) => navigate(`/app/candidates?candidate=${id}`)}
        onAsk={(question) => navigate(`/app/assistant?q=${encodeURIComponent(question)}`)}
      />
    </div>
  );
}
