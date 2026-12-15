/**
 * Kontrak transport bersama frontend ↔ backend.
 * Hanya tipe data, tanpa implementasi backend, sehingga frontend dapat diganti
 * tanpa menyentuh logika server.
 */

export interface ApiSuccess<T> {
  data: T;
}

export interface ApiFailure {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId?: string;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure;

/** Sesi yang dikembalikan endpoint autentikasi. */
export interface AuthSessionTokens {
  access_token: string;
  refresh_token: string;
  /** Unix epoch detik saat access token kedaluwarsa. */
  expires_at: number;
}

export interface AuthUser {
  id: string;
  email: string;
}

export interface AuthResult {
  user: AuthUser | null;
  session: AuthSessionTokens | null;
  /** Sign-up dengan konfirmasi email aktif belum membuat sesi. */
  needsEmailConfirmation?: boolean;
  /** Email sudah terdaftar (Supabase mengembalikan identitas kosong). */
  emailAlreadyRegistered?: boolean;
  /** Token ini berasal dari tautan pemulihan password. */
  recovery?: boolean;
}

export type AuthEventName =
  | 'INITIAL_SESSION'
  | 'SIGNED_IN'
  | 'SIGNED_OUT'
  | 'TOKEN_REFRESHED'
  | 'USER_UPDATED'
  | 'PASSWORD_RECOVERY';

export interface PageResult<T> {
  rows: T[];
  total: number;
  page: number;
  pageSize: number;
}
