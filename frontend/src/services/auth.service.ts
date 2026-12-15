import type { AuthResult } from '../../../shared/contracts/api';
import { authApi } from './api/auth';
import { ApiError } from './api/client';
import type { ServiceResult } from '../types/auth';
import {
  validateDisplayName,
  validateEmail,
  validateOtpCode,
  validatePassword,
  validatePasswordConfirmation,
} from '../utils/validation';
import { mapAuthError } from './authErrors';

export interface RegisterInput {
  email: string;
  password: string;
  confirmPassword: string;
  displayName: string;
}

export const authService = {
  async register(input: RegisterInput): Promise<ServiceResult<{ needsEmailConfirmation: boolean }>> {
    const email = validateEmail(input.email);
    if (!email.ok) return { ok: false, message: email.message, field: 'email' };

    const displayName = validateDisplayName(input.displayName);
    if (!displayName.ok) {
      return { ok: false, message: displayName.message, field: 'displayName' };
    }

    const password = validatePassword(input.password);
    if (!password.ok) return { ok: false, message: password.message, field: 'password' };

    const confirmation = validatePasswordConfirmation(input.password, input.confirmPassword);
    if (!confirmation.ok) {
      return { ok: false, message: confirmation.message, field: 'password' };
    }

    try {
      const result: AuthResult = await authApi.register(
        email.value,
        password.value,
        displayName.value,
      );

      if (result.emailAlreadyRegistered) {
        return {
          ok: false,
          message: 'Email ini sudah terdaftar. Coba masuk atau atur ulang password.',
          field: 'email',
        };
      }

      return { ok: true, data: { needsEmailConfirmation: Boolean(result.needsEmailConfirmation) } };
    } catch (error) {
      console.error('[auth] register failed', error);
      return {
        ok: false,
        message: mapAuthError(error as { code?: string; message?: string }),
        field: 'email',
      };
    }
  },

  async login(email: string, password: string): Promise<ServiceResult<{ userId: string }>> {
    const validEmail = validateEmail(email);
    if (!validEmail.ok) return { ok: false, message: validEmail.message, field: 'email' };
    if (!password) return { ok: false, message: 'Password wajib diisi.', field: 'password' };

    try {
      const result = await authApi.login(validEmail.value, password);
      if (!result.user) return { ok: false, message: 'Sesi login tidak terbentuk. Coba lagi.' };
      return { ok: true, data: { userId: result.user.id } };
    } catch (error) {
      console.error('[auth] login failed', error);
      return {
        ok: false,
        message: mapAuthError(error as { code?: string; message?: string }),
      };
    }
  },

  async logout(): Promise<ServiceResult<null>> {
    try {
      await authApi.logout();
      return { ok: true, data: null };
    } catch (error) {
      console.error('[auth] logout failed', error);
      return { ok: false, message: 'Tidak dapat keluar saat ini. Coba lagi.' };
    }
  },

  async requestPasswordReset(email: string): Promise<ServiceResult<null>> {
    const validEmail = validateEmail(email);
    if (!validEmail.ok) return { ok: false, message: validEmail.message, field: 'email' };

    try {
      await authApi.requestPasswordReset(validEmail.value);
      // Selalu laporkan sukses agar form tidak dapat dipakai mendaftar akun.
      return { ok: true, data: null };
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === 'over_email_send_rate_limit' || error.code === 'over_request_rate_limit') {
          return { ok: false, message: mapAuthError(error) };
        }
        console.warn('[auth] reset request ditolak', error.code);
        return { ok: true, data: null };
      }
      console.error('[auth] reset request failed', error);
      return { ok: false, message: 'Tidak dapat menghubungi server. Coba lagi.' };
    }
  },

  /**
   * Menukar kode pemulihan 6 angka dengan sesi. Kode diverifikasi backend
   * lewat penyedia autentikasi; aplikasi tidak pernah melihatnya.
   */
  async verifyRecoveryOtp(email: string, token: string): Promise<ServiceResult<null>> {
    const validEmail = validateEmail(email);
    if (!validEmail.ok) return { ok: false, message: validEmail.message, field: 'email' };

    const validToken = validateOtpCode(token);
    if (!validToken.ok) return { ok: false, message: validToken.message, field: 'password' };

    try {
      const result = await authApi.verifyRecoveryOtp(validEmail.value, validToken.value);
      if (!result.session) {
        return { ok: false, message: 'Kode tidak dapat diverifikasi. Minta kode baru.' };
      }
      return { ok: true, data: null };
    } catch (error) {
      console.error('[auth] verify recovery code failed', error);
      return {
        ok: false,
        message: mapAuthError(error as { code?: string; message?: string }),
      };
    }
  },

  async updatePassword(password: string, confirmation: string): Promise<ServiceResult<null>> {
    const validPassword = validatePassword(password);
    if (!validPassword.ok) return { ok: false, message: validPassword.message, field: 'password' };

    const confirm = validatePasswordConfirmation(password, confirmation);
    if (!confirm.ok) return { ok: false, message: confirm.message, field: 'password' };

    try {
      await authApi.updatePassword(password);
      return { ok: true, data: null };
    } catch (error) {
      console.error('[auth] update password failed', error);
      return {
        ok: false,
        message: mapAuthError(error as { code?: string; message?: string }),
      };
    }
  },
};
