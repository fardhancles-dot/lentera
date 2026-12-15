/**
 * Menghubungkan URL backend hasil deploy ke semua frontend.
 *
 *   node scripts/connect-backend-url.mjs https://api.contoh.com/api/v1
 *   node scripts/connect-backend-url.mjs https://api.contoh.com/api/v1 --dry-run
 *   node scripts/connect-backend-url.mjs https://api.contoh.com/api/v1 --skip-health
 *   node scripts/connect-backend-url.mjs https://api.contoh.com/api/v1 --remove-legacy
 *
 * Yang dilakukan:
 *  1. Memvalidasi URL dan memeriksa `GET {url}/health`.
 *  2. Menulis `VITE_API_BASE_URL` ke `frontend/.env.local`.
 *  3. Menyetel env Vercel untuk production, preview, dan development (bila project ter-link).
 *  4. Menyetel repository variable GitHub Actions (bila `gh` sudah login).
 *  5. Dengan `--remove-legacy`: menghapus `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`
 *     dari Vercel. Vite menyuntikkan SEMUA variabel `VITE_*` ke bundle, jadi
 *     kredensial lama tetap bocor meski kode tidak memakainya.
 *
 * Nilai rahasia tidak pernah dicetak. Skrip berhenti dengan kode != 0 bila ada yang gagal.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const flags = new Set(args.filter((arg) => arg.startsWith('--')));
const rawUrl = args.find((arg) => !arg.startsWith('--'));
const dryRun = flags.has('--dry-run');
const skipHealth = flags.has('--skip-health');
const removeLegacy = flags.has('--remove-legacy');
const LEGACY_VARS = ['VITE_SUPABASE_URL', 'VITE_SUPABASE_ANON_KEY'];

if (!rawUrl) {
  console.error('Pemakaian: node scripts/connect-backend-url.mjs <url-api> [--dry-run] [--skip-health]');
  console.error('Contoh   : node scripts/connect-backend-url.mjs https://api.contoh.com/api/v1');
  process.exit(2);
}

const baseUrl = rawUrl.trim().replace(/\/+$/, '');
if (!/^https?:\/\/[^\s/]+/i.test(baseUrl)) {
  console.error(`URL tidak valid: ${baseUrl}`);
  process.exit(2);
}
if (!/\/api\/v1$/.test(baseUrl)) {
  console.warn(`[connect] Peringatan: URL tidak berakhir dengan /api/v1 — pastikan ini base path API.`);
}
if (baseUrl.startsWith('http://') && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(baseUrl)) {
  console.warn('[connect] Peringatan: API produksi sebaiknya memakai HTTPS.');
}

const projectRoot = fileURLToPath(new URL('..', import.meta.url));
const frontendEnvPath = fileURLToPath(new URL('../frontend/.env.local', import.meta.url));

function run(command, commandArgs, options = {}) {
  const printable = [command, ...commandArgs].join(' ');
  if (dryRun) {
    console.log(`  [dry-run] ${printable}`);
    return { status: 0, stdout: '', stderr: '' };
  }
  const result = spawnSync(command, commandArgs, {
    cwd: options.cwd ?? projectRoot,
    input: options.input,
    encoding: 'utf8',
    shell: process.platform === 'win32',
    stdio: options.inherit ? 'inherit' : 'pipe',
  });
  return {
    status: result.status ?? 1,
    stdout: result.stdout ?? '',
    stderr: result.stderr ?? '',
  };
}

function step(title) {
  console.log(`\n[connect] ${title}`);
}

// 1. Health check -----------------------------------------------------------
step(`Memeriksa ${baseUrl}/health`);
if (skipHealth) {
  console.log('  dilewati (--skip-health)');
} else if (dryRun) {
  console.log('  [dry-run] GET /health');
} else {
  try {
    const response = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(15_000) });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      console.error(`  GAGAL: health merespons HTTP ${response.status}`);
      process.exit(1);
    }
    if (payload?.data?.status !== 'ok') {
      console.error('  GAGAL: respons health tidak berisi data.status = "ok"');
      process.exit(1);
    }
    const configured = payload.data.databaseConfigured;
    console.log(`  ok: status=${payload.data.status}, databaseConfigured=${configured}`);
    if (configured === false) {
      console.warn('  Peringatan: SUPABASE_URL / SUPABASE_ANON_KEY belum terbaca di host backend.');
    }
  } catch (error) {
    console.error(`  GAGAL menghubungi API: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }
}

// 2. frontend/.env.local ----------------------------------------------------
step('Menulis frontend/.env.local');
const envLine = `VITE_API_BASE_URL=${baseUrl}`;
if (dryRun) {
  console.log(`  [dry-run] ${frontendEnvPath} ← ${envLine}`);
} else {
  const existing = existsSync(frontendEnvPath) ? readFileSync(frontendEnvPath, 'utf8') : '';
  const next = /^VITE_API_BASE_URL=.*$/m.test(existing)
    ? existing.replace(/^VITE_API_BASE_URL=.*$/m, envLine)
    : `${existing}${existing && !existing.endsWith('\n') ? '\n' : ''}${envLine}\n`;
  writeFileSync(frontendEnvPath, next, 'utf8');
  console.log(`  ${envLine}`);
}

// 3. Vercel -----------------------------------------------------------------
step('Menyetel env Vercel');
const vercelLinked = existsSync(`${projectRoot}.vercel/project.json`);
if (!vercelLinked) {
  console.warn('  Project Vercel belum ter-link di folder ini. Jalankan `npx vercel link` lalu ulangi.');
} else {
  for (const environment of ['production', 'preview', 'development']) {
    run('npx', ['vercel', 'env', 'rm', 'VITE_API_BASE_URL', environment, '--yes']);
    const added = run('npx', ['vercel', 'env', 'add', 'VITE_API_BASE_URL', environment, '--no-sensitive'], {
      input: `${baseUrl}\n`,
    });
    if (dryRun) {
      console.log(`  [dry-run] Vercel ${environment}`);
    } else if (added.status === 0) {
      console.log(`  ok: Vercel ${environment}`);
    } else {
      console.error(`  GAGAL: Vercel ${environment} — ${added.stderr.trim().slice(0, 300)}`);
      process.exitCode = 1;
    }
  }
  console.log('  Vercel memakai nilai baru pada deployment berikutnya (push ke main atau redeploy).');

  if (removeLegacy) {
    console.log('  Menghapus variabel VITE_* lama dari Vercel:');
    for (const environment of ['production', 'preview', 'development']) {
      for (const name of LEGACY_VARS) {
        if (dryRun) {
          console.log(`  [dry-run] npx vercel env rm ${name} ${environment} --yes`);
          continue;
        }
        const removed = run('npx', ['vercel', 'env', 'rm', name, environment, '--yes']);
        console.log(
          removed.status === 0
            ? `  ok: ${name} (${environment}) dihapus`
            : `  info: ${name} (${environment}) tidak ada`,
        );
      }
    }
  } else if (!dryRun) {
    const listed = run('npx', ['vercel', 'env', 'ls']);
    const leftovers = LEGACY_VARS.filter((name) => listed.stdout.includes(name));
    if (leftovers.length > 0) {
      console.warn(
        [
          `  Peringatan: ${leftovers.join(', ')} masih ada di Vercel.`,
          '  Vite menyuntikkan semua variabel VITE_* ke bundle, termasuk yang tidak dipakai kode.',
          '  Jalankan ulang dengan --remove-legacy setelah cutover untuk menghapusnya.',
        ].join('\n'),
      );
    }
  }
}

// 4. GitHub Actions ---------------------------------------------------------
step('Menyetel repository variable GitHub Actions');
const ghStatus = run('gh', ['auth', 'status']);
if (ghStatus.status !== 0) {
  console.warn(
    '  `gh` belum login di mesin ini. Setel manual: Settings → Secrets and variables → Actions →\n' +
      '  Variables → New repository variable: VITE_API_BASE_URL = ' +
      baseUrl,
  );
} else {
  const set = run('gh', ['variable', 'set', 'VITE_API_BASE_URL', '--body', baseUrl]);
  if (dryRun) {
    console.log('  [dry-run] repository variable VITE_API_BASE_URL');
  } else if (set.status === 0) {
    console.log('  ok: repository variable VITE_API_BASE_URL');
  } else {
    console.error(`  GAGAL: gh variable set — ${set.stderr.trim().slice(0, 300)}`);
    process.exitCode = 1;
  }
}

step('Selesai');
console.log('  Langkah berikutnya: redeploy frontend (push ke main) lalu buka situs dan pastikan data termuat.');
console.log('  Tambahkan juga origin frontend ke CORS_ORIGINS backend bila belum.');
process.exit(process.exitCode ?? 0);
