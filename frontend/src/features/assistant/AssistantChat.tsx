import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, ChevronUp, Send, Sparkles, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { useNavigate } from 'react-router-dom';
import remarkGfm from 'remark-gfm';

import {
  approveAction,
  createConversation,
  getConversation,
  rejectAction,
  sendMessage,
} from '../../api/assistant';
import { ApiError } from '../../api/client';
import { getChunk } from '../../api/documents';
import type { Citation, Message, PendingAction } from '../../api/types';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { Modal } from '../../components/primitives/Modal';
import { useToast } from '../../components/primitives/Toast';
import { Avatar } from '../../components/ui/Avatar';
import { SUGGESTED_PROMPTS } from '../../lib/constants';
import { formatDateTime } from '../../lib/formatters';

interface AssistantChatProps {
  conversationId: number | null;
  onConversationChange: (id: number) => void;
  initialPrompt?: string;
  onCitations?: (citations: Citation[]) => void;
  compact?: boolean;
}

export function AssistantChat({
  conversationId,
  onConversationChange,
  initialPrompt,
  onCitations,
  compact = false,
}: AssistantChatProps) {
  const { notify } = useToast();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [inlineError, setInlineError] = useState('');
  const [retryPrompt, setRetryPrompt] = useState<string | null>(null);
  const [chunkView, setChunkView] = useState<{
    documentId: number;
    ordinal: number;
    label: string;
    quote?: string;
  } | null>(null);
  const [expandedTrace, setExpandedTrace] = useState<number[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const prompted = useRef(false);

  const conversation = useQuery({
    queryKey: ['conversation', conversationId],
    queryFn: () => getConversation(conversationId as number),
    enabled: conversationId !== null,
  });

  const chunk = useQuery({
    queryKey: ['chunk', chunkView?.documentId, chunkView?.ordinal],
    queryFn: () => getChunk(chunkView!.documentId, chunkView!.ordinal),
    enabled: chunkView !== null,
  });

  const messages = conversation.data?.messages ?? [];
  const lastAssistant = [...messages].reverse().find((message) => message.role === 'assistant');

  useEffect(() => {
    if (lastAssistant && onCitations) onCitations(lastAssistant.citations);
  }, [lastAssistant, onCitations]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages.length, sending]);

  useEffect(() => {
    if (initialPrompt && !prompted.current) {
      prompted.current = true;
      void submit(initialPrompt);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const approveMutation = useMutation({
    mutationFn: approveAction,
    onSuccess: () => {
      notify('Change applied.');
      void queryClient.invalidateQueries({ queryKey: ['conversation', conversationId] });
      void queryClient.invalidateQueries({ queryKey: ['candidates'] });
      void queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  const rejectMutation = useMutation({
    mutationFn: rejectAction,
    onSuccess: () => {
      notify('Proposal rejected. Nothing changed.');
      void queryClient.invalidateQueries({ queryKey: ['conversation', conversationId] });
    },
    onError: (error: Error) => notify(error.message, 'error'),
  });

  async function submit(text: string) {
    const content = text.trim();
    if (!content || sending) return;
    setInlineError('');
    setRetryPrompt(null);
    setSending(true);
    setInput('');
    try {
      let id = conversationId;
      if (id === null) {
        const created = await createConversation(content.slice(0, 80));
        id = created.id;
        onConversationChange(id);
      }
      await sendMessage(id, content);
      await queryClient.invalidateQueries({ queryKey: ['conversation', id] });
      void queryClient.invalidateQueries({ queryKey: ['conversations'] });
    } catch (error) {
      if (error instanceof ApiError && error.status === 503) {
        setRetryPrompt(content);
      } else {
        setInlineError(error instanceof Error ? error.message : 'The assistant could not answer.');
      }
      setInput(content);
    } finally {
      setSending(false);
    }
  }

  function openCitation(citation: Citation) {
    if (citation.type === 'candidate' || citation.type === 'job' || citation.type === 'pipeline') {
      navigate(`/app${citation.route}`);
      return;
    }
    if (citation.document_id && citation.chunk_ordinal) {
      setChunkView({
        documentId: citation.document_id,
        ordinal: citation.chunk_ordinal,
        label: citation.label,
        quote: citation.quote,
      });
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: 0, height: '100%' }}>
      <div className="assistant-messages" ref={scrollRef} aria-live="polite">
        {messages.length === 0 && !sending ? (
          <div style={{ margin: 'auto', textAlign: 'center', maxWidth: 420 }}>
            <span className="empty-state__icon" style={{ margin: '0 auto 12px' }}>
              <Sparkles size={22} aria-hidden />
            </span>
            <p className="strong">Ask about your pipeline or policy</p>
            <p className="small faint" style={{ marginTop: 6 }}>
              Answers cite the candidates, jobs, or document chunks they came from. If the data is not
              there, the assistant says so.
            </p>
            <div className="row" style={{ justifyContent: 'center', marginTop: 16 }}>
              {SUGGESTED_PROMPTS.map((prompt) => (
                <button key={prompt} className="chip chip--button" onClick={() => void submit(prompt)}>
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((message) =>
          message.role === 'user' ? (
            <div key={message.id} className="bubble bubble--user">
              {message.content}
            </div>
          ) : (
            <AssistantMessage
              key={message.id}
              message={message}
              onCitation={openCitation}
              onApprove={(id) => approveMutation.mutate(id)}
              onReject={(id) => rejectMutation.mutate(id)}
              approving={approveMutation.isPending}
              rejecting={rejectMutation.isPending}
              traceOpen={expandedTrace.includes(message.id)}
              onToggleTrace={() =>
                setExpandedTrace((current) =>
                  current.includes(message.id)
                    ? current.filter((id) => id !== message.id)
                    : [...current, message.id],
                )
              }
            />
          ),
        )}

        {sending ? (
          <div className="bubble bubble--assistant" role="status">
            <span className="row" style={{ gap: 7 }}>
              <span className="skeleton" style={{ width: 8, height: 8, borderRadius: '50%' }} />
              <span className="skeleton" style={{ width: 8, height: 8, borderRadius: '50%' }} />
              <span className="skeleton" style={{ width: 8, height: 8, borderRadius: '50%' }} />
              <span className="small faint">Thinking through your data…</span>
            </span>
          </div>
        ) : null}

        {retryPrompt ? (
          <div className="bubble bubble--assistant" role="alert">
            <div className="row" style={{ marginBottom: 6 }}>
              <span className="badge badge--neutral">
                <span className="badge__dot" aria-hidden />
                UNAVAILABLE
              </span>
            </div>
            <p className="small">
              The assistant could not reach the model. Your question was not saved.
            </p>
            <div style={{ marginTop: 10 }}>
              <Button
                size="sm"
                variant="primary"
                loading={sending}
                onClick={() => void submit(retryPrompt)}
              >
                Retry
              </Button>
            </div>
          </div>
        ) : null}

        {inlineError ? (
          <p className="small" role="alert" style={{ color: 'var(--danger)' }}>
            {inlineError}
          </p>
        ) : null}
      </div>

      <div className="assistant-input">
        <textarea
          className="textarea"
          aria-label="Message the assistant"
          placeholder="Ask a question or request a change…"
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
              event.preventDefault();
              void submit(input);
            }
          }}
          rows={compact ? 2 : 1}
        />
        <Button
          variant="primary"
          onClick={() => void submit(input)}
          loading={sending}
          aria-label="Send message"
        >
          <Send size={15} />
        </Button>
      </div>

      <Modal
        open={chunkView !== null}
        title={chunkView?.label ?? 'Source'}
        onClose={() => setChunkView(null)}
      >
        {chunk.isLoading ? (
          <p className="small faint">Loading the exact passage…</p>
        ) : chunk.data ? (
          <div className="stack">
            <p className="tiny faint">
              {chunk.data.heading || 'No heading'} · page {chunk.data.page ?? '—'}
            </p>
            <p className="small" style={{ lineHeight: 1.7 }}>
              {chunkView?.quote && chunk.data.text.includes(chunkView.quote) ? (
                <>
                  {chunk.data.text.slice(0, chunk.data.text.indexOf(chunkView.quote))}
                  <mark>{chunkView.quote}</mark>
                  {chunk.data.text.slice(
                    chunk.data.text.indexOf(chunkView.quote) + chunkView.quote.length,
                  )}
                </>
              ) : (
                chunk.data.text
              )}
            </p>
          </div>
        ) : (
          <p className="small faint">This chunk is no longer available.</p>
        )}
      </Modal>
    </div>
  );
}

function AssistantMessage({
  message,
  onCitation,
  onApprove,
  onReject,
  approving,
  rejecting,
  traceOpen,
  onToggleTrace,
}: {
  message: Message;
  onCitation: (citation: Citation) => void;
  onApprove: (id: number) => void;
  onReject: (id: number) => void;
  approving: boolean;
  rejecting: boolean;
  traceOpen: boolean;
  onToggleTrace: () => void;
}) {
  return (
    <div className="bubble bubble--assistant">
      <div className="row" style={{ marginBottom: 6 }}>
        <span className={`badge ${message.known ? 'badge--hired' : 'badge--neutral'}`}>
          <span className="badge__dot" aria-hidden />
          {message.known ? 'Grounded' : 'Not found'}
        </span>
      </div>
      <div>
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
      </div>

      {message.citations.length ? (
        <div className="row" style={{ marginTop: 10, gap: 6 }}>
          {message.citations.map((citation) => (
            <button
              key={citation.source_id}
              className="citation-chip"
              onClick={() => onCitation(citation)}
              title={citation.quote ?? citation.label}
            >
              {citation.type === 'candidate' ? <Avatar name={citation.label} size={18} /> : null}
              <span>{citation.label}</span>
            </button>
          ))}
        </div>
      ) : null}

      {message.pending_actions.map((action) => (
        <PendingActionCard
          key={action.id}
          action={action}
          onApprove={onApprove}
          onReject={onReject}
          approving={approving}
          rejecting={rejecting}
        />
      ))}

      {message.tool_trace.length ? (
        <div style={{ marginTop: 10 }}>
          <button className="chip chip--button" onClick={onToggleTrace}>
            {traceOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
            {traceOpen ? 'Hide how I got this' : 'Show how I got this'}
          </button>
          {traceOpen ? (
            <div className="stack" style={{ marginTop: 8, gap: 6 }}>
              {message.tool_trace.map((entry, index) => (
                <div key={`${entry.name}-${index}`} className="source-row" style={{ display: 'block' }}>
                  <p className="strong tiny">{entry.name}</p>
                  <p className="tiny faint" style={{ marginTop: 2 }}>
                    {JSON.stringify(entry.arguments)}
                  </p>
                  <p className="tiny faint" style={{ marginTop: 2 }}>
                    {Array.isArray(entry.result?.results)
                      ? `${entry.result.results.length} results`
                      : entry.result?.error
                        ? `error: ${String(entry.result.error)}`
                        : 'done'}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </div>
      ) : null}

      <p className="tiny faint" style={{ marginTop: 8 }}>
        {formatDateTime(message.created_at)}
      </p>
    </div>
  );
}

function PendingActionCard({
  action,
  onApprove,
  onReject,
  approving,
  rejecting,
}: {
  action: PendingAction;
  onApprove: (id: number) => void;
  onReject: (id: number) => void;
  approving: boolean;
  rejecting: boolean;
}) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.round((new Date(action.expires_at).getTime() - Date.now()) / 1000)),
  );

  useEffect(() => {
    if (action.status !== 'pending') return;
    const timer = window.setInterval(() => {
      setRemaining(Math.max(0, Math.round((new Date(action.expires_at).getTime() - Date.now()) / 1000)));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [action.expires_at, action.status]);

  if (action.status !== 'pending') {
    return (
      <div className="pending-card" style={{ borderColor: 'rgba(255,255,255,0.15)', background: 'rgba(255,255,255,0.04)' }}>
        <p className="small">
          {action.status === 'approved' ? <Check size={13} /> : <X size={13} />} {action.summary} —{' '}
          <span className="strong">{action.status}</span>
        </p>
      </div>
    );
  }

  return (
    <div className="pending-card">
      <p className="small strong">{action.summary}</p>
      <div className="pending-card__values">
        <span className="chip">{String(action.before ?? '—')}</span>
        <span className="faint">→</span>
        <span className="chip chip--active">{String(action.after ?? '—')}</span>
        <span className="tiny faint">
          affects {action.target_type} · expires in {Math.floor(remaining / 60)}:
          {String(remaining % 60).padStart(2, '0')}
        </span>
      </div>
      <div className="row">
        <Button size="sm" variant="primary" loading={approving} onClick={() => onApprove(action.id)}>
          Approve
        </Button>
        <Button size="sm" loading={rejecting} onClick={() => onReject(action.id)}>
          Reject
        </Button>
      </div>
    </div>
  );
}

export function AssistantSources({ citations }: { citations: Citation[] }) {
  return (
    <Card className="assistant-column">
      <h2 className="card__title">Sources</h2>
      <p className="tiny faint" style={{ marginBottom: 12 }}>
        Everything the last answer cited.
      </p>
      {citations.length === 0 ? (
        <p className="small faint">No sources yet. Ask a question grounded in your data.</p>
      ) : (
        <div className="stack" style={{ gap: 8 }}>
          {citations.map((citation) => (
            <div key={citation.source_id} className="source-row" style={{ display: 'block' }}>
              <p className="strong tiny">{citation.label}</p>
              <p className="tiny faint" style={{ marginTop: 3 }}>
                {citation.type} · {citation.source_id}
              </p>
              {citation.quote ? (
                <p className="tiny" style={{ marginTop: 5 }}>
                  “{citation.quote}”
                </p>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </Card>
  );
}
