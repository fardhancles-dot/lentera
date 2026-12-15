/**
 * Menjalankan backend API dan frontend dev server sekaligus.
 *
 * Kedua bagian tetap independen: skrip ini hanya memudahkan pengembangan lokal
 * dan E2E. `npm run dev:api` dan `npm run dev` dapat dijalankan terpisah.
 */
import { spawn } from 'node:child_process';

const port = Number(process.env.WEB_PORT ?? 5173);
const apiPort = Number(process.env.API_PORT ?? 3001);
const apiBaseUrl = process.env.VITE_API_BASE_URL ?? `http://localhost:${apiPort}/api/v1`;

const children = [];
let shuttingDown = false;

function run(label, command, env) {
  const child = spawn(command, {
    shell: true,
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  child.on('exit', (code) => {
    if (shuttingDown) return;
    console.log(`[dev] ${label} berhenti (kode ${code ?? 0}). Menghentikan proses lain.`);
    shutdown(code ?? 0);
  });
  children.push(child);
  return child;
}

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

run('backend', 'npx tsx --env-file-if-exists=.env backend/src/server.ts', {
  PORT: String(apiPort),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
});

run('frontend', `npx vite --config frontend/vite.config.ts --port ${port} --strictPort`, {
  VITE_API_BASE_URL: apiBaseUrl,
});

console.log(`[dev] API    : http://localhost:${apiPort}/api/v1`);
console.log(`[dev] Web    : http://localhost:${port}`);
