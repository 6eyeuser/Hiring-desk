import { request } from './client';
import type { Chunk, DocumentRecord, Paginated } from './types';

export function listDocuments() {
  return request<Paginated<DocumentRecord>>('/documents/');
}

export function uploadDocument(file: File, title: string, kind: string) {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('title', title);
  formData.append('kind', kind);
  return request<DocumentRecord>('/documents/', { method: 'POST', formData });
}

export function deleteDocument(id: number) {
  return request<void>(`/documents/${id}/`, { method: 'DELETE' });
}

export function getChunk(documentId: number, ordinal: number) {
  return request<Chunk>(`/documents/${documentId}/chunks/${ordinal}/`);
}
