import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, FileText, Trash2, Upload } from 'lucide-react';
import { useRef, useState } from 'react';

import { deleteDocument, getChunk, listDocuments, uploadDocument } from '../../api/documents';
import type { DocumentRecord } from '../../api/types';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { Input } from '../../components/primitives/Input';
import { Modal } from '../../components/primitives/Modal';
import { Select } from '../../components/primitives/Select';
import { useToast } from '../../components/primitives/Toast';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { SkeletonTable } from '../../components/ui/Skeleton';
import { DOCUMENT_KINDS } from '../../lib/constants';
import { formatDate } from '../../lib/formatters';
import { useAuth } from '../auth/AuthContext';

export default function DocumentsPage() {
  const { can } = useAuth();
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const fileInput = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('policy');
  const [preview, setPreview] = useState<DocumentRecord | null>(null);
  const [ordinal, setOrdinal] = useState(1);

  const documents = useQuery({ queryKey: ['documents'], queryFn: listDocuments });
  const chunk = useQuery({
    queryKey: ['chunk', preview?.id, ordinal],
    queryFn: () => getChunk(preview!.id, ordinal),
    enabled: preview !== null,
  });

  const uploadMutation = useMutation({
    mutationFn: ({ file, docTitle, docKind }: { file: File; docTitle: string; docKind: string }) =>
      uploadDocument(file, docTitle, docKind),
    onSuccess: (document) => {
      notify(
        document.status === 'ready'
          ? `Indexed ${document.chunk_count} chunks.`
          : document.error_message || 'The document could not be indexed.',
        document.status === 'ready' ? 'info' : 'error',
      );
      setTitle('');
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const deleteMutation = useMutation({
    mutationFn: deleteDocument,
    onSuccess: () => {
      notify('Document deleted.');
      void queryClient.invalidateQueries({ queryKey: ['documents'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  function handleUpload(file: File | undefined) {
    if (!file) return;
    uploadMutation.mutate({ file, docTitle: title || file.name.replace(/\.[^.]+$/, ''), docKind: kind });
  }

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Knowledge</p>
          <h1>Documents</h1>
          <p>Policy documents the assistant can search and cite.</p>
        </div>
      </header>

      {can('document.upload') ? (
        <Card className="card" style={{ marginBottom: 16 }}>
          <h2 className="card__title">Upload a document</h2>
          <p className="small muted" style={{ marginTop: 4 }}>
            PDF, DOCX, TXT or MD up to 10 MB. Text is extracted and chunked immediately.
          </p>
          <div className="filter-bar" style={{ marginTop: 14, marginBottom: 0 }}>
            <Input
              label="Title (optional)"
              placeholder="Leave blank to use the file name"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
            <Select
              label="Kind"
              value={kind}
              onChange={(event) => setKind(event.target.value)}
              options={[...DOCUMENT_KINDS]}
            />
            <Button variant="primary" onClick={() => fileInput.current?.click()} loading={uploadMutation.isPending}>
              <Upload size={15} /> Choose file
            </Button>
            <input
              ref={fileInput}
              type="file"
              accept=".pdf,.docx,.txt,.md"
              className="sr-only"
              onChange={(event) => handleUpload(event.target.files?.[0])}
            />
          </div>
        </Card>
      ) : null}

      <Card className="card">
        {documents.isLoading ? (
          <SkeletonTable rows={4} />
        ) : documents.isError ? (
          <ErrorState message={(documents.error as Error).message} onRetry={() => void documents.refetch()} />
        ) : documents.data?.results.length ? (
          <div className="table-wrap">
            <table className="data">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Kind</th>
                  <th>Status</th>
                  <th>Pages</th>
                  <th>Chunks</th>
                  <th>Uploaded</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {documents.data.results.map((document) => (
                  <tr key={document.id}>
                    <td>
                      <span className="row" style={{ gap: 8 }}>
                        <FileText size={15} className="faint" aria-hidden />
                        <span className="strong">{document.title}</span>
                      </span>
                      {document.error_message ? (
                        <p className="tiny" style={{ color: 'var(--danger)', marginTop: 3 }}>
                          {document.error_message}
                        </p>
                      ) : null}
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{document.kind}</td>
                    <td>
                      <span className="chip">{document.status}</span>
                    </td>
                    <td>{document.page_count ?? '—'}</td>
                    <td>{document.chunk_count}</td>
                    <td className="tiny faint">{formatDate(document.created_at)}</td>
                    <td>
                      <div className="row" style={{ gap: 4 }}>
                        <Button
                          size="sm"
                          variant="ghost"
                          disabled={document.chunk_count === 0}
                          onClick={() => {
                            setPreview(document);
                            setOrdinal(1);
                          }}
                        >
                          Preview
                        </Button>
                        {can('document.delete') ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            aria-label={`Delete ${document.title}`}
                            onClick={() => deleteMutation.mutate(document.id)}
                          >
                            <Trash2 size={13} />
                          </Button>
                        ) : null}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <EmptyState
            title="No documents yet"
            description="Upload sample-data/leave_and_notice_policy.pdf to give the assistant policy answers."
          />
        )}
      </Card>

      <Modal
        open={preview !== null}
        title={preview ? `${preview.title} · chunk ${ordinal}` : 'Chunk'}
        onClose={() => setPreview(null)}
      >
        {chunk.isLoading ? (
          <p className="small faint">Loading chunk…</p>
        ) : chunk.isError ? (
          <ErrorState message={(chunk.error as Error).message} />
        ) : chunk.data ? (
          <div className="stack">
            <p className="tiny faint">
              {chunk.data.heading || 'No heading'} · page {chunk.data.page ?? '—'} ·{' '}
              {chunk.data.token_count} tokens
            </p>
            <p className="small" style={{ lineHeight: 1.7 }}>
              {chunk.data.text}
            </p>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <Button
                size="sm"
                disabled={ordinal <= 1}
                onClick={() => setOrdinal((value) => Math.max(1, value - 1))}
              >
                <ChevronLeft size={14} /> Previous
              </Button>
              <Button
                size="sm"
                disabled={!preview || ordinal >= preview.chunk_count}
                onClick={() => setOrdinal((value) => value + 1)}
              >
                Next <ChevronRight size={14} />
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </div>
  );
}
