import type { IncomingMessage, ServerResponse } from 'node:http';
import { applyCors, applySecurityHeaders, isAllowedOrigin } from './cors.js';
import { HttpError } from './errors.js';
import { sendData, sendError, sendJson } from './respond.js';
import type { MatchedRoute, Method, RequestContext, RouteSpec } from './types.js';
import { validateInput } from './validate.js';

const MAX_BODY_BYTES = 2 * 1024 * 1024;

interface CompiledRoute {
  route: RouteSpec;
  segments: string[];
}

const compiledCache = new WeakMap<readonly RouteSpec[], CompiledRoute[]>();

function compile(routes: readonly RouteSpec[]): CompiledRoute[] {
  const cached = compiledCache.get(routes);
  if (cached) return cached;

  const compiled = routes.map((route) => ({
    route,
    segments: route.path.split('/').filter(Boolean),
  }));
  compiledCache.set(routes, compiled);
  return compiled;
}

export function matchRoute(
  compiled: readonly CompiledRoute[],
  method: Method,
  pathname: string,
): MatchedRoute | null {
  const parts = pathname.split('/').filter(Boolean);

  for (const { route, segments } of compiled) {
    if (route.method !== method) continue;
    if (segments.length !== parts.length) continue;

    const params: Record<string, string> = {};
    let matched = true;

    for (let index = 0; index < segments.length; index += 1) {
      const segment = segments[index]!;
      const value = parts[index]!;
      if (segment.startsWith(':')) {
        params[segment.slice(1)] = decodeURIComponent(value);
      } else if (segment !== value) {
        matched = false;
        break;
      }
    }

    if (matched) return { route, params };
  }

  return null;
}

export async function readJsonBody(req: IncomingMessage): Promise<unknown> {
  if (req.method === 'GET') return null;

  const contentType = String(req.headers['content-type'] ?? '').toLowerCase();
  // Body biner (upload file) dibaca oleh handler-nya sendiri.
  if (contentType && !contentType.includes('json')) return null;

  const chunks: Buffer[] = [];
  let total = 0;

  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array);
    total += buffer.byteLength;
    if (total > MAX_BODY_BYTES) {
      throw new HttpError(413, 'payload_too_large', 'Body request terlalu besar.');
    }
    chunks.push(buffer);
  }

  if (total === 0) return null;

  const text = Buffer.concat(chunks).toString('utf8').trim();
  if (!text) return null;

  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new HttpError(400, 'invalid_json', 'Body request harus JSON yang valid.');
  }
}

/** Rate limit in-memory sederhana untuk endpoint autentikasi. */
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function hitRateLimit(key: string, limit: number, windowMs = 60_000): void {
  const now = Date.now();
  const bucket = rateBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    if (rateBuckets.size > 5_000) rateBuckets.clear();
    return;
  }

  bucket.count += 1;
  if (bucket.count > limit) {
    throw new HttpError(429, 'rate_limited', 'Terlalu banyak percobaan. Tunggu sebentar lalu coba lagi.');
  }
}

export interface RouterOptions {
  routes: readonly RouteSpec[];
  basePath: string;
  /** Dipanggil sebelum handler; mengisi ctx.user/ctx.token. */
  authenticate: (req: IncomingMessage, route: RouteSpec) => Promise<{ user: { id: string; email: string } | null; token: string | null }>;
  createContext: (base: Omit<RequestContext, 'rpc' | 'storage' | 'db'>) => RequestContext;
}

export interface HandlerOutcome {
  status: number;
  data: unknown;
}

export async function handleRequest(
  req: IncomingMessage,
  res: ServerResponse,
  options: RouterOptions,
): Promise<void> {
  const requestId = String(req.headers['x-request-id'] ?? '') || crypto.randomUUID();
  res.setHeader('X-Request-Id', requestId);
  applySecurityHeaders(res);
  applyCors(req, res);

  const origin = req.headers.origin;
  if (origin && !isAllowedOrigin(origin)) {
    sendJson(res, 403, {
      error: { code: 'origin_not_allowed', message: 'Origin ini tidak diizinkan mengakses API.', requestId },
    });
    return;
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);
  const compiled = compile(options.routes);
  const method = (req.method ?? 'GET') as Method;
  const basePath = options.basePath;
  const pathname =
    basePath && url.pathname.startsWith(`${basePath}/`)
      ? url.pathname.slice(basePath.length)
      : url.pathname;
  const matched = matchRoute(compiled, method, pathname);

  if (!matched) {
    sendJson(res, 404, {
      error: { code: 'not_found', message: `Endpoint ${method} ${url.pathname} tidak ditemukan.`, requestId },
    });
    return;
  }

  try {
    const { user, token } = await options.authenticate(req, matched.route);

    if (matched.route.auth === 'user' && !user) {
      throw new HttpError(401, 'authentication_required', 'Endpoint ini membutuhkan sesi login.');
    }

    const body = await readJsonBody(req);
    const ip =
      String((req.headers['x-forwarded-for'] ?? '') || '').split(',')[0]?.trim() ||
      req.socket.remoteAddress ||
      'unknown';

    const ctx = options.createContext({
      req,
      res,
      url,
      params: matched.params,
      query: url.searchParams,
      body,
      token,
      user,
      requestId,
      ip,
    });

    const input = validateInput(matched.route.params ?? [], {
      params: matched.params,
      query: url.searchParams,
      body,
    });

    const data = await matched.route.handler(ctx, input);
    sendData(res, data, matched.route.status ?? 200);
  } catch (error) {
    sendError(res, error, requestId);
  }
}

export type { CompiledRoute };
