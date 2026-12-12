import { request } from './client';
import { toQuery } from './query';
import type { Candidate, Job, Paginated } from './types';

export interface JobFilters {
  status?: string;
  department?: string;
  q?: string;
  page?: number;
  page_size?: number;
}

export function listJobs(filters: JobFilters = {}) {
  return request<Paginated<Job>>(`/jobs/${toQuery(filters as Record<string, string | number>)}`);
}

export function getJob(id: number) {
  return request<Job>(`/jobs/${id}/`);
}

export function createJob(payload: Partial<Job>) {
  return request<Job>('/jobs/', { method: 'POST', body: payload });
}

export function updateJob(id: number, payload: Partial<Job>) {
  return request<Job>(`/jobs/${id}/`, { method: 'PATCH', body: payload });
}

export function deleteJob(id: number) {
  return request<void>(`/jobs/${id}/`, { method: 'DELETE' });
}

export function getJobPipeline(id: number) {
  return request<{ job: Job; stages: Record<string, Candidate[]> }>(`/jobs/${id}/pipeline/`);
}
