import { apiClient } from '../services/api/client';
import type {
  UserCourseProgressRow,
  UserNodeProgressRow,
  UserRewardClaimRow,
} from '../types/database';

/**
 * Progres bersifat read-only bagi pemain. Backend memakai identitas dari token,
 * bukan parameter, sehingga pemain tidak dapat membaca progres akun lain.
 */
export const progressRepository = {
  listCourseProgress(_userId: string): Promise<UserCourseProgressRow[]> {
    return apiClient.get<UserCourseProgressRow[]>('/progress/courses');
  },

  listNodeProgress(_userId: string): Promise<UserNodeProgressRow[]> {
    return apiClient.get<UserNodeProgressRow[]>('/progress/nodes');
  },

  listRewardClaims(_userId: string): Promise<UserRewardClaimRow[]> {
    return apiClient.get<UserRewardClaimRow[]>('/progress/reward-claims');
  },
};
