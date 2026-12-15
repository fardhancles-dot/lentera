import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { backendEnv } from './config/env.js';
import { clientForToken, isSupabaseConfigured, storageForToken, verifyAccessToken } from './data/supabase.js';
import { buildOpenApi } from './docs/openapi.js';
import { applySecurityHeaders } from './http/cors.js';
import { HttpError } from './http/errors.js';
import { handleRequest } from './http/router.js';
import type { RequestContext, RouteSpec } from './http/types.js';
import { apiRoutes } from './routes.js';

const BASE_PATH = '/api/v1';
const openApiDocument = buildOpenApi(apiRoutes, BASE_PATH);

function sendJsonRaw(res: ServerResponse, status: number, payload: unknown): void {
  const body = JSON.stringify(payload, null, 2);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

const DOCS_HTML = `<!doctype html>
<html lang="id">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Lentera API</title>
<style>
  :root { color-scheme: dark; }
  body { margin:0; font:15px/1.6 ui-sans-serif, system-ui, sans-serif; background:#12100e; color:#f4efe7; }
  header { padding:2rem 1.5rem 1rem; border-bottom:1px solid #2c2721; }
  h1 { margin:0 0 .35rem; font-size:1.5rem; }
  p { margin:.25rem 0; color:#c9bfae; }
  main { padding:1rem 1.5rem 4rem; }
  section { margin:1.5rem 0; }
  h2 { font-size:.8rem; letter-spacing:.12em; text-transform:uppercase; color:#c9a227; margin:0 0 .5rem; }
  .row { display:grid; grid-template-columns:5.5rem 1fr; gap:.75rem; padding:.4rem 0; border-bottom:1px solid #201c18; }
  code { font-family:ui-monospace, monospace; color:#9ad3a0; }
  .tag { color:#c9bfae; font-size:.85rem; }
  a { color:#9ad3a0; }
</style>
</head>
<body>
<header>
  <h1>Lentera API</h1>
  <p>Dokumentasi interaktif dari registry route backend. Spesifikasi mentah: <a href="${BASE_PATH}/openapi.json">${BASE_PATH}/openapi.json</a></p>
  <p>Autentikasi: <code>Authorization: Bearer &lt;access_token&gt;</code> dari <code>POST ${BASE_PATH}/auth/login</code>.</p>
</header>
<main id="out">Memuat dokumentasi…</main>
<script>
fetch(${JSON.stringify(`${BASE_PATH}/openapi.json`)})
  .then((response) => response.json())
  .then((spec) => {
    const groups = new Map();
    for (const [path, methods] of Object.entries(spec.paths)) {
      for (const [method, operation] of Object.entries(methods)) {
        const tag = (operation.tags && operation.tags[0]) || 'Lainnya';
        if (!groups.has(tag)) groups.set(tag, []);
        groups.get(tag).push({ path, method, operation });
      }
    }
    const out = document.getElementById('out');
    out.innerHTML = '';
    for (const [tag, items] of groups) {
      const section = document.createElement('section');
      const heading = document.createElement('h2');
      heading.textContent = tag + ' · ' + items.length;
      section.append(heading);
      for (const item of items) {
        const row = document.createElement('div');
        row.className = 'row';
        row.innerHTML =
          '<code>' + item.method.toUpperCase() + '</code>' +
          '<div><code>' + item.path + '</code><div class="tag">' + item.operation.summary +
          (item.operation.security && item.operation.security.length ? ' · Bearer' : ' · publik') +
          '</div></div>';
        section.append(row);
      }
      out.append(section);
    }
  })
  .catch((error) => {
    document.getElementById('out').textContent = 'Gagal memuat dokumentasi: ' + error.message;
  });
</script>
</body>
</html>`;

async function authenticate(
  req: IncomingMessage,
  route: RouteSpec,
): Promise<{ user: { id: string; email: string } | null; token: string | null }> {
  const header = req.headers.authorization ?? '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (!token) return { user: null, token: null };

  try {
    const user = await verifyAccessToken(token);
    return { user, token };
  } catch (error) {
    // Route publik tetap bisa diakses tanpa sesi yang sah; route privat menolak.
    if (route.auth === 'user') throw error;
    return { user: null, token: null };
  }
}

function createContext(base: Omit<RequestContext, 'rpc' | 'storage' | 'db'>): RequestContext {
  // Lazy: route publik seperti /health tetap bekerja meski database belum dikonfigurasi.
  let db: ReturnType<typeof clientForToken> | null = null;
  let storage: ReturnType<typeof storageForToken> | null = null;

  const getDb = (): ReturnType<typeof clientForToken> => (db ??= clientForToken(base.token));
  const getStorage = (): ReturnType<typeof storageForToken> =>
    (storage ??= storageForToken(base.token));

  return {
    ...base,
    get db() {
      return getDb();
    },
    async rpc<T = unknown>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
      const { data, error } = await getDb().rpc(fn, args);
      if (error) throw error;
      return data as T;
    },
    get storage() {
      return getStorage();
    },
  };
}

const server = createServer((req, res) => {
  applySecurityHeaders(res);

  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (req.method === 'GET' && (url.pathname === '/api/docs' || url.pathname === '/api/docs/')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(DOCS_HTML);
    return;
  }

  if (req.method === 'GET' && url.pathname === `${BASE_PATH}/openapi.json`) {
    sendJsonRaw(res, 200, openApiDocument);
    return;
  }

  if (req.method === 'GET' && url.pathname === '/') {
    sendJsonRaw(res, 200, {
      service: 'lentera-api',
      basePath: BASE_PATH,
      docs: '/api/docs',
      openapi: `${BASE_PATH}/openapi.json`,
      health: `${BASE_PATH}/health`,
    });
    return;
  }

  if (!url.pathname.startsWith(`${BASE_PATH}/`)) {
    sendJsonRaw(res, 404, {
      error: { code: 'not_found', message: `Gunakan base path ${BASE_PATH}.` },
    });
    return;
  }

  void handleRequest(req, res, {
    routes: apiRoutes,
    basePath: BASE_PATH,
    authenticate,
    createContext,
  }).catch((error: unknown) => {
    const status = error instanceof HttpError ? error.status : 500;
    sendJsonRaw(res, status, {
      error: {
        code: error instanceof HttpError ? error.code : 'internal_error',
        message: error instanceof Error ? error.message : 'Kesalahan tidak terduga.',
      },
    });
  });
});

server.listen(backendEnv.port, backendEnv.host, () => {
  console.log(`[api] Lentera API berjalan di http://${backendEnv.host}:${backendEnv.port}${BASE_PATH}`);
  console.log(`[api] Dokumentasi: http://localhost:${backendEnv.port}/api/docs`);
  if (!isSupabaseConfigured()) {
    console.warn('[api] SUPABASE_URL / SUPABASE_ANON_KEY belum diisi — endpoint database akan menolak request.');
  }
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    console.log(`[api] ${signal} diterima, menutup server.`);
    server.close(() => process.exit(0));
  });
}
