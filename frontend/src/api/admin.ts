import { request } from './client';
import { toQuery } from './query';
import type { AuditEntry, Paginated, User } from './types';

export interface AuditFilters {
  entity_type?: string;
  actor?: number | string;
  action?: string;
  page?: number;
}

export function listAudit(filters: AuditFilters = {}) {
  return request<Paginated<AuditEntry>>(
    `/audit/${toQuery(filters as Record<string, string | number>)}`,
  );
}

export function listUsers() {
  return request<Paginated<User>>('/users/');
}

export function createUser(payload: {
  email: string;
  full_name: string;
  role: string;
  password: string;
}) {
  return request<User>('/users/', { method: 'POST', body: payload });
}

export function updateUser(id: number, payload: Partial<User> & { password?: string }) {
  return request<User>(`/users/${id}/`, { method: 'PATCH', body: payload });
}
