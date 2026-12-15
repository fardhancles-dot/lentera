import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { backendEnv, publicStorageUrl } from '../config/env.js';
import { HttpError } from '../http/errors.js';
import type { AuthUser, StorageApi } from '../http/types.js';

type Client = SupabaseClient;

let anonClient: Client | null = null;

export function isSupabaseConfigured(): boolean {
  return backendEnv.isConfigured;
}

function assertConfigured(): void {
  if (!backendEnv.isConfigured) {
    throw new HttpError(
      503,
      'database_unconfigured',
      'Backend belum dikonfigurasi: isi SUPABASE_URL dan SUPABASE_ANON_KEY di environment backend.',
    );
  }
}

export function getAnonClient(): Client {
  assertConfigured();
  if (!anonClient) {
    anonClient = createClient(backendEnv.supabaseUrl, backendEnv.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { 'x-application-name': 'lentera-api' } },
    });
  }
  return anonClient;
}

/**
 * Client yang meneruskan JWT pemanggil ke PostgREST/Storage. Karena itu RLS,
 * `auth.uid()`, column grants, dan RPC `security definer` tetap menjadi garis
 * pertahanan utama — backend tidak pernah memakai service_role.
 */
export function clientForToken(token: string | null): Client {
  assertConfigured();
  if (!token) return getAnonClient();

  return createClient(backendEnv.supabaseUrl, backendEnv.supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    global: {
      headers: {
        Authorization: `Bearer ${token}`,
        'x-application-name': 'lentera-api',
      },
    },
  });
}

interface CachedUser {
  user: AuthUser;
  expiresAt: number;
}

const USER_CACHE_TTL_MS = 30_000;
const userCache = new Map<string, CachedUser>();

function cacheUser(token: string, user: AuthUser): void {
  if (userCache.size > 500) userCache.clear();
  userCache.set(token, { user, expiresAt: Date.now() + USER_CACHE_TTL_MS });
}

/** Memverifikasi access token Supabase dan mengembalikan identitas pemiliknya. */
export async function verifyAccessToken(token: string): Promise<AuthUser> {
  const cached = userCache.get(token);
  if (cached && cached.expiresAt > Date.now()) return cached.user;

  assertConfigured();

  const response = await fetch(`${backendEnv.supabaseUrl}/auth/v1/user`, {
    headers: {
      apikey: backendEnv.supabaseAnonKey,
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    userCache.delete(token);
    throw new HttpError(401, 'invalid_token', 'Sesi tidak valid atau sudah kedaluwarsa.');
  }

  const payload = (await response.json()) as { id?: string; email?: string };
  if (!payload.id) {
    throw new HttpError(401, 'invalid_token', 'Sesi tidak valid atau sudah kedaluwarsa.');
  }

  const user: AuthUser = { id: payload.id, email: payload.email ?? '' };
  cacheUser(token, user);
  return user;
}

export function forgetToken(token: string): void {
  userCache.delete(token);
}

function assertBucket(bucket: string): void {
  if (bucket !== 'avatars' && bucket !== 'content-media') {
    throw new HttpError(404, 'unknown_bucket', `Bucket "${bucket}" tidak tersedia.`);
  }
}

function assertSafePath(path: string): void {
  if (!path || path.startsWith('/') || path.includes('..') || path.includes('\\')) {
    throw new HttpError(422, 'invalid_path', 'Path objek tidak valid.');
  }
}

export function storageForToken(token: string | null): StorageApi {
  const client = clientForToken(token);
  const requireToken = (): void => {
    if (!token) throw new HttpError(401, 'authentication_required', 'Sesi diperlukan untuk mengunggah file.');
  };

  return {
    async upload({ bucket, path, body, contentType, upsert }) {
      requireToken();
      assertBucket(bucket);
      assertSafePath(path);

      const { error } = await client.storage
        .from(bucket)
        .upload(path, new Blob([new Uint8Array(body)], { type: contentType }), {
          upsert,
          contentType,
          cacheControl: '3600',
        });

      if (error) {
        throw new HttpError(
          error.message.toLowerCase().includes('row-level security') ? 403 : 400,
          'storage_upload_failed',
          error.message,
        );
      }

      return { path, url: publicStorageUrl(bucket, path) };
    },

    async remove(bucket, paths) {
      requireToken();
      assertBucket(bucket);
      for (const path of paths) assertSafePath(path);
      const { error } = await client.storage.from(bucket).remove(paths);
      if (error) {
        throw new HttpError(400, 'storage_delete_failed', error.message);
      }
    },

    publicUrl(bucket, path) {
      assertBucket(bucket);
      assertSafePath(path);
      return publicStorageUrl(bucket, path);
    },
  };
}
