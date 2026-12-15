import { apiClient } from '../services/api/client';
import type { AppRole, ProfileRow, UserSettingsRow } from '../types/database';

export interface ProfileUpdate {
  username?: string;
  display_name?: string;
  avatar_key?: string;
  avatar_url?: string | null;
  bio?: string;
}

export interface SettingsUpdate {
  locale?: 'id' | 'en';
  timezone?: string;
  daily_goal_minutes?: number;
  music_volume?: number;
  sfx_volume?: number;
  voice_volume?: number;
  reduced_motion?: boolean;
  email_opt_in?: boolean;
  profile_visibility?: 'public' | 'friends' | 'private';
  following_privacy?: 'public' | 'private';
}

export interface IdentityPayload {
  user: { id: string; email: string };
  profile: ProfileRow | null;
  settings: UserSettingsRow | null;
  role: AppRole;
}

/** Identitas selalu berasal dari token backend, bukan parameter browser. */
export const profileRepository = {
  fetchIdentity(): Promise<IdentityPayload> {
    return apiClient.get<IdentityPayload>('/me');
  },

  async fetchProfile(_userId: string): Promise<ProfileRow | null> {
    return (await profileRepository.fetchIdentity()).profile;
  },

  async fetchSettings(_userId: string): Promise<UserSettingsRow | null> {
    return (await profileRepository.fetchIdentity()).settings;
  },

  async fetchRole(_userId: string): Promise<AppRole> {
    return (await profileRepository.fetchIdentity()).role;
  },

  updateProfile(_userId: string, patch: ProfileUpdate): Promise<ProfileRow> {
    return apiClient.patch<ProfileRow>('/me/profile', patch);
  },

  updateSettings(_userId: string, patch: SettingsUpdate): Promise<UserSettingsRow> {
    return apiClient.patch<UserSettingsRow>('/me/settings', patch);
  },

  /**
   * Satu objek tetap per pemain (`avatars/<uid>/avatar`) dengan upsert, supaya
   * foto lama diganti dan tidak menjadi file yatim. URL di-cache-bust karena
   * path-nya tidak berubah.
   */
  async uploadAvatar(userId: string, file: File): Promise<string> {
    const result = await apiClient.upload<{ path: string; url: string }>(
      '/storage/avatars',
      file,
      { query: { path: `${userId}/avatar`, upsert: true } },
    );
    return `${result.url}?v=${Date.now()}`;
  },

  async isUsernameTaken(username: string, _exceptUserId: string): Promise<boolean> {
    const result = await apiClient.get<{ available: boolean }>('/me/username-available', {
      username,
    });
    return !result.available;
  },

  completeOnboarding(input: {
    username: string;
    displayName: string;
    avatarKey: string;
    dailyGoal: number;
    timezone: string;
  }): Promise<ProfileRow> {
    return apiClient.post<ProfileRow>('/me/onboarding', input);
  },
};
