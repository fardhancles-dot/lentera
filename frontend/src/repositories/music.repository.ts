import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

export const musicRepository = {
  getActiveMusic(): Promise<Json> {
    return apiClient.get<Json>('/music/active');
  },
};
