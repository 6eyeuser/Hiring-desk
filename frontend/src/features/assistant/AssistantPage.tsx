import { useQuery } from '@tanstack/react-query';
import { MessageSquarePlus } from 'lucide-react';
import { useCallback, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { listConversations } from '../../api/assistant';
import type { Citation } from '../../api/types';
import { Button } from '../../components/primitives/Button';
import { Card } from '../../components/primitives/Card';
import { Skeleton } from '../../components/ui/Skeleton';
import { relativeTime } from '../../lib/formatters';
import { AssistantChat, AssistantSources } from './AssistantChat';

export default function AssistantPage() {
  const [searchParams] = useSearchParams();
  const initialPrompt = searchParams.get('q') ?? undefined;
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [citations, setCitations] = useState<Citation[]>([]);

  const conversations = useQuery({ queryKey: ['conversations'], queryFn: listConversations });

  const handleCitations = useCallback((next: Citation[]) => setCitations(next), []);

  return (
    <div className="page-enter">
      <header className="page-header">
        <div>
          <p className="eyebrow">Assistant</p>
          <h1>Ask your pipeline</h1>
          <p>Grounded answers with sources. Changes only happen after you approve them.</p>
        </div>
        <Button onClick={() => setConversationId(null)}>
          <MessageSquarePlus size={15} /> New conversation
        </Button>
      </header>

      <div className="assistant-shell">
        <Card className="assistant-column">
          <h2 className="card__title">Conversations</h2>
          {conversations.isLoading ? (
            <div className="stack" style={{ marginTop: 12 }}>
              <Skeleton height={28} />
              <Skeleton height={28} />
            </div>
          ) : conversations.data?.results.length ? (
            <div className="stack" style={{ marginTop: 10, gap: 4 }}>
              {conversations.data.results.map((conversation) => (
                <button
                  key={conversation.id}
                  onClick={() => setConversationId(conversation.id)}
                  className={`sidebar-link ${conversationId === conversation.id ? 'sidebar-link--active' : ''}`}
                  style={{ textAlign: 'left', width: '100%', border: 'none', background: 'none' }}
                >
                  <span style={{ minWidth: 0 }}>
                    <span className="small" style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {conversation.title}
                    </span>
                    <span className="tiny faint">{relativeTime(conversation.created_at)}</span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <p className="small faint" style={{ marginTop: 10 }}>
              No conversations yet. Ask the first question.
            </p>
          )}
        </Card>

        <Card style={{ display: 'flex', flexDirection: 'column', minHeight: 0, padding: 0 }}>
          <AssistantChat
            conversationId={conversationId}
            onConversationChange={setConversationId}
            initialPrompt={initialPrompt}
            onCitations={handleCitations}
          />
        </Card>

        <AssistantSources citations={citations} />
      </div>
    </div>
  );
}
