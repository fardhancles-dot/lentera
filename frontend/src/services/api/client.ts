import type { ApiFailure, AuthSessionTokens } from '../../../../shared/contracts/api';
import { appEnv } from '../../config/env';
import { emitAuthEvent } from './authEvents';
import { clearTokens, getTokens, setTokens } from './tokenStore';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type QueryValue =
  | string
  | number
  | boolean
  | null
  | undefined
  | Array<string | number>;

export interface RequestOptions {
  method?: Method;
  body?: unknown;
  query?: Record<string, QueryValue>;
  /** Kirim bearer token (default true). */
  auth?: boolean;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  retryOnUnauthorized?: boolean;
}

function buildUrl(path: string, query?: Record<string, QueryValue>): string {
  const base = appEnv.apiBaseUrl.replace(/\/+$/, '');
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(query ?? {})) {
    if (value === undefined || value === null) continue;
    if (Array.isArray(value)) {
      for (const item of value) search.append(key, String(item));
    } else {
      search.set(key, String(value));
    }
  }

  const qs = search.toString();
  return `${base}${normalized}${qs ? `?${qs}` : ''}`;
}

function isBinary(body: unknown): body is Blob {
  return typeof Blob !== 'undefined' && body instanceof Blob;
}

async function parsePayload(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function toApiError(response: Response, payload: unknown): ApiError {
  const failure = payload as ApiFailure | null;
  const code = failure?.error?.code ?? `http_${response.status}`;
  const message =
    failure?.error?.message ??
    (response.status === 0 ? 'Tidak dapat menghubungi server.' : 'Permintaan gagal diproses.');
  return new ApiError(response.status, code, message, failure?.error?.details);
}

let refreshPromise: Promise<AuthSessionTokens | null> | null = null;

async function refreshTokens(refreshToken: string): Promise<AuthSessionTokens | null> {
  try {
    const response = await fetch(buildUrl('/auth/refresh'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    const payload = await parsePayload(response);
    if (!response.ok) return null;

    const session = (payload as { data?: { session?: AuthSessionTokens } } | null)?.data?.session;
    if (!session?.access_token) return null;

    setTokens(session);
    emitAuthEvent('TOKEN_REFRESHED', session);
    return session;
  } catch {
    return null;
  }
}

/** Mengembalikan sesi yang masih berlaku, memperbarui token bila hampir habis. */
async function currentSession(forceRefresh = false): Promise<AuthSessionTokens | null> {
  const tokens = getTokens();
  if (!tokens) return null;

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (!forceRefresh && tokens.expires_at - 30 > nowSeconds) return tokens;

  if (!refreshPromise) {
    refreshPromise = refreshTokens(tokens.refresh_token).finally(() => {
      refreshPromise = null;
    });
  }

  const refreshed = await refreshPromise;
  if (refreshed) return refreshed;

  clearTokens();
  emitAuthEvent('SIGNED_OUT', null);
  return null;
}

async function perform(path: string, options: RequestOptions): Promise<Response> {
  const { method = 'GET', body, query, auth = true, headers = {}, signal } = options;
  const finalHeaders: Record<string, string> = { ...headers };

  if (auth) {
    const session = await currentSession();
    if (session) finalHeaders.Authorization = `Bearer ${session.access_token}`;
  }

  let payload: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (isBinary(body)) {
      payload = body;
      if (!finalHeaders['Content-Type'] && body.type) finalHeaders['Content-Type'] = body.type;
    } else {
      payload = JSON.stringify(body);
      finalHeaders['Content-Type'] = 'application/json';
    }
  }

  try {
    return await fetch(buildUrl(path, query), {
      method,
      headers: finalHeaders,
      body: payload,
      signal,
    });
  } catch {
    throw new ApiError(0, 'network_error', 'Tidak dapat menghubungi server. Periksa koneksi internet Anda.');
  }
}

export const apiClient = {
  /** Request bertipe; mengembalikan `data` dari envelope `{ data }`. */
  async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const response = await perform(path, options);
    const payload = await parsePayload(response);

    if (response.status === 401 && options.auth !== false && options.retryOnUnauthorized !== false) {
      const session = await currentSession(true);
      if (session) {
        return apiClient.request<T>(path, { ...options, retryOnUnauthorized: false });
      }
      throw new ApiError(401, 'authentication_required', 'Sesi Anda berakhir. Silakan masuk kembali.');
    }

    if (!response.ok) throw toApiError(response, payload);

    const data = (payload as { data?: T } | null)?.data;
    return (data ?? null) as T;
  },

  get<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
    return apiClient.request<T>(path, { method: 'GET', query });
  },

  post<T>(path: string, body?: unknown): Promise<T> {
    return apiClient.request<T>(path, { method: 'POST', body });
  },

  put<T>(path: string, body?: unknown): Promise<T> {
    return apiClient.request<T>(path, { method: 'PUT', body });
  },

  patch<T>(path: string, body?: unknown): Promise<T> {
    return apiClient.request<T>(path, { method: 'PATCH', body });
  },

  delete<T>(path: string, query?: Record<string, QueryValue>): Promise<T> {
    return apiClient.request<T>(path, { method: 'DELETE', query });
  },

  /** Unggah file mentah ke endpoint storage backend. */
  upload<T>(
    path: string,
    file: Blob,
    options: { query?: Record<string, QueryValue>; auth?: boolean } = {},
  ): Promise<T> {
    return apiClient.request<T>(path, {
      method: 'POST',
      body: file,
      query: options.query,
      headers: file.type ? { 'Content-Type': file.type } : {},
      auth: options.auth,
    });
  },
};
