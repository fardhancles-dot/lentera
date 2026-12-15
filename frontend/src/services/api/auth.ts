import type { AuthResult, AuthSessionTokens, AuthUser } from '../../../../shared/contracts/api';
import { appOrigin } from '../../config/brand';
import { emitAuthEvent } from './authEvents';
import { apiClient } from './client';
import { clearTokens, getTokens, setTokens } from './tokenStore';

function store(session: AuthSessionTokens | null | undefined): void {
  if (session?.access_token && session.refresh_token) setTokens(session);
}

interface RecoveryHash {
  accessToken: string;
  refreshToken: string;
}

function readRecoveryHash(): RecoveryHash | null {
  if (!window.location.hash) return null;
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ''));
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (!accessToken || !refreshToken) return null;

  const type = params.get('type') ?? '';
  if (type && type !== 'recovery') return null;

  return { accessToken, refreshToken };
}

/**
 * Semua operasi autentikasi berjalan di backend. Browser hanya menyimpan token
 * yang dikembalikan API dan mengirimkannya kembali sebagai Bearer.
 */
export const authApi = {
  getSession(): AuthSessionTokens | null {
    return getTokens();
  },

  /**
   * Mengadopsi tautan pemulihan password (`#access_token=…&type=recovery`),
   * memvalidasinya ke backend, lalu membersihkan hash dari address bar.
   */
  async adoptRecoveryFromUrl(): Promise<boolean> {
    const hash = readRecoveryHash();
    if (!hash) return false;

    window.history.replaceState(
      window.history.state,
      '',
      `${window.location.pathname}${window.location.search}`,
    );

    try {
      const result = await apiClient.request<AuthResult>('/auth/recovery-session', {
        method: 'POST',
        auth: false,
        body: { accessToken: hash.accessToken, refreshToken: hash.refreshToken },
      });

      if (result.session) {
        store(result.session);
        emitAuthEvent('PASSWORD_RECOVERY', result.session);
        return true;
      }
    } catch (error) {
      console.error('[auth] recovery link rejected', error);
    }

    return false;
  },

  /** Identitas pemilik token aktif (tanpa memancarkan event). */
  async fetchUser(): Promise<AuthUser> {
    const result = await apiClient.get<{ user: AuthUser }>('/auth/session');
    return result.user;
  },

  async restore(): Promise<AuthUser | null> {
    if (!getTokens()) return null;
    try {
      const user = await authApi.fetchUser();
      emitAuthEvent('INITIAL_SESSION', getTokens());
      return user;
    } catch (error) {
      if (error instanceof Error) console.warn('[auth] sesi tidak dapat dipulihkan:', error.message);
      clearTokens();
      return null;
    }
  },

  async register(
    email: string,
    password: string,
    displayName: string,
  ): Promise<AuthResult> {
    const result = await apiClient.request<AuthResult>('/auth/register', {
      method: 'POST',
      auth: false,
      body: { email, password, displayName },
    });
    if (result.session) {
      store(result.session);
      emitAuthEvent('SIGNED_IN', result.session);
    }
    return result;
  },

  async login(email: string, password: string): Promise<AuthResult> {
    const result = await apiClient.request<AuthResult>('/auth/login', {
      method: 'POST',
      auth: false,
      body: { email, password },
    });
    store(result.session);
    if (result.session) emitAuthEvent('SIGNED_IN', result.session);
    return result;
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post('/auth/logout', {});
    } catch (error) {
      console.warn('[auth] logout request failed', error);
    } finally {
      clearTokens();
      emitAuthEvent('SIGNED_OUT', null);
    }
  },

  async requestPasswordReset(email: string): Promise<void> {
    await apiClient.request('/auth/password/forgot', {
      method: 'POST',
      auth: false,
      body: { email, redirectTo: `${appOrigin}/reset-password` },
    });
  },

  async verifyRecoveryOtp(email: string, token: string): Promise<AuthResult> {
    const result = await apiClient.request<AuthResult>('/auth/password/verify', {
      method: 'POST',
      auth: false,
      body: { email, token },
    });
    store(result.session);
    if (result.session) emitAuthEvent('SIGNED_IN', result.session);
    return result;
  },

  async updatePassword(password: string): Promise<void> {
    await apiClient.request('/auth/password', { method: 'POST', body: { password } });
    emitAuthEvent('USER_UPDATED', getTokens());
  },
};
