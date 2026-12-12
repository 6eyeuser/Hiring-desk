import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { moveCandidate } from '../../api/candidates';
import { listJobs } from '../../api/jobs';
import { getPipeline } from '../../api/pipeline';
import type { PipelineResponse, Stage } from '../../api/types';
import { Card } from '../../components/primitives/Card';
import { Select } from '../../components/primitives/Select';
import { useToast } from '../../components/primitives/Toast';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { STAGES } from '../../lib/constants';
import { useAuth } from '../auth/AuthContext';
import { CandidateDrawer } from '../candidates/CandidateDrawer';
import { KanbanBoard } from './KanbanBoard';
import { moveInPipeline } from './pipelineCache';

export default function PipelinePage() {
  const { can } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [jobFilter, setJobFilter] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const openCandidateId = searchParams.get('candidate')
    ? Number(searchParams.get('candidate'))
    : null;

  const jobs = useQuery({
    queryKey: ['jobs', 'for-select'],
    queryFn: () => listJobs({ page_size: 100 }),
  });
  const queryKey = ['pipeline', jobFilter];
  const pipeline = useQuery({
    queryKey,
    queryFn: () => getPipeline(jobFilter ? Number(jobFilter) : undefined),
  });

  const moveMutation = useMutation({
    mutationFn: ({ id, stage }: { id: number; stage: Stage }) => moveCandidate(id, stage),
    onSuccess: () => {
      notify('Stage updated.');
      void queryClient.invalidateQueries({ queryKey: ['pipeline'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
      void queryClient.invalidateQueries({ queryKey: ['candidate'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  function handleMove(candidateId: number, fromStage: Stage, toStage: Stage) {
    const previous = queryClient.getQueryData<PipelineResponse>(queryKey);
    queryClient.setQueryData<PipelineResponse>(queryKey, (current) =>
      current ? moveInPipeline(current, candidateId, fromStage, toStage) : current,
    );
    moveMutation.mutate(
      { id: candidateId, stage: toStage },
      {
        onError: () => {
          if (previous) queryClient.setQueryData(queryKey, previous);
        },
      },
    );
  }

  function openCandidate(candidateId: number) {
    const params = new URLSearchParams(searchParams);
    params.set('candidate', String(candidateId));
    setSearchParams(params);
  }

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Board</p>
          <h1>Pipeline</h1>
          <p>Drag a card to another column. Each move is written to the audit log.</p>
        </div>
        <div className="row">
          <Select
            aria-label="Filter pipeline by job"
            value={jobFilter}
            onChange={(event) => setJobFilter(event.target.value)}
            options={[
              { value: '', label: 'All jobs' },
              ...(jobs.data?.results.map((job) => ({ value: job.id, label: job.title })) ?? []),
            ]}
          />
        </div>
      </header>

      {pipeline.isLoading ? (
        <Card className="card">
          <div className="row" style={{ alignItems: 'stretch' }}>
            {STAGES.map((stage) => (
              <div key={stage.value} style={{ flex: 1 }}>
                <Skeleton height={240} />
              </div>
            ))}
          </div>
        </Card>
      ) : pipeline.isError ? (
        <Card className="card">
          <ErrorState
            message={(pipeline.error as Error).message}
            onRetry={() => void pipeline.refetch()}
          />
        </Card>
      ) : (
        <KanbanBoard
          stages={pipeline.data?.stages ?? []}
          onMove={handleMove}
          readOnly={!can('candidate.move_stage')}
          onOpen={openCandidate}
        />
      )}

      <CandidateDrawer
        candidateId={openCandidateId}
        onClose={() => {
          const params = new URLSearchParams(searchParams);
          params.delete('candidate');
          setSearchParams(params);
        }}
      />
    </div>
  );
}
