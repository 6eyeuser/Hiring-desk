import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LayoutGrid, List, MapPin, Plus, Search } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';

import { createJob, listJobs } from '../../api/jobs';
import type { Job } from '../../api/types';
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
import { JOB_STATUSES } from '../../lib/constants';
import { pluralize } from '../../lib/formatters';
import { useAuth } from '../auth/AuthContext';
import { JobForm, type JobFormValues } from './JobForm';

export default function JobsPage() {
  const { can } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [view, setView] = useState<'grid' | 'table'>('grid');
  const [creating, setCreating] = useState(false);

  const jobs = useQuery({
    queryKey: ['jobs', { search, status }],
    queryFn: () => listJobs({ q: search, status, page_size: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: (values: JobFormValues) =>
      createJob({
        ...values,
        status: values.status as Job['status'],
        employment_type: values.employment_type as Job['employment_type'],
        required_skills: values.required_skills
          .split(',')
          .map((skill) => skill.trim().toLowerCase())
          .filter(Boolean),
      }),
    onSuccess: () => {
      notify('Job created.');
      setCreating(false);
      void queryClient.invalidateQueries({ queryKey: ['jobs'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const results = jobs.data?.results ?? [];

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Roles</p>
          <h1>Jobs</h1>
          <p>{jobs.data ? pluralize(jobs.data.count, 'role') : 'Loading roles'}</p>
        </div>
        <div className="row">
          <Button
            size="sm"
            onClick={() => setView(view === 'grid' ? 'table' : 'grid')}
            aria-label={`Switch to ${view === 'grid' ? 'table' : 'grid'} view`}
          >
            {view === 'grid' ? <List size={15} /> : <LayoutGrid size={15} />}
            {view === 'grid' ? 'Table' : 'Cards'}
          </Button>
          {can('job.create') ? (
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus size={15} /> New job
            </Button>
          ) : null}
        </div>
      </header>

      <div className="filter-bar">
        <Input
          label="Search"
          placeholder="Title or description"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <Select
          label="Status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          options={[{ value: '', label: 'All statuses' }, ...JOB_STATUSES]}
        />
        <span className="tiny faint" style={{ paddingBottom: 10 }}>
          <Search size={13} /> {jobs.isFetching ? 'Refreshing…' : 'Live results'}
        </span>
      </div>

      {jobs.isLoading ? (
        <Card className="card">
          <SkeletonTable />
        </Card>
      ) : jobs.isError ? (
        <Card className="card">
          <ErrorState message={(jobs.error as Error).message} onRetry={() => void jobs.refetch()} />
        </Card>
      ) : results.length === 0 ? (
        <Card className="card">
          <EmptyState
            title="No jobs match"
            description="Try another status or create the role you are hiring for."
            action={
              can('job.create') ? (
                <Button variant="primary" onClick={() => setCreating(true)}>
                  New job
                </Button>
              ) : undefined
            }
          />
        </Card>
      ) : view === 'grid' ? (
        <div className="grid grid--3">
          {results.map((job) => (
            <Link key={job.id} to={`/app/jobs/${job.id}`}>
              <Card className="card" style={{ height: '100%' }}>
                <div className="row row--between">
                  <Badge value={job.status} />
                  <span className="tiny faint">{job.candidate_count} candidates</span>
                </div>
                <h2 style={{ fontSize: 18, marginTop: 12 }}>{job.title}</h2>
                <p className="small muted" style={{ marginTop: 5 }}>
                  {job.department}
                </p>
                <p className="small faint row" style={{ marginTop: 10, gap: 5 }}>
                  <MapPin size={13} /> {job.location}
                </p>
                <div className="row" style={{ marginTop: 14 }}>
                  {job.required_skills.slice(0, 4).map((skill) => (
                    <span key={skill} className="chip">
                      {skill}
                    </span>
                  ))}
                </div>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card className="card">
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Department</th>
                  <th>Location</th>
                  <th>Status</th>
                  <th>Owner</th>
                  <th>Candidates</th>
                </tr>
              </thead>
              <tbody>
                {results.map((job) => (
                  <tr key={job.id}>
                    <td>
                      <Link to={`/app/jobs/${job.id}`} className="strong">
                        {job.title}
                      </Link>
                    </td>
                    <td>{job.department}</td>
                    <td>{job.location}</td>
                    <td>
                      <Badge value={job.status} />
                    </td>
                    <td>{job.owner_name || '—'}</td>
                    <td>{job.candidate_count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Modal open={creating} title="New job" onClose={() => setCreating(false)}>
        <JobForm submitting={createMutation.isPending} onSubmit={(values) => createMutation.mutate(values)} />
      </Modal>
    </div>
  );
}
