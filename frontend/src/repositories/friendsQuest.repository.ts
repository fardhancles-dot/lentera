import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

/**
 * Friends Quest dibuat, diikuti, dan diklaim di server. Browser tidak pernah
 * mengirim XP kontribusi atau jumlah hadiah.
 */
export const friendsQuestRepository = {
  list(): Promise<Json> {
    return apiClient.get<Json>('/friend-quests');
  },

  create(
    title: string,
    targetXp: number,
    rewardXp: number,
    rewardCoins: number,
  ): Promise<Json> {
    return apiClient.post<Json>('/friend-quests', { title, targetXp, rewardXp, rewardCoins });
  },

  join(code: string): Promise<Json> {
    return apiClient.post<Json>('/friend-quests/join', { code });
  },

  claim(questId: string): Promise<Json> {
    return apiClient.post<Json>(`/friend-quests/${encodeURIComponent(questId)}/claim`);
  },
};
