import {
  AnalyticsSummary,
  HealthStatus,
  ModelInfoResponse,
  RagChatResponse,
  SleepAssessmentInput,
  StoredAssessmentRecord,
  StoredDocumentRecord,
} from '../types/sleep.ts';

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const details = Array.isArray(data?.details) ? ` (${data.details.join(' ')})` : '';
    throw new Error((data?.error || `Request failed with status ${res.status}`) + details);
  }
  return data as T;
}

export const api = {
  getHealth: () => requestJson<HealthStatus>('/api/health'),

  getModelInfo: () => requestJson<ModelInfoResponse>('/api/model-info'),

  submitAssessment: (payload: SleepAssessmentInput) =>
    requestJson<StoredAssessmentRecord>('/api/predict', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  getHistory: () => requestJson<{ records: StoredAssessmentRecord[] }>('/api/history'),

  deleteHistoryRecord: (id: string) =>
    requestJson<{ deleted: boolean; id: string }>(`/api/history/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  getAnalytics: () => requestJson<AnalyticsSummary>('/api/analytics'),

  ragChat: (payload: {
    question: string;
    history: Array<{ role: 'user' | 'assistant'; content: string }>;
    assessmentId?: string | null;
  }) =>
    requestJson<RagChatResponse>('/api/rag/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    }),

  listSources: () => requestJson<{ documents: StoredDocumentRecord[] }>('/api/rag/sources'),

  getDocumentChunks: (documentId: string) =>
    requestJson<{
      documentId: string;
      chunks: Array<{
        chunkId: string;
        chunkIndex: number;
        pageNumber: string | null;
        content: string;
        embeddingDim: number;
      }>;
    }>(`/api/rag/sources/${encodeURIComponent(documentId)}/chunks`),

  ingestDocument: (formData: FormData) =>
    requestJson<{ status: 'ingested' | 'updated' | 'duplicate_skipped'; document: StoredDocumentRecord }>(
      '/api/rag/ingest',
      {
        method: 'POST',
        body: formData,
      }
    ),

  deleteSource: (documentId: string) =>
    requestJson<{ deleted: boolean; documentId: string }>(
      `/api/rag/sources/${encodeURIComponent(documentId)}`,
      { method: 'DELETE' }
    ),

  seedKnowledgeBase: () =>
    requestJson<{ seededCount: number; skippedCount: number; error?: string }>('/api/rag/seed', {
      method: 'POST',
    }),
};
