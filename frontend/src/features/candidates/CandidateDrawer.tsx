import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';

import {
  deleteCandidate,
  getCandidate,
  getCandidateHistory,
  updateCandidate,
} from '../../api/candidates';
import { listJobs } from '../../api/jobs';
import type { Candidate, Stage } from '../../api/types';
import { Badge } from '../../components/primitives/Badge';
import { Button } from '../../components/primitives/Button';
import { Drawer } from '../../components/primitives/Drawer';
import { Input } from '../../components/primitives/Input';
import { Select } from '../../components/primitives/Select';
import { Tabs } from '../../components/primitives/Tabs';
import { Textarea } from '../../components/primitives/Textarea';
import { useToast } from '../../components/primitives/Toast';
import { ErrorState } from '../../components/ui/ErrorState';
import { Skeleton } from '../../components/ui/Skeleton';
import { STAGES } from '../../lib/constants';
import { experienceLabel, formatDateTime, formatSalary } from '../../lib/formatters';
import { useAuth } from '../auth/AuthContext';

interface CandidateDrawerProps {
  candidateId: number | null;
  onClose: () => void;
}

export function CandidateDrawer({ candidateId, onClose }: CandidateDrawerProps) {
  const { can } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState('profile');
  const [notes, setNotes] = useState('');

  const candidateQuery = useQuery({
    queryKey: ['candidate', candidateId],
    queryFn: () => getCandidate(candidateId as number),
    enabled: candidateId !== null,
  });
  const historyQuery = useQuery({
    queryKey: ['candidate-history', candidateId],
    queryFn: () => getCandidateHistory(candidateId as number),
    enabled: candidateId !== null,
  });

  useEffect(() => {
    if (candidateQuery.data) setNotes(candidateQuery.data.notes);
  }, [candidateQuery.data]);

  const updateMutation = useMutation({
    mutationFn: (payload: Partial<Candidate>) => updateCandidate(candidateId as number, payload),
    onSuccess: () => {
      notify('Candidate updated.');
      void queryClient.invalidateQueries({ queryKey: ['candidate', candidateId] });
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteCandidate(candidateId as number),
    onSuccess: () => {
      notify('Candidate deleted.');
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
      onClose();
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const candidate = candidateQuery.data;
  const editable = candidate ? can('candidate.update') : false;

  return (
    <Drawer open={candidateId !== null} title={candidate?.full_name ?? 'Candidate'} onClose={onClose}>
      {candidateQuery.isLoading ? (
        <div className="stack">
          <Skeleton height={28} />
          <Skeleton height={90} />
          <Skeleton height={90} />
        </div>
      ) : candidateQuery.isError ? (
        <ErrorState message={(candidateQuery.error as Error).message} onRetry={() => void candidateQuery.refetch()} />
      ) : candidate ? (
        <div className="stack" style={{ gap: 18 }}>
          <div className="row row--between">
            <Badge value={candidate.stage} />
            <span className="tiny faint">{candidate.job_title || 'No role assigned'}</span>
          </div>

          <Tabs
            tabs={[
              { id: 'profile', label: 'Profile' },
              { id: 'timeline', label: 'Timeline' },
              { id: 'notes', label: 'Notes' },
            ]}
            active={tab}
            onChange={setTab}
          />

          {tab === 'profile' ? (
            <form
              className="form-grid"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                updateMutation.mutate({
                  full_name: String(form.get('full_name')),
                  phone: String(form.get('phone')),
                  location: String(form.get('location')),
                  stage: String(form.get('stage')) as Stage,
                  job: form.get('job') ? Number(form.get('job')) : null,
                  notice_period_days: form.get('notice_period_days')
                    ? Number(form.get('notice_period_days'))
                    : null,
                  expected_salary: form.get('expected_salary')
                    ? Number(form.get('expected_salary'))
                    : null,
                  skills: String(form.get('skills'))
                    .split(',')
                    .map((skill) => skill.trim().toLowerCase())
                    .filter(Boolean),
                });
              }}
            >
              <div className="full">
                <Input label="Full name" name="full_name" defaultValue={candidate.full_name} disabled={!editable} />
              </div>
              <Input label="Email" value={candidate.email} disabled readOnly />
              <Input label="Phone" name="phone" defaultValue={candidate.phone} disabled={!editable} />
              <Input label="Location" name="location" defaultValue={candidate.location} disabled={!editable} />
              <Select
                label="Stage"
                name="stage"
                defaultValue={candidate.stage}
                options={[...STAGES]}
                disabled={!editable}
              />
              <div className="full">
                <JobSelect defaultValue={candidate.job ?? ''} disabled={!editable} />
              </div>
              <Input
                label="Notice period (days)"
                name="notice_period_days"
                type="number"
                defaultValue={candidate.notice_period_days ?? ''}
                disabled={!editable}
              />
              <Input
                label="Expected salary (annual INR)"
                name="expected_salary"
                type="number"
                defaultValue={candidate.expected_salary ?? ''}
                disabled={!editable}
              />
              <div className="full">
                <Input
                  label="Skills"
                  name="skills"
                  defaultValue={candidate.skills.join(', ')}
                  disabled={!editable}
                />
              </div>
              <p className="full small faint">
                {experienceLabel(candidate.experience_years)} experience ·{' '}
                {formatSalary(candidate.expected_salary)} expected
              </p>
              {editable ? (
                <div className="full row" style={{ justifyContent: 'space-between' }}>
                  {can('candidate.delete') ? (
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => deleteMutation.mutate()}
                      loading={deleteMutation.isPending}
                    >
                      Delete
                    </Button>
                  ) : (
                    <span />
                  )}
                  <Button type="submit" variant="primary" size="sm" loading={updateMutation.isPending}>
                    Save changes
                  </Button>
                </div>
              ) : null}
            </form>
          ) : null}

          {tab === 'timeline' ? (
            <div className="stack" style={{ gap: 10 }}>
              {historyQuery.isLoading ? <Skeleton height={60} /> : null}
              {historyQuery.data?.length ? (
                historyQuery.data.map((event) => (
                  <div key={event.id} className="source-row" style={{ display: 'block' }}>
                    <p className="small">
                      <span className="strong">{event.from_stage || 'start'}</span> →{' '}
                      <span className="strong">{event.to_stage}</span>
                    </p>
                    <p className="tiny faint" style={{ marginTop: 4 }}>
                      {event.changed_by_name || 'System'} · {event.via} · {formatDateTime(event.created_at)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="small faint">No stage changes yet.</p>
              )}
            </div>
          ) : null}

          {tab === 'notes' ? (
            <div className="stack">
              <Textarea
                label="Private notes"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                disabled={!editable}
              />
              {editable ? (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => updateMutation.mutate({ notes })}
                  loading={updateMutation.isPending}
                  style={{ alignSelf: 'flex-end' }}
                >
                  Save note
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </Drawer>
  );
}

function JobSelect({ defaultValue, disabled }: { defaultValue: number | ''; disabled: boolean }) {
  const jobs = useQuery({ queryKey: ['jobs', 'for-select'], queryFn: () => listJobs({ page_size: 100 }) });
  return (
    <Select
      label="Job"
      name="job"
      defaultValue={String(defaultValue)}
      disabled={disabled}
      options={[
        { value: '', label: 'No job' },
        ...(jobs.data?.results.map((job) => ({ value: job.id, label: job.title })) ?? []),
      ]}
    />
  );
}
