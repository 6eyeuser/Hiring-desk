import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';

import { listCandidates, moveCandidate } from '../../api/candidates';
import { deleteJob, getJob, updateJob } from '../../api/jobs';
import { getPipeline } from '../../api/pipeline';
import type { Candidate, Job, PipelineResponse, Stage } from '../../api/types';
import { Badge } from '../../components/primitives/Badge';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { Select } from '../../components/primitives/Select';
import { Tabs } from '../../components/primitives/Tabs';
import { useToast } from '../../components/primitives/Toast';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton, SkeletonTable } from '../../components/ui/Skeleton';
import { JOB_STATUSES } from '../../lib/constants';
import { experienceLabel, formatSalary, noticeLabel } from '../../lib/formatters';
import { useAuth } from '../auth/AuthContext';
import { CandidateDrawer } from '../candidates/CandidateDrawer';
import { KanbanBoard } from '../pipeline/KanbanBoard';
import { moveInPipeline } from '../pipeline/pipelineCache';
import { JobForm, type JobFormValues } from './JobForm';

export default function JobDetailPage() {
  const { id } = useParams();
  const jobId = Number(id);
  const { can } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [tab, setTab] = useState('pipeline');
  const [openCandidate, setOpenCandidate] = useState<number | null>(null);

  const job = useQuery({ queryKey: ['job', jobId], queryFn: () => getJob(jobId) });
  const candidates = useQuery({
    queryKey: ['candidates', 'job', jobId],
    queryFn: () => listCandidates({ job: jobId, page_size: 100 }),
    enabled: Number.isFinite(jobId),
  });
  const pipelineKey = ['pipeline', String(jobId)];
  const pipeline = useQuery({
    queryKey: pipelineKey,
    queryFn: () => getPipeline(jobId),
    enabled: Number.isFinite(jobId),
  });

  const updateMutation = useMutation({
    mutationFn: (payload: Partial<JobFormValues>) =>
      updateJob(jobId, {
        ...payload,
        status: payload.status as Job['status'] | undefined,
        employment_type: payload.employment_type as Job['employment_type'] | undefined,
        openings: payload.openings ? Number(payload.openings) : undefined,
        required_skills: payload.required_skills
          ?.split(',')
          .map((skill) => skill.trim().toLowerCase())
          .filter(Boolean),
      }),
    onSuccess: () => {
      notify('Job updated.');
      void queryClient.invalidateQueries({ queryKey: ['job', jobId] });
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteJob(jobId),
    onSuccess: () => {
      notify('Job deleted.');
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
      navigate('/app/jobs');
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const moveMutation = useMutation({
    mutationFn: ({ candidateId, stage }: { candidateId: number; stage: Stage }) =>
      moveCandidate(candidateId, stage),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['candidates', 'job', jobId] });
      void queryClient.invalidateQueries({ queryKey: ['pipeline'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
      void queryClient.invalidateQueries({ queryKey: ['candidate'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  function handleMove(candidateId: number, fromStage: Stage, toStage: Stage) {
    const previous = queryClient.getQueryData<PipelineResponse>(pipelineKey);
    queryClient.setQueryData<PipelineResponse>(pipelineKey, (current) =>
      current ? moveInPipeline(current, candidateId, fromStage, toStage) : current,
    );
    moveMutation.mutate(
      { candidateId, stage: toStage },
      {
        onError: () => {
          if (previous) queryClient.setQueryData(pipelineKey, previous);
        },
      },
    );
  }

  if (job.isLoading) {
    return (
      <div className="stack">
        <Skeleton height={30} width="40%" />
        <Skeleton height={200} />
      </div>
    );
  }
  if (job.isError || !job.data) {
    return <ErrorState message={(job.error as Error)?.message ?? 'Job not found.'} onRetry={() => void job.refetch()} />;
  }

  const editable = can('job.update');

  return (
    <div className="page-enter">
      <div className="breadcrumbs">
        <Link to="/app/jobs">Jobs</Link>
        <span>/</span>
        <span>{job.data.title}</span>
      </div>

      <header className="page-header">
        <div>
          <div className="row">
            <Badge value={job.data.status} />
            <span className="tiny faint">{job.data.department}</span>
          </div>
          <h1 style={{ marginTop: 8 }}>{job.data.title}</h1>
          <p>
            {job.data.location} · {job.data.openings} opening{job.data.openings === 1 ? '' : 's'} ·{' '}
            {job.data.candidate_count} candidates
          </p>
        </div>
        <div className="row">
          {editable ? (
            <Select
              aria-label="Job status"
              value={job.data.status}
              onChange={(event) => updateMutation.mutate({ status: event.target.value })}
              options={[...JOB_STATUSES]}
            />
          ) : null}
          {can('job.delete') ? (
            <Button
              variant="danger"
              size="sm"
              loading={deleteMutation.isPending}
              onClick={() => {
                if (window.confirm(`Delete ${job.data.title}? Candidates stay, but lose their job link.`)) {
                  deleteMutation.mutate();
                }
              }}
            >
              Delete
            </Button>
          ) : null}
        </div>
      </header>

      <Tabs
        tabs={[
          { id: 'pipeline', label: 'Pipeline' },
          { id: 'candidates', label: 'Candidates' },
          { id: 'details', label: 'Details' },
        ]}
        active={tab}
        onChange={setTab}
      />

      <div style={{ marginTop: 18 }}>
        {tab === 'pipeline' ? (
          pipeline.isLoading ? (
            <Skeleton height={300} />
          ) : pipeline.isError ? (
            <ErrorState
              message={(pipeline.error as Error).message}
              onRetry={() => void pipeline.refetch()}
            />
          ) : (
            <KanbanBoard
              stages={pipeline.data?.stages ?? []}
              onMove={handleMove}
              readOnly={!can('candidate.move_stage')}
              onOpen={setOpenCandidate}
            />
          )
        ) : null}

        {tab === 'candidates' ? (
          <Card className="card">
            {candidates.isLoading ? (
              <SkeletonTable />
            ) : candidates.data?.results.length ? (
              <div className="table-wrap">
                <table className="data">
                  <thead>
                    <tr>
                      <th>Name</th>
                      <th>Stage</th>
                      <th>Experience</th>
                      <th>Notice</th>
                      <th>Expected</th>
                    </tr>
                  </thead>
                  <tbody>
                    {candidates.data.results.map((candidate: Candidate) => (
                      <tr key={candidate.id}>
                        <td>
                          <button
                            onClick={() => setOpenCandidate(candidate.id)}
                            style={{ background: 'none', border: 'none', padding: 0 }}
                            className="strong"
                          >
                            {candidate.full_name}
                          </button>
                        </td>
                        <td>
                          <Badge value={candidate.stage} />
                        </td>
                        <td>{experienceLabel(candidate.experience_years)}</td>
                        <td>{noticeLabel(candidate.notice_period_days)}</td>
                        <td>{formatSalary(candidate.expected_salary)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <EmptyState title="No candidates for this job yet" />
            )}
          </Card>
        ) : null}

        {tab === 'details' ? (
          <Card className="card">
            {editable ? (
              <JobForm
                job={job.data}
                submitting={updateMutation.isPending}
                onSubmit={(values) => updateMutation.mutate(values)}
              />
            ) : (
              <div className="stack">
                <p className="small muted">{job.data.description || 'No description.'}</p>
                <div className="row">
                  {job.data.required_skills.map((skill) => (
                    <span key={skill} className="chip">
                      {skill}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </Card>
        ) : null}
      </div>

      <CandidateDrawer candidateId={openCandidate} onClose={() => setOpenCandidate(null)} />
    </div>
  );
}
