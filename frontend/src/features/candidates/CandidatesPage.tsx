import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import {
  createCandidate,
  listCandidates,
  moveCandidate,
} from '../../api/candidates';
import { listJobs } from '../../api/jobs';
import type { Candidate, Stage } from '../../api/types';
import { Badge } from '../../components/primitives/Badge';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { Input } from '../../components/primitives/Input';
import { Modal } from '../../components/primitives/Modal';
import { Select } from '../../components/primitives/Select';
import { useToast } from '../../components/primitives/Toast';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { STAGES } from '../../lib/constants';
import { experienceLabel, formatSalary, noticeLabel, pluralize } from '../../lib/formatters';
import { useAuth } from '../auth/AuthContext';
import { CandidateDrawer } from './CandidateDrawer';

interface Filters {
  q: string;
  stage: string;
  job: string;
  skill: string;
  min_exp: string;
  max_notice_days: string;
  ordering: string;
}

const EMPTY_FILTERS: Filters = {
  q: '',
  stage: '',
  job: '',
  skill: '',
  min_exp: '',
  max_notice_days: '',
  ordering: '-updated_at',
};

export default function CandidatesPage() {
  const { can } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [filters, setFilters] = useState<Filters>(EMPTY_FILTERS);
  const [selected, setSelected] = useState<number[]>([]);
  const [bulkStage, setBulkStage] = useState<Stage>('screening');
  const [creating, setCreating] = useState(false);
  const openCandidateId = searchParams.get('candidate')
    ? Number(searchParams.get('candidate'))
    : null;

  const candidates = useQuery({
    queryKey: ['candidates', filters],
    queryFn: () => listCandidates({ ...filters, page_size: 100 }),
  });
  const jobs = useQuery({ queryKey: ['jobs', 'for-select'], queryFn: () => listJobs({ page_size: 100 }) });

  const moveMutation = useMutation({
    mutationFn: ({ id, stage }: { id: number; stage: Stage }) => moveCandidate(id, stage),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const createMutation = useMutation({
    mutationFn: createCandidate,
    onSuccess: () => {
      notify('Candidate added.');
      setCreating(false);
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const results = candidates.data?.results ?? [];
  const allSelected = results.length > 0 && selected.length === results.length;

  function openCandidate(id: number) {
    const params = new URLSearchParams(searchParams);
    params.set('candidate', String(id));
    setSearchParams(params);
  }

  function closeCandidate() {
    const params = new URLSearchParams(searchParams);
    params.delete('candidate');
    setSearchParams(params);
  }

  async function bulkMove() {
    if (selected.length === 0) return;
    for (const id of selected) {
      await moveMutation.mutateAsync({ id, stage: bulkStage });
    }
    notify(`${selected.length} candidates moved to ${bulkStage}.`);
    setSelected([]);
  }

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">People</p>
          <h1>Candidates</h1>
          <p>{candidates.data ? pluralize(candidates.data.count, 'candidate') : 'Loading candidates'}</p>
        </div>
        {can('candidate.create') ? (
          <Button variant="primary" onClick={() => setCreating(true)}>
            <Plus size={15} /> New candidate
          </Button>
        ) : null}
      </header>

      <Card className="card" style={{ marginBottom: 16 }}>
        <div className="filter-bar" style={{ marginBottom: 0 }}>
          <Input
            label="Search"
            placeholder="Name or email"
            value={filters.q}
            onChange={(event) => setFilters({ ...filters, q: event.target.value })}
          />
          <Select
            label="Stage"
            value={filters.stage}
            onChange={(event) => setFilters({ ...filters, stage: event.target.value })}
            options={[{ value: '', label: 'All stages' }, ...STAGES]}
          />
          <Select
            label="Job"
            value={filters.job}
            onChange={(event) => setFilters({ ...filters, job: event.target.value })}
            options={[
              { value: '', label: 'All jobs' },
              ...(jobs.data?.results.map((job) => ({ value: job.id, label: job.title })) ?? []),
            ]}
          />
          <Input
            label="Skill"
            placeholder="python"
            value={filters.skill}
            onChange={(event) => setFilters({ ...filters, skill: event.target.value })}
          />
          <Input
            label="Min experience"
            type="number"
            value={filters.min_exp}
            onChange={(event) => setFilters({ ...filters, min_exp: event.target.value })}
          />
          <Input
            label="Max notice (days)"
            type="number"
            value={filters.max_notice_days}
            onChange={(event) => setFilters({ ...filters, max_notice_days: event.target.value })}
          />
          <Select
            label="Sort"
            value={filters.ordering}
            onChange={(event) => setFilters({ ...filters, ordering: event.target.value })}
            options={[
              { value: '-updated_at', label: 'Recently updated' },
              { value: 'full_name', label: 'Name A–Z' },
              { value: 'notice_period_days', label: 'Shortest notice' },
              { value: '-experience_years', label: 'Most experience' },
            ]}
          />
          <Button size="sm" onClick={() => setFilters(EMPTY_FILTERS)}>
            Clear
          </Button>
        </div>
      </Card>

      {selected.length > 0 && can('candidate.move_stage') ? (
        <Card className="card" style={{ marginBottom: 14 }}>
          <div className="row">
            <span className="small strong">{selected.length} selected</span>
            <Select
              aria-label="Move selected to stage"
              value={bulkStage}
              onChange={(event) => setBulkStage(event.target.value as Stage)}
              options={[...STAGES]}
            />
            <Button size="sm" variant="primary" onClick={() => void bulkMove()}>
              Move to stage
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="card">
        {candidates.isLoading ? (
          <SkeletonTable rows={8} />
        ) : candidates.isError ? (
          <ErrorState message={(candidates.error as Error).message} onRetry={() => void candidates.refetch()} />
        ) : results.length === 0 ? (
          <EmptyState
            title="No candidates match"
            description="Clear the filters or add a candidate."
            action={
              can('candidate.create') ? (
                <Button variant="primary" onClick={() => setCreating(true)}>
                  New candidate
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  {can('candidate.move_stage') ? (
                    <th style={{ width: 34 }}>
                      <input
                        type="checkbox"
                        aria-label="Select all candidates"
                        checked={allSelected}
                        onChange={(event) =>
                          setSelected(event.target.checked ? results.map((item) => item.id) : [])
                        }
                      />
                    </th>
                  ) : null}
                  <th>Name</th>
                  <th>Role</th>
                  <th>Stage</th>
                  <th>Experience</th>
                  <th>Notice</th>
                  <th>Expected</th>
                  <th>Location</th>
                </tr>
              </thead>
              <tbody>
                {results.map((candidate: Candidate) => (
                  <tr key={candidate.id}>
                    {can('candidate.move_stage') ? (
                      <td>
                        <input
                          type="checkbox"
                          aria-label={`Select ${candidate.full_name}`}
                          checked={selected.includes(candidate.id)}
                          onChange={(event) =>
                            setSelected(
                              event.target.checked
                                ? [...selected, candidate.id]
                                : selected.filter((id) => id !== candidate.id),
                            )
                          }
                        />
                      </td>
                    ) : null}
                    <td>
                      <button
                        onClick={() => openCandidate(candidate.id)}
                        className="strong"
                        style={{ background: 'none', border: 'none', padding: 0, textAlign: 'left' }}
                      >
                        {candidate.full_name}
                      </button>
                      <p className="tiny faint">{candidate.email}</p>
                    </td>
                    <td>{candidate.job_title || '—'}</td>
                    <td>
                      <Badge value={candidate.stage} />
                    </td>
                    <td>{experienceLabel(candidate.experience_years)}</td>
                    <td>{noticeLabel(candidate.notice_period_days)}</td>
                    <td>{formatSalary(candidate.expected_salary)}</td>
                    <td>{candidate.location || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {candidates.isFetching && !candidates.isLoading ? (
          <p className="tiny faint row" style={{ marginTop: 10 }}>
            <Search size={12} /> Refreshing results…
          </p>
        ) : null}
      </Card>

      <CandidateDrawer candidateId={openCandidateId} onClose={closeCandidate} />

      <Modal open={creating} title="New candidate" onClose={() => setCreating(false)}>
        <form
          className="form-grid"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            createMutation.mutate({
              full_name: String(form.get('full_name')),
              email: String(form.get('email')),
              phone: String(form.get('phone') ?? ''),
              location: String(form.get('location') ?? ''),
              job: form.get('job') ? Number(form.get('job')) : null,
              stage: String(form.get('stage') ?? 'applied') as Stage,
              notice_period_days: form.get('notice_period_days')
                ? Number(form.get('notice_period_days'))
                : null,
              expected_salary: form.get('expected_salary')
                ? Number(form.get('expected_salary'))
                : null,
              skills: String(form.get('skills') ?? '')
                .split(',')
                .map((skill) => skill.trim().toLowerCase())
                .filter(Boolean),
              source: String(form.get('source') ?? ''),
            });
          }}
        >
          <Input label="Full name" name="full_name" required />
          <Input label="Email" name="email" type="email" required />
          <Input label="Phone" name="phone" />
          <Input label="Location" name="location" />
          <Select
            label="Job"
            name="job"
            options={[
              { value: '', label: 'No job' },
              ...(jobs.data?.results.map((job) => ({ value: job.id, label: job.title })) ?? []),
            ]}
          />
          <Select label="Stage" name="stage" options={[...STAGES]} />
          <Input label="Notice period (days)" name="notice_period_days" type="number" />
          <Input label="Expected salary (annual INR)" name="expected_salary" type="number" />
          <Input label="Skills" name="skills" placeholder="python, sql" />
          <Input label="Source" name="source" placeholder="referral" />
          <div className="full row" style={{ justifyContent: 'flex-end' }}>
            <Button type="submit" variant="primary" loading={createMutation.isPending}>
              Add candidate
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
