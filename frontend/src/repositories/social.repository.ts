import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

export interface PlayerLevelThreshold {
  level: number;
  xpRequired: number;
}

/**
 * Seluruh state sosial dan liga ditulis oleh RPC security-definer di server.
 * Browser tidak pernah mengirim XP, peringkat, atau jumlah hadiah.
 */
export const socialRepository = {
  searchPlayers(query: string): Promise<Json> {
    return apiClient.get<Json>('/players/search', { q: query });
  },

  followPlayer(username: string): Promise<Json> {
    return apiClient.post<Json>(`/players/${encodeURIComponent(username)}/follow`);
  },

  unfollowPlayer(userId: string): Promise<Json> {
    return apiClient.delete<Json>(`/players/${encodeURIComponent(userId)}/follow`);
  },

  getFollowSuggestions(limit = 12): Promise<Json> {
    return apiClient.get<Json>('/players/suggestions', { limit });
  },

  getNewFollowers(limit = 30): Promise<Json> {
    return apiClient.get<Json>('/me/new-followers', { limit });
  },

  getFollowers(username: string): Promise<Json> {
    return apiClient.get<Json>(`/players/${encodeURIComponent(username)}/followers`);
  },

  getFollowing(username: string): Promise<Json> {
    return apiClient.get<Json>(`/players/${encodeURIComponent(username)}/following`);
  },

  sendFriendRequest(username: string): Promise<Json> {
    return apiClient.post<Json>('/friend-requests', { username });
  },

  respondFriendRequest(requestId: string, accept: boolean): Promise<Json> {
    return apiClient.post<Json>(
      `/friend-requests/${encodeURIComponent(requestId)}/respond`,
      { accept },
    );
  },

  removeFriend(userId: string): Promise<Json> {
    return apiClient.delete<Json>(`/friends/${encodeURIComponent(userId)}`);
  },

  getFriends(): Promise<Json> {
    return apiClient.get<Json>('/me/friends');
  },

  getFriendProfile(username: string): Promise<Json> {
    return apiClient.get<Json>(`/players/${encodeURIComponent(username)}/friend-profile`);
  },

  /**
   * Ambang level adalah data referensi publik. Profil mengembalikan level dan
   * total XP; threshold dipakai hanya untuk menggambar progress bar.
   */
  getLevelThresholds(): Promise<PlayerLevelThreshold[]> {
    return apiClient.get<PlayerLevelThreshold[]>('/reference/player-levels');
  },

  getFriendActivity(limit = 20): Promise<Json> {
    return apiClient.get<Json>('/me/friend-activity', { limit });
  },

  getLeaderboard(scope: 'global' | 'friends'): Promise<Json> {
    return apiClient.get<Json>('/leaderboard', { scope });
  },

  getMyLeague(): Promise<Json> {
    return apiClient.get<Json>('/me/league');
  },

  claimLeagueReward(weekStart: string): Promise<Json> {
    return apiClient.post<Json>(`/leagues/${encodeURIComponent(weekStart)}/claim`);
  },

  getActiveEvent(): Promise<Json> {
    return apiClient.get<Json>('/events/active');
  },

  claimEventReward(): Promise<Json> {
    return apiClient.post<Json>('/events/active/claim');
  },

  getNotifications(): Promise<Json> {
    return apiClient.get<Json>('/me/notifications');
  },

  markNotificationsRead(id?: string): Promise<Json> {
    return apiClient.post<Json>('/me/notifications/read', id ? { id } : {});
  },

  deleteNotification(id: string): Promise<Json> {
    return apiClient.delete<Json>(`/me/notifications/${encodeURIComponent(id)}`);
  },

  deleteReadNotifications(): Promise<Json> {
    return apiClient.delete<Json>('/me/notifications/read');
  },

  getNotificationIndicators(): Promise<Json> {
    return apiClient.get<Json>('/me/notification-indicators');
  },

  markAchievementsSeen(): Promise<Json> {
    return apiClient.post<Json>('/me/achievements/seen');
  },

  markInboxNotificationsRead(): Promise<Json> {
    return apiClient.post<Json>('/me/inbox/read');
  },
};
