import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sendMessage } from '../../api/assistant';
import { ApiError } from '../../api/client';
import type { Conversation } from '../../api/types';
import { ToastProvider } from '../../components/primitives/Toast';
import { AssistantChat } from './AssistantChat';

const mocks = vi.hoisted(() => ({ approveAction: vi.fn(), rejectAction: vi.fn() }));

const conversation: Conversation = {
  id: 7,
  title: 'Who can join soon?',
  created_at: '2026-01-01T00:00:00Z',
  messages: [
    {
      id: 1,
      role: 'user',
      content: 'Who can join within 30 days?',
      citations: [],
      tool_trace: [],
      pending_actions: [],
      known: true,
      missing_info: '',
      created_at: '2026-01-01T00:00:00Z',
    },
    {
      id: 2,
      role: 'assistant',
      content: 'One candidate can join soon.',
      citations: [
        {
          source_id: 'candidate:1',
          type: 'candidate',
          label: 'Ananya Iyer',
          route: '/candidates?candidate=1',
        },
      ],
      tool_trace: [{ name: 'search_candidates', arguments: {}, result: { results: [] } }],
      pending_actions: [
        {
          id: 18,
          kind: 'move_candidate_stage',
          target_type: 'candidate',
          target_id: 1,
          target_label: 'Ananya Iyer',
          payload: { from_stage: 'screening', to_stage: 'offer' },
          summary: 'Move Ananya Iyer from screening to offer',
          status: 'pending',
          expires_at: new Date(Date.now() + 600000).toISOString(),
          decided_at: null,
          result: null,
          before: 'screening',
          after: 'offer',
        },
      ],
      known: true,
      missing_info: '',
      created_at: '2026-01-01T00:00:00Z',
    },
  ],
};

vi.mock('../../api/assistant', () => ({
  getConversation: vi.fn(async () => conversation),
  createConversation: vi.fn(),
  sendMessage: vi.fn(),
  approveAction: mocks.approveAction,
  rejectAction: mocks.rejectAction,
}));

vi.mock('../../api/documents', () => ({
  getChunk: vi.fn(),
}));

function renderChat() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter>
          <AssistantChat conversationId={7} onConversationChange={vi.fn()} />
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe('AssistantChat', () => {
  beforeEach(() => {
    mocks.approveAction.mockReset();
    mocks.rejectAction.mockReset();
    mocks.approveAction.mockResolvedValue({});
    mocks.rejectAction.mockResolvedValue({});
  });

  it('renders citation chips and a pending action card', async () => {
    renderChat();
    expect(await screen.findByText('Ananya Iyer')).toBeInTheDocument();
    expect(screen.getByText('Move Ananya Iyer from screening to offer')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reject' })).toBeInTheDocument();
    expect(screen.getByText('Grounded')).toBeInTheDocument();
  });

  it('approves a proposal through the API', async () => {
    renderChat();
    await userEvent.click(await screen.findByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(mocks.approveAction).toHaveBeenCalledWith(18, expect.anything()));
  });

  it('rejects a proposal through the API', async () => {
    renderChat();
    await userEvent.click(await screen.findByRole('button', { name: 'Reject' }));
    await waitFor(() => expect(mocks.rejectAction).toHaveBeenCalledWith(18, expect.anything()));
  });

  it('reveals the tool trace on request', async () => {
    renderChat();
    await userEvent.click(await screen.findByRole('button', { name: /Show how I got this/ }));
    expect(screen.getByText('search_candidates')).toBeInTheDocument();
  });

  it('shows unavailable with retry instead of a not-found answer', async () => {
    vi.mocked(sendMessage).mockRejectedValueOnce(
      new ApiError('The assistant could not reach the model. Try again.', 503, 'llm_unavailable'),
    );
    renderChat();
    await userEvent.type(
      await screen.findByLabelText('Message the assistant'),
      'Who can join soon?{enter}',
    );
    expect(await screen.findByText('UNAVAILABLE')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('Not found')).not.toBeInTheDocument();
  });
});
