import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileUp, Pencil, UploadCloud } from 'lucide-react';
import { useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';

import {
  commitImport,
  discardImport,
  downloadReport,
  getImport,
  listImportRows,
  patchImportRow,
  uploadImport,
} from '../../api/imports';
import type { ImportRow } from '../../api/types';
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
import { formatDateTime } from '../../lib/formatters';
import { changed, display } from '../../lib/importDiff';

const OUTCOMES = [
  { value: '', label: 'All rows' },
  { value: 'clean', label: 'Clean' },
  { value: 'fixed', label: 'Fixed' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'duplicate', label: 'Duplicate' },
];

const FIELD_LABELS: Record<string, string> = {
  full_name: 'Name',
  email: 'Email',
  phone: 'Phone',
  location: 'Location',
  stage: 'Stage',
  notice_period_days: 'Notice',
  expected_salary: 'Salary',
  experience_years: 'Experience',
  skills: 'Skills',
  job_id: 'Job',
};

export default function ImportWizardPage() {
  const { id } = useParams();
  const batchId = id ? Number(id) : null;
  const navigate = useNavigate();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [outcome, setOutcome] = useState('');
  const [editing, setEditing] = useState<ImportRow | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [report, setReport] = useState<{ imported: number } | null>(null);

  const batch = useQuery({
    queryKey: ['import', batchId],
    queryFn: () => getImport(batchId as number),
    enabled: batchId !== null,
  });
  const rows = useQuery({
    queryKey: ['import-rows', batchId, outcome],
    queryFn: () => listImportRows(batchId as number, outcome),
    enabled: batchId !== null,
  });

  const uploadMutation = useMutation({
    mutationFn: uploadImport,
    onSuccess: (created) => {
      notify('File parsed. Review the changes before committing.');
      void queryClient.invalidateQueries({ queryKey: ['imports'] });
      navigate(`/app/imports/${created.id}`);
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const patchMutation = useMutation({
    mutationFn: ({ rowId, cleaned }: { rowId: number; cleaned: Record<string, unknown> }) =>
      patchImportRow(batchId as number, rowId, cleaned),
    onSuccess: () => {
      notify('Row updated.');
      setEditing(null);
      void queryClient.invalidateQueries({ queryKey: ['import-rows', batchId] });
      void queryClient.invalidateQueries({ queryKey: ['import', batchId] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const commitMutation = useMutation({
    mutationFn: () => commitImport(batchId as number),
    onSuccess: (result) => {
      setConfirming(false);
      setReport({ imported: result.imported });
      notify(`${result.imported} candidates imported.`);
      void queryClient.invalidateQueries({ queryKey: ['import', batchId] });
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const discardMutation = useMutation({
    mutationFn: () => discardImport(batchId as number),
    onSuccess: () => {
      notify('Batch discarded.');
      void queryClient.invalidateQueries({ queryKey: ['import', batchId] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.csv')) {
      notify('Choose a CSV file.', 'error');
      return;
    }
    uploadMutation.mutate(file);
  }

  async function download() {
    if (!batchId) return;
    const blob = await downloadReport(batchId);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `import-${batchId}-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  if (!batchId) {
    return (
      <div className="page-enter">
        <header className="page-header">
          <div>
            <p className="eyebrow">Step 1 of 3</p>
            <h1>Upload a CSV</h1>
            <p>Headers can be messy. Every change is shown before anything is written.</p>
          </div>
        </header>
        <Card className="card">
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setDragging(true);
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault();
              setDragging(false);
              handleFile(event.dataTransfer.files[0]);
            }}
            style={{
              border: `2px dashed ${dragging ? 'var(--accent)' : 'rgba(255,255,255,0.22)'}`,
              borderRadius: 'var(--radius-md)',
              padding: '56px 24px',
              textAlign: 'center',
              background: dragging ? 'rgba(124,140,255,0.1)' : 'transparent',
            }}
          >
            <UploadCloud size={34} className="faint" aria-hidden />
            <p className="strong" style={{ marginTop: 12 }}>
              Drop your CSV here
            </p>
            <p className="small faint" style={{ marginTop: 4 }}>
              Up to 5 MB. The sample file is in sample-data/messy_candidates.csv.
            </p>
            <div style={{ marginTop: 18 }}>
              <Button variant="primary" onClick={() => fileInput.current?.click()} loading={uploadMutation.isPending}>
                <FileUp size={15} /> Choose file
              </Button>
            </div>
            <input
              ref={fileInput}
              type="file"
              accept=".csv,text/csv"
              className="sr-only"
              onChange={(event) => handleFile(event.target.files?.[0])}
            />
          </div>
        </Card>
      </div>
    );
  }

  if (batch.isLoading) {
    return (
      <Card className="card">
        <SkeletonTable rows={6} />
      </Card>
    );
  }
  if (batch.isError || !batch.data) {
    return <ErrorState message={(batch.error as Error)?.message ?? 'Import not found.'} onRetry={() => void batch.refetch()} />;
  }

  const data = batch.data;
  const committed = data.status === 'committed' || report !== null;

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">{committed ? 'Committed' : 'Step 2 of 3'}</p>
          <h1>{data.filename}</h1>
          <p>
            {data.total_rows} rows · uploaded {formatDateTime(data.created_at)} ·{' '}
            <span style={{ textTransform: 'capitalize' }}>{data.status}</span>
          </p>
        </div>
        <div className="row">
          <Button size="sm" onClick={() => void download()}>
            <Download size={14} /> Cleaning report
          </Button>
          {!committed && data.status === 'previewed' ? (
            <>
              <Button
                size="sm"
                variant="danger"
                onClick={() => discardMutation.mutate()}
                loading={discardMutation.isPending}
              >
                Discard
              </Button>
              <Button size="sm" variant="primary" onClick={() => setConfirming(true)}>
                Commit import
              </Button>
            </>
          ) : null}
        </div>
      </header>

      <div className="import-grid" style={{ marginBottom: 16 }}>
        {[
          ['Total', data.total_rows],
          ['Clean', data.clean_rows],
          ['Fixed', data.fixed_rows],
          ['Rejected', data.rejected_rows],
          ['Duplicates', data.duplicate_rows],
        ].map(([label, value]) => (
          <Card key={label} className="card" style={{ padding: 16 }}>
            <p className="stat-value" style={{ fontSize: 24 }}>
              {value}
            </p>
            <p className="stat-label">{label}</p>
          </Card>
        ))}
      </div>

      {report ? (
        <Card className="card" style={{ marginBottom: 16 }}>
          <h2 className="card__title">Import complete</h2>
          <p className="small muted" style={{ marginTop: 4 }}>
            {report.imported} candidates were written in one transaction. Stage history and audit entries
            were recorded with via=import.
          </p>
          <div className="row" style={{ marginTop: 14 }}>
            <Button onClick={() => navigate('/app/candidates')}>Open candidates</Button>
            <Button variant="ghost" onClick={() => void download()}>
              <Download size={14} /> Download report
            </Button>
          </div>
        </Card>
      ) : null}

      <Card className="card">
        <div className="row row--between" style={{ marginBottom: 12 }}>
          <h2 className="card__title">Raw versus cleaned</h2>
          <Select
            aria-label="Filter rows by outcome"
            value={outcome}
            onChange={(event) => setOutcome(event.target.value)}
            options={OUTCOMES}
          />
        </div>

        {rows.isLoading ? (
          <SkeletonTable rows={8} />
        ) : rows.isError ? (
          <ErrorState message={(rows.error as Error).message} onRetry={() => void rows.refetch()} />
        ) : rows.data?.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Row</th>
                  <th>Outcome</th>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Phone</th>
                  <th>Stage</th>
                  <th>Notice</th>
                  <th>Salary</th>
                  <th>Issues</th>
                  {!committed ? <th /> : null}
                </tr>
              </thead>
              <tbody>
                {rows.data.map((row) => {
                  const cleaned = (row.cleaned ?? {}) as Record<string, unknown>;
                  const raw = row.raw_canonical ?? {};
                  return (
                    <tr key={row.id}>
                      <td className="faint">{row.row_number}</td>
                      <td>
                        <span className={`chip ${row.outcome === 'rejected' ? 'chip--active' : ''}`}>
                          {row.outcome}
                        </span>
                      </td>
                      {(['full_name', 'email', 'phone', 'stage', 'notice_period_days', 'expected_salary'] as const).map(
                        (field) => (
                          <td key={field}>
                            {changed(raw[field], cleaned[field]) ? (
                              <span className="diff-cell diff-cell--changed" title={`was: ${display(raw[field])}`}>
                                {display(cleaned[field])}
                              </span>
                            ) : (
                              <span className="diff-cell">{display(cleaned[field])}</span>
                            )}
                          </td>
                        ),
                      )}
                      <td className="tiny faint">
                        {row.issues.length
                          ? row.issues.map((issue) => FIELD_LABELS[issue.field] ?? issue.field).join(', ')
                          : '—'}
                      </td>
                      {!committed ? (
                        <td>
                          <Button size="sm" variant="ghost" onClick={() => setEditing(row)} aria-label={`Edit row ${row.row_number}`}>
                            <Pencil size={13} />
                          </Button>
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState title="No rows for this filter" />
        )}
      </Card>

      <Modal open={confirming} title="Commit this import?" onClose={() => setConfirming(false)}>
        <p className="small muted">
          This will create {data.clean_rows + data.fixed_rows} candidates in one transaction. Rejected and
          duplicate rows are skipped.
        </p>
        <div className="row" style={{ justifyContent: 'flex-end', marginTop: 20 }}>
          <Button onClick={() => setConfirming(false)}>Cancel</Button>
          <Button variant="primary" loading={commitMutation.isPending} onClick={() => commitMutation.mutate()}>
            Yes, import {data.clean_rows + data.fixed_rows} rows
          </Button>
        </div>
      </Modal>

      <Modal open={editing !== null} title={`Edit row ${editing?.row_number ?? ''}`} onClose={() => setEditing(null)}>
        {editing ? (
          <form
            className="form-grid"
            onSubmit={(event) => {
              event.preventDefault();
              const form = new FormData(event.currentTarget);
              patchMutation.mutate({
                rowId: editing.id,
                cleaned: {
                  ...(editing.cleaned ?? {}),
                  full_name: String(form.get('full_name')),
                  email: String(form.get('email')),
                  phone: String(form.get('phone')),
                  location: String(form.get('location')),
                  stage: String(form.get('stage')),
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
                },
              });
            }}
          >
            <Input label="Full name" name="full_name" defaultValue={String(editing.cleaned?.full_name ?? '')} />
            <Input label="Email" name="email" defaultValue={String(editing.cleaned?.email ?? '')} />
            <Input label="Phone" name="phone" defaultValue={String(editing.cleaned?.phone ?? '')} />
            <Input label="Location" name="location" defaultValue={String(editing.cleaned?.location ?? '')} />
            <Select
              label="Stage"
              name="stage"
              defaultValue={String(editing.cleaned?.stage ?? 'applied')}
              options={[...STAGES]}
            />
            <Input
              label="Notice period (days)"
              name="notice_period_days"
              type="number"
              defaultValue={String(editing.cleaned?.notice_period_days ?? '')}
            />
            <Input
              label="Expected salary"
              name="expected_salary"
              type="number"
              defaultValue={String(editing.cleaned?.expected_salary ?? '')}
            />
            <Input
              label="Skills"
              name="skills"
              defaultValue={Array.isArray(editing.cleaned?.skills) ? (editing.cleaned?.skills as string[]).join(', ') : ''}
            />
            <div className="full row" style={{ justifyContent: 'flex-end' }}>
              <Button type="submit" variant="primary" loading={patchMutation.isPending}>
                Save row
              </Button>
            </div>
          </form>
        ) : null}
      </Modal>
    </div>
  );
}
