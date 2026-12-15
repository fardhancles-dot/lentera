import { defineConfig } from '@playwright/test';

/**
 * Browser checks for the separated stack. `dev:all` menjalankan backend API dan
 * frontend dev server sebagai dua proses terpisah. Kredensial Supabase dibaca
 * backend dari `.env`; test berakun melewati dirinya sendiri bila E2E_EMAIL /
 * E2E_PASSWORD tidak tersedia.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:4173',
    channel: 'chrome',
    headless: true,
    viewport: { width: 1280, height: 900 },
    trace: 'retain-on-failure',
  },
  webServer: {
    command: 'node scripts/dev-all.mjs',
    url: 'http://localhost:4173',
    reuseExistingServer: true,
    timeout: 120_000,
    env: {
      WEB_PORT: '4173',
      API_PORT: '3101',
      VITE_API_BASE_URL: 'http://localhost:3101/api/v1',
    },
  },
});
