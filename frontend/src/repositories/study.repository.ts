import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

export const studyRepository = {
  fetchDailyGoal(): Promise<Json> {
    return apiClient.get<Json>('/me/daily-goal').then((data) => data ?? {});
  },

  ping(attemptId: string): Promise<Json> {
    return apiClient
      .post<Json>('/study-sessions/ping', { attemptId })
      .then((data) => data ?? {});
  },
};
