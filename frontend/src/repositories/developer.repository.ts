import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

/**
 * Semua aksi dashboard lewat backend yang memanggil RPC security-definer.
 * Browser tidak pernah menulis audit log, saldo, atau hadiah secara langsung.
 */
export const developerRepository = {
  getOverview(): Promise<Json> {
    return apiClient.get<Json>('/developer/overview');
  },

  getUsers(query: string): Promise<Json> {
    return apiClient.get<Json>('/developer/users', { query });
  },

  getAuditLogs(limit = 30): Promise<Json> {
    return apiClient.get<Json>('/developer/audit-logs', { limit });
  },

  grantReward(userId: string, coins: number, xp: number, reason: string): Promise<Json> {
    return apiClient.post<Json>('/developer/rewards', { userId, coins, xp, reason });
  },

  broadcastNotification(title: string, body: string, link: string): Promise<Json> {
    return apiClient.post<Json>('/developer/notifications', { title, body, link });
  },
};
