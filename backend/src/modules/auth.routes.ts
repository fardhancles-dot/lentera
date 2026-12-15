import { backendEnv } from '../config/env.js';
import { forgetToken, verifyAccessToken } from '../data/supabase.js';
import { HttpError } from '../http/errors.js';
import { hitRateLimit } from '../http/router.js';
import { plainRoute, requireUser } from '../http/route.js';
import type { AuthUser, RequestContext, RouteSpec } from '../http/types.js';

interface GoTrueSession {
  access_token?: string;
  refresh_token?: string;
  expires_at?: number;
  expires_in?: number;
  user?: { id?: string; email?: string; identities?: unknown[] };
}

interface GoTrueError {
  code?: number;
  error_code?: string;
  msg?: string;
  message?: string;
}

function toTokens(session: GoTrueSession | undefined) {
  if (!session?.access_token || !session.refresh_token) return null;
  const expiresAt =
    typeof session.expires_at === 'number'
      ? session.expires_at
      : Math.floor(Date.now() / 1000) + (session.expires_in ?? 3600);
  return {
    access_token: session.access_token,
    refresh_token: session.refresh_token,
    expires_at: expiresAt,
  };
}

function toUser(user: GoTrueSession['user']): AuthUser | null {
  if (!user?.id) return null;
  return { id: user.id, email: user.email ?? '' };
}

async function gotrue(
  path: string,
  options: { method?: string; body?: unknown; token?: string | null; query?: Record<string, string> } = {},
): Promise<GoTrueSession> {
  if (!backendEnv.isConfigured) {
    throw new HttpError(503, 'database_unconfigured', 'Backend belum dikonfigurasi (SUPABASE_URL/ANON_KEY).');
  }

  const url = new URL(`${backendEnv.supabaseUrl}/auth/v1${path}`);
  for (const [key, value] of Object.entries(options.query ?? {})) {
    url.searchParams.set(key, value);
  }

  const headers: Record<string, string> = {
    apikey: backendEnv.supabaseAnonKey,
    'Content-Type': 'application/json',
  };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(url, {
      method: options.method ?? 'POST',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new HttpError(502, 'auth_unavailable', 'Layanan autentikasi tidak dapat dihubungi.');
  }

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as GoTrueSession & GoTrueError) : {};

  if (!response.ok) {
    const code = payload.error_code ?? payload.code?.toString() ?? 'auth_error';
    const message =
      payload.msg ?? payload.message ?? 'Permintaan autentikasi ditolak.';
    throw new HttpError(response.status >= 500 ? 502 : response.status, code, message);
  }

  return payload;
}

function limitAuth(ctx: RequestContext, scope: string): void {
  hitRateLimit(`auth:${scope}:${ctx.ip}`, backendEnv.authRateLimitPerMinute);
}

export const authRoutes: RouteSpec[] = [
  plainRoute({
    method: 'POST',
    path: '/auth/register',
    summary: 'Daftar akun baru',
    tag: 'Auth',
    auth: 'public',
    status: 201,
    params: [
      { from: 'body', key: 'email', type: 'string', min: 3, max: 254 },
      { from: 'body', key: 'password', type: 'string', min: 6, max: 200 },
      { from: 'body', key: 'displayName', type: 'string', min: 1, max: 60 },
    ],
    async handler(ctx, input) {
      limitAuth(ctx, 'register');
      const payload = await gotrue('/signup', {
        body: {
          email: input.email,
          password: input.password,
          data: { display_name: input.displayName },
        },
      });

      const identities = payload.user?.identities;
      const emailAlreadyRegistered = Array.isArray(identities) && identities.length === 0;

      return {
        user: toUser(payload.user),
        session: toTokens(payload),
        needsEmailConfirmation: !payload.access_token,
        emailAlreadyRegistered,
      };
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/auth/login',
    summary: 'Masuk dengan email dan password',
    tag: 'Auth',
    auth: 'public',
    params: [
      { from: 'body', key: 'email', type: 'string', min: 3, max: 254 },
      { from: 'body', key: 'password', type: 'string', min: 1, max: 200 },
    ],
    async handler(ctx, input) {
      limitAuth(ctx, 'login');
      const payload = await gotrue('/token', {
        query: { grant_type: 'password' },
        body: { email: input.email, password: input.password },
      });
      return { user: toUser(payload.user), session: toTokens(payload) };
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/auth/refresh',
    summary: 'Perbarui access token memakai refresh token',
    tag: 'Auth',
    auth: 'public',
    params: [{ from: 'body', key: 'refreshToken', type: 'string', min: 10 }],
    async handler(_ctx, input) {
      const payload = await gotrue('/token', {
        query: { grant_type: 'refresh_token' },
        body: { refresh_token: input.refreshToken },
      });
      return { user: toUser(payload.user), session: toTokens(payload) };
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/auth/recovery-session',
    summary: 'Adopsi sesi dari tautan pemulihan password',
    tag: 'Auth',
    auth: 'public',
    params: [
      { from: 'body', key: 'accessToken', type: 'string', min: 10 },
      { from: 'body', key: 'refreshToken', type: 'string', min: 10 },
    ],
    async handler(_ctx, input) {
      const user = await verifyAccessToken(String(input.accessToken));
      return {
        user,
        session: {
          access_token: input.accessToken,
          refresh_token: input.refreshToken,
          expires_at: Math.floor(Date.now() / 1000) + 3600,
        },
        recovery: true,
      };
    },
  }),

  plainRoute({
    method: 'GET',
    path: '/auth/session',
    summary: 'Validasi token dan kembalikan identitas pemilik sesi',
    tag: 'Auth',
    async handler(ctx) {
      const user = requireUser(ctx);
      return { user: { id: user.id, email: user.email } };
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/auth/logout',
    summary: 'Cabut sesi aktif',
    tag: 'Auth',
    async handler(ctx) {
      const token = ctx.token;
      if (!token) return { ok: true };
      try {
        await gotrue('/logout', { token });
      } finally {
        forgetToken(token);
      }
      return { ok: true };
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/auth/password/forgot',
    summary: 'Kirim kode pemulihan password ke email',
    tag: 'Auth',
    auth: 'public',
    params: [
      { from: 'body', key: 'email', type: 'string', min: 3, max: 254 },
      { from: 'body', key: 'redirectTo', type: 'string', required: false, max: 2048 },
    ],
    async handler(ctx, input) {
      limitAuth(ctx, 'forgot');
      try {
        await gotrue('/recover', {
          body: { email: input.email },
          query: input.redirectTo ? { redirect_to: String(input.redirectTo) } : {},
        });
      } catch (error) {
        // Jangan bocorkan apakah email terdaftar; hanya rate limit yang dilaporkan.
        if (error instanceof HttpError && error.status === 429) throw error;
        console.warn('[auth] password reset request rejected:', (error as Error).message);
      }
      return { ok: true };
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/auth/password/verify',
    summary: 'Tukar kode pemulihan dengan sesi',
    tag: 'Auth',
    auth: 'public',
    params: [
      { from: 'body', key: 'email', type: 'string', min: 3, max: 254 },
      { from: 'body', key: 'token', type: 'string', min: 4, max: 12 },
    ],
    async handler(ctx, input) {
      limitAuth(ctx, 'verify');
      const payload = await gotrue('/verify', {
        body: { type: 'recovery', email: input.email, token: input.token },
      });
      return {
        user: toUser(payload.user),
        session: toTokens(payload),
        recovery: true,
      };
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/auth/password',
    summary: 'Simpan password baru untuk sesi aktif',
    tag: 'Auth',
    params: [{ from: 'body', key: 'password', type: 'string', min: 6, max: 200 }],
    async handler(ctx, input) {
      const user = requireUser(ctx);
      await gotrue('/user', {
        method: 'PUT',
        token: ctx.token,
        body: { password: input.password },
      });
      return { ok: true, user };
    },
  }),
];
