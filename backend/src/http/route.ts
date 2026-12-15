import type { ParamSpec, RouteSpec } from '../http/types.js';
import { HttpError } from '../http/errors.js';

interface RpcRouteInput {
  method: RouteSpec['method'];
  path: string;
  summary: string;
  tag: string;
  /** Nama fungsi PostgreSQL yang dipanggil. */
  fn: string;
  params?: ParamSpec[];
  auth?: RouteSpec['auth'];
  status?: number;
}

/**
 * Route yang meneruskan input tervalidasi ke satu fungsi PostgreSQL.
 * Semua aturan bisnis menetap di database (RPC `security definer` + RLS);
 * backend bertanggung jawab atas autentikasi, validasi, dan bentuk respons.
 */
export function rpcRoute(input: RpcRouteInput): RouteSpec {
  return {
    method: input.method,
    path: input.path,
    summary: input.summary,
    tag: input.tag,
    auth: input.auth ?? 'user',
    params: input.params ?? [],
    rpc: input.fn,
    status: input.status,
    async handler(ctx, args) {
      return ctx.rpc(input.fn, args);
    },
  };
}

/** Route yang menjalankan handler kustom (mis. beberapa query sekaligus). */
export function plainRoute(
  input: Omit<RouteSpec, 'handler' | 'auth'> & {
    auth?: RouteSpec['auth'];
    handler: (ctx: Parameters<RouteSpec['handler']>[0], args: Record<string, unknown>) => Promise<unknown>;
  },
): RouteSpec {
  return {
    ...input,
    auth: input.auth ?? 'user',
    params: input.params ?? [],
  };
}

export function requireUser(ctx: { user: { id: string } | null }): { id: string; email: string } {
  if (!ctx.user) throw new HttpError(401, 'authentication_required', 'Sesi login diperlukan.');
  return ctx.user as { id: string; email: string };
}
