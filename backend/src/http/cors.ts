import type { IncomingMessage, ServerResponse } from 'node:http';
import { backendEnv } from '../config/env.js';

/** Origin yang diizinkan. Frontend baru cukup ditambahkan ke CORS_ORIGINS. */
export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return false;
  if (backendEnv.corsOrigins.includes(origin)) return true;
  // Previews Vercel/GitHub Pages (subdomain) untuk proyek ini.
  try {
    const { hostname } = new URL(origin);
    return (
      hostname.endsWith('.vercel.app') ||
      hostname.endsWith('.github.io') ||
      hostname === 'localhost' ||
      hostname === '127.0.0.1'
    );
  } catch {
    return false;
  }
}

export function applyCors(req: IncomingMessage, res: ServerResponse): void {
  const origin = req.headers.origin;
  if (isAllowedOrigin(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin as string);
    res.setHeader('Vary', 'Origin');
  }
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Object-Path, X-Request-Id',
  );
  res.setHeader('Access-Control-Max-Age', '600');
  res.setHeader('Access-Control-Expose-Headers', 'X-Request-Id');
}

export function applySecurityHeaders(res: ServerResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cache-Control', 'no-store');
}
