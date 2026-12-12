import { request } from './client';
import type { PipelineResponse } from './types';

export function getPipeline(job?: number) {
  const query = job ? `?job=${job}` : '';
  return request<PipelineResponse>(`/pipeline/${query}`);
}
