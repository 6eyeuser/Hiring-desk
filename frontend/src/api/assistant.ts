import { request } from './client';
import type { Conversation, NewMessageResponse, Paginated, PendingAction } from './types';

export function listConversations() {
  return request<Paginated<Conversation>>('/assistant/conversations/');
}

export function getConversation(id: number) {
  return request<Conversation>(`/assistant/conversations/${id}/`);
}

export function createConversation(title = 'New conversation') {
  return request<Conversation>('/assistant/conversations/', { method: 'POST', body: { title } });
}

export function sendMessage(conversationId: number, content: string) {
  return request<NewMessageResponse>(`/assistant/conversations/${conversationId}/messages/`, {
    method: 'POST',
    body: { content },
  });
}

export function approveAction(id: number) {
  return request<PendingAction>(`/assistant/actions/${id}/approve/`, { method: 'POST' });
}

export function rejectAction(id: number) {
  return request<PendingAction>(`/assistant/actions/${id}/reject/`, { method: 'POST' });
}
