import { request, requestBlob } from './client';
import type { ImportBatch, ImportRow, Paginated } from './types';

export function listImports() {
  return request<Paginated<ImportBatch>>('/imports/');
}

export function uploadImport(file: File) {
  const formData = new FormData();
  formData.append('file', file);
  return request<ImportBatch>('/imports/', { method: 'POST', formData });
}

export function getImport(id: number) {
  return request<ImportBatch>(`/imports/${id}/`);
}

export function listImportRows(id: number, outcome?: string) {
  const query = outcome ? `?outcome=${outcome}` : '';
  return request<ImportRow[]>(`/imports/${id}/rows/${query}`);
}

export function patchImportRow(
  batchId: number,
  rowId: number,
  cleaned: Record<string, unknown>,
) {
  return request<ImportRow>(`/imports/${batchId}/rows/${rowId}/`, {
    method: 'PATCH',
    body: { cleaned },
  });
}

export function commitImport(id: number) {
  return request<{ imported: number; batch: ImportBatch }>(`/imports/${id}/commit/`, {
    method: 'POST',
  });
}

export function discardImport(id: number) {
  return request<ImportBatch>(`/imports/${id}/discard/`, { method: 'POST' });
}

export function downloadReport(id: number) {
  return requestBlob(`/imports/${id}/report.csv`);
}
