import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

export const masteryRepository = {
  fetchSummary(): Promise<Json> {
    return apiClient.get<Json>('/me/mastery').then((data) => data ?? {});
  },

  startScheduledReview(courseId: string): Promise<Json> {
    return apiClient
      .post<Json>('/practice/review-sessions', { courseId })
      .then((data) => data ?? {});
  },
};
