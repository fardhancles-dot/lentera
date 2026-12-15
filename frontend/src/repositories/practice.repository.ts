import type { PracticeMode } from '../services/practice.service';
import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

/**
 * Sesi latihan dibuat, dinilai, dan diberi reward oleh backend. Client hanya
 * mengirim jawaban dan durasi; skor tidak pernah dikirim dari browser.
 */
export const practiceRepository = {
  start(mode: PracticeMode, courseId: string, unitId?: string | null): Promise<Json> {
    if (mode === 'scheduled_review') {
      return apiClient.post<Json>('/practice/review-sessions', { courseId });
    }
    return apiClient.post<Json>('/practice/sessions', {
      mode,
      courseId,
      unitId: unitId ?? null,
    });
  },

  answer(
    sessionId: string,
    questionId: string,
    answer: Json,
    elapsedMs: number,
  ): Promise<Json> {
    return apiClient.post<Json>(`/practice/sessions/${encodeURIComponent(sessionId)}/answers`, {
      questionId,
      answer,
      elapsedMs: Math.max(0, Math.round(elapsedMs)),
    });
  },

  complete(sessionId: string): Promise<Json> {
    return apiClient.post<Json>(`/practice/sessions/${encodeURIComponent(sessionId)}/complete`);
  },
};
