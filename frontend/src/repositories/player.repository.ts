import { apiClient } from '../services/api/client';
import type { Json } from '../types/database';

export const playerRepository = {
  fetchState(): Promise<Json> {
    return apiClient.get<Json>('/me/player-state').then((data) => data ?? {});
  },

  fetchWallet(): Promise<Json> {
    return apiClient.get<Json>('/me/wallet').then((data) => data ?? {});
  },

  refillHearts(): Promise<Json> {
    return apiClient.post<Json>('/me/hearts/refill').then((data) => data ?? {});
  },

  exchangeDiamonds(diamonds: number): Promise<Json> {
    return apiClient
      .post<Json>('/me/diamonds/exchange', { diamonds })
      .then((data) => data ?? {});
  },
};
