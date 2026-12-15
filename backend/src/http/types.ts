import type { IncomingMessage, ServerResponse } from 'node:http';
import type { SupabaseClient } from '@supabase/supabase-js';
import { HttpError } from './errors.js';

export type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export interface AuthUser {
  id: string;
  email: string;
}

export interface ParamSpec {
  /** Dari mana nilai dibaca. */
  from: 'path' | 'query' | 'body';
  /** Nama kunci di sumbernya. */
  key: string;
  /** Nama kunci setelah divalidasi (default: `key`). */
  as?: string;
  type: 'string' | 'number' | 'integer' | 'boolean' | 'json' | 'string[]';
  required?: boolean;
  default?: unknown;
  min?: number;
  max?: number;
}

export interface StorageApi {
  upload(input: {
    bucket: string;
    path: string;
    body: Buffer;
    contentType: string;
    upsert: boolean;
  }): Promise<{ path: string; url: string }>;
  remove(bucket: string, paths: string[]): Promise<void>;
  publicUrl(bucket: string, path: string): string;
}

export interface RequestContext {
  req: IncomingMessage;
  res: ServerResponse;
  url: URL;
  params: Record<string, string>;
  query: URLSearchParams;
  body: unknown;
  token: string | null;
  user: AuthUser | null;
  /** Client Supabase yang memakai JWT pemanggil (atau anon untuk route publik). */
  db: SupabaseClient;
  rpc<T = unknown>(fn: string, args?: Record<string, unknown>): Promise<T>;
  storage: StorageApi;
  requestId: string;
  ip: string;
}

export interface RouteSpec {
  method: Method;
  /** Pola path dengan parameter `:name`. */
  path: string;
  summary: string;
  tag: string;
  auth: 'public' | 'user';
  params?: ParamSpec[];
  /** Nama fungsi PostgreSQL yang dipanggil route ini (untuk dokumentasi). */
  rpc?: string;
  status?: number;
  handler: (ctx: RequestContext, input: Record<string, unknown>) => Promise<unknown>;
}

export interface MatchedRoute {
  route: RouteSpec;
  params: Record<string, string>;
}

export interface ApiEnvelope<T> {
  data: T;
}

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: unknown;
    requestId: string;
  };
}

export function fail(code: string, message: string, status = 400): never {
  throw new HttpError(status, code, message);
}
