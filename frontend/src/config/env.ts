const rawApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
const isDev = Boolean(import.meta.env.DEV);

/**
 * Frontend hanya mengetahui alamat API. Kredensial database, service key,
 * dan detail schema tidak pernah masuk bundle browser.
 *
 * Default saat `vite dev`: backend lokal di port 3001. Build produksi tanpa
 * `VITE_API_BASE_URL` memakai path yang sama dengan origin (`/api/v1`) agar
 * dapat ditempatkan di belakang reverse proxy.
 */
const fallbackBase = isDev ? 'http://localhost:3001/api/v1' : '/api/v1';

export const appEnv = {
  apiBaseUrl: rawApiBase || fallbackBase,
  /** False hanya jika build produksi benar-benar tidak punya alamat API. */
  isBackendConfigured: Boolean(rawApiBase) || isDev,
} as const;
