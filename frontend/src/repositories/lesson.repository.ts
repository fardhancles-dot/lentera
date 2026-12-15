import { apiClient } from '../services/api/client';
import type { Json, LessonAttemptRow } from '../types/database';

/**
 * Semua penulisan lewat endpoint backend yang menjalankan RPC security-definer.
 * Browser tidak pernah mengirim XP, Koin, atau flag selesai, dan tidak pernah
 * menerima kunci jawaban.
 */
export const lessonRepository = {
  start(nodeId: string): Promise<Json> {
    return apiClient.post<Json>(`/lessons/${encodeURIComponent(nodeId)}/attempts`);
  },

  answer(attemptId: string, questionId: string, answer: Json): Promise<Json> {
    return apiClient.post<Json>(`/lesson-attempts/${encodeURIComponent(attemptId)}/answers`, {
      questionId,
      answer,
    });
  },

  complete(attemptId: string): Promise<Json> {
    return apiClient.post<Json>(`/lesson-attempts/${encodeURIComponent(attemptId)}/complete`);
  },

  /** Backend membatasi query ini pada attempt milik pemain (RLS). */
  listAttempts(lessonId: string, limit = 5): Promise<LessonAttemptRow[]> {
    return apiClient.get<LessonAttemptRow[]>(
      `/lessons/${encodeURIComponent(lessonId)}/attempts`,
      { limit },
    );
  },
};
