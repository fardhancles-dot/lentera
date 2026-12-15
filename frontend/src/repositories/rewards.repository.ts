import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

export const rewardsRepository = {
  fetchQuests(): Promise<Json> {
    return apiClient.get<Json>('/me/quests').then((data) => data ?? {});
  },

  claimQuest(questId: string): Promise<Json> {
    return apiClient
      .post<Json>(`/quests/${encodeURIComponent(questId)}/claim`)
      .then((data) => data ?? {});
  },

  fetchAchievements(): Promise<Json> {
    return apiClient.get<Json>('/me/achievements').then((data) => data ?? {});
  },

  fetchShop(): Promise<Json> {
    return apiClient.get<Json>('/shop').then((data) => data ?? {});
  },

  purchaseItem(itemId: string): Promise<Json> {
    return apiClient
      .post<Json>(`/shop/items/${encodeURIComponent(itemId)}/purchase`)
      .then((data) => data ?? {});
  },

  fetchQuickItems(): Promise<Json> {
    return apiClient.get<Json>('/me/quick-items').then((data) => data ?? {});
  },

  setQuickItem(slot: number, itemId: string): Promise<Json> {
    return apiClient.put<Json>(`/me/quick-items/${slot}`, { itemId }).then((data) => data ?? {});
  },

  clearQuickItem(slot: number): Promise<Json> {
    return apiClient.delete<Json>(`/me/quick-items/${slot}`).then((data) => data ?? {});
  },

  useHintItem(
    itemId: string,
    contextType: 'lesson' | 'practice',
    contextId: string,
    questionId: string,
  ): Promise<Json> {
    return apiClient
      .post<Json>('/me/items/hint', { itemId, contextType, contextId, questionId })
      .then((data) => data ?? {});
  },

  activateHeartShield(
    itemId: string,
    attemptId: string,
    questionId: string,
  ): Promise<Json> {
    return apiClient
      .post<Json>('/me/items/heart-shield', { itemId, attemptId, questionId })
      .then((data) => data ?? {});
  },

  fetchHeartShieldStatus(attemptId: string): Promise<Json> {
    return apiClient
      .get<Json>(`/lesson-attempts/${encodeURIComponent(attemptId)}/heart-shield`)
      .then((data) => data ?? {});
  },

  cancelHeartShield(activationId: string): Promise<Json> {
    return apiClient
      .delete<Json>(`/heart-shields/${encodeURIComponent(activationId)}`)
      .then((data) => data ?? {});
  },

  fetchInventory(): Promise<Json> {
    return apiClient.get<Json>('/me/inventory').then((data) => data ?? {});
  },

  useItem(itemId: string): Promise<Json> {
    return apiClient
      .post<Json>(`/me/inventory/${encodeURIComponent(itemId)}/use`)
      .then((data) => data ?? {});
  },

  claimRewardNode(nodeId: string): Promise<Json> {
    return apiClient
      .post<Json>(`/learning-nodes/${encodeURIComponent(nodeId)}/reward/claim`)
      .then((data) => data ?? {});
  },
};
