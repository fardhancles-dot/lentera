import { createServer } from 'node:http';
import { backendEnv } from './config/env.js';
import { isSupabaseConfigured } from './data/supabase.js';
import { BASE_PATH, handleNodeRequest } from './http/app.js';

const server = createServer((req, res) => {
  void handleNodeRequest(req, res);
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
