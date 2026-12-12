import { request } from './client';
import { toQuery } from './query';
import type { Candidate, Paginated, Stage, StageEvent } from './types';

export interface CandidateFilters {
  stage?: string;
  job?: number | string;
  skill?: string;
  min_exp?: number | string;
  max_notice_days?: number | string;
  q?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export function listCandidates(filters: CandidateFilters = {}) {
  return request<Paginated<Candidate>>(
    `/candidates/${toQuery(filters as Record<string, string | number>)}`,
  );
}

export function getCandidate(id: number) {
  return request<Candidate>(`/candidates/${id}/`);
}

export function createCandidate(payload: Partial<Candidate>) {
  return request<Candidate>('/candidates/', { method: 'POST', body: payload });
}

export function updateCandidate(id: number, payload: Partial<Candidate>) {
  return request<Candidate>(`/candidates/${id}/`, { method: 'PATCH', body: payload });
}

export function deleteCandidate(id: number) {
  return request<void>(`/candidates/${id}/`, { method: 'DELETE' });
}

export function moveCandidate(id: number, toStage: Stage) {
  return request<Candidate>(`/candidates/${id}/move/`, {
    method: 'POST',
    body: { to_stage: toStage },
  });
}

export function getCandidateHistory(id: number) {
  return request<StageEvent[]>(`/candidates/${id}/history/`);
}
