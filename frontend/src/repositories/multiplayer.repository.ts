import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

/** Semua endpoint multiplayer lewat backend; browser tidak mengakses database. */
export const multiplayerRepository = {
  subjects(): Promise<Json> {
    return apiClient.get<Json>('/multiplayer/subjects');
  },
  state(): Promise<Json> {
    return apiClient.get<Json>('/multiplayer/state');
  },
  sendInvite(toUserId: string, subjectId: string, mode: string, visibility: string): Promise<Json> {
    return apiClient.post<Json>('/multiplayer/invites', { toUserId, subjectId, mode, visibility });
  },
  respondInvite(inviteId: string, action: string): Promise<Json> {
    return apiClient.post<Json>(`/multiplayer/invites/${encodeURIComponent(inviteId)}/respond`, {
      action,
    });
  },
  openRoom(subjectId: string, mode: string, visibility: string): Promise<Json> {
    return apiClient.post<Json>('/multiplayer/rooms/open', { subjectId, mode, visibility });
  },
  quickJoin(): Promise<Json> {
    return apiClient.post<Json>('/multiplayer/quick-join');
  },
  queueTick(subjectId: string, mode: string): Promise<Json> {
    return apiClient.post<Json>('/multiplayer/queue/tick', { subjectId, mode });
  },
  queueLeave(): Promise<Json> {
    return apiClient.post<Json>('/multiplayer/queue/leave');
  },
  startMatch(matchId: string): Promise<Json> {
    return apiClient.post<Json>(`/multiplayer/matches/${encodeURIComponent(matchId)}/start`);
  },
  lobby(matchId: string): Promise<Json> {
    return apiClient.get<Json>(`/multiplayer/matches/${encodeURIComponent(matchId)}`);
  },
  questions(matchId: string): Promise<Json> {
    return apiClient.get<Json>(`/multiplayer/matches/${encodeURIComponent(matchId)}/questions`);
  },
  answer(matchId: string, position: number, answer: Json): Promise<Json> {
    return apiClient.post<Json>(`/multiplayer/matches/${encodeURIComponent(matchId)}/answers`, {
      position,
      answer,
    });
  },
  leave(matchId: string): Promise<Json> {
    return apiClient.post<Json>(`/multiplayer/matches/${encodeURIComponent(matchId)}/leave`);
  },
};
