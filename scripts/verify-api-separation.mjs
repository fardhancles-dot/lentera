/**
 * Verifikasi pemisahan frontend ↔ backend dan health API.
 *
 * Membuktikan bahwa:
 *  - backend berjalan sebagai layanan mandiri dan dapat dihubungi tanpa frontend,
 *  - endpoint privat menolak permintaan tanpa token,
 *  - login, sesi, pembaruan token, dan logout bekerja lewat API,
 *  - data nyata (kurikulum, profil, ekonomi) mengalir lewat API,
 *  - CORS hanya mengizinkan origin terdaftar.
 *
 * Pemakaian:
 *   API_BASE_URL=http://localhost:3001/api/v1 node --env-file=.env scripts/verify-api-separation.mjs
 *
 * Akun uji diambil dari E2E_EMAIL / E2E_PASSWORD. Tanpa akun, bagian
 * terautentikasi dilewati (bukan dianggap lulus).
 */

const baseUrl = (process.env.API_BASE_URL ?? 'http://localhost:3001/api/v1').replace(/\/+$/, '');
const email = process.env.E2E_EMAIL ?? '';
const password = process.env.E2E_PASSWORD ?? '';

let passed = 0;
let failed = 0;
let skipped = 0;

function check(name, ok, detail = '') {
  if (ok) {
    passed += 1;
    console.log(`  ok   ${name}${detail ? ` — ${detail}` : ''}`);
  } else {
    failed += 1;
    console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function skip(name, reason) {
  skipped += 1;
  console.log(`  skip ${name} — ${reason}`);
}

async function call(path, options = {}) {
  const headers = { ...(options.headers ?? {}) };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    let payload = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    return { status: response.status, payload, headers: response.headers };
  } catch (error) {
    return {
      status: 0,
      payload: null,
      headers: new Headers(),
      networkError: error instanceof Error ? error.message : String(error),
    };
  }
}

function count(payload) {
  const data = payload?.data;
  return Array.isArray(data) ? data.length : -1;
}

console.log(`[verify] API: ${baseUrl}`);

const health = await call('/health');
check('health dapat diakses tanpa frontend', health.status === 200 && health.payload?.data?.status === 'ok',
  health.status === 0 ? `tidak dapat terhubung: ${health.networkError}` : `status ${health.status}`);
check('health melaporkan konfigurasi database', typeof health.payload?.data?.databaseConfigured === 'boolean');

const anonymous = await call('/me');
check('endpoint privat menolak permintaan tanpa token', anonymous.status === 401,
  `status ${anonymous.status}, code ${anonymous.payload?.error?.code ?? '-'}`);

const content = await call('/content/site');
check('konten publik berjalan tanpa sesi', content.status === 200 && Boolean(content.payload?.data?.settings),
  `status ${content.status}`);

async function preflight(origin) {
  try {
    const response = await fetch(`${baseUrl}/me`, {
      method: 'OPTIONS',
      headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' },
    });
    return response;
  } catch {
    return null;
  }
}

const allowed = await preflight('http://localhost:5173');
check(
  'CORS mengizinkan origin terdaftar',
  allowed?.status === 204 && allowed.headers.get('access-control-allow-origin') === 'http://localhost:5173',
  `status ${allowed?.status ?? 0}`,
);

const blockedOrigin = await preflight('https://bukan-frontend.invalid');
check('CORS menolak origin asing', blockedOrigin?.status === 403, `status ${blockedOrigin?.status ?? 0}`);

if (!email || !password) {
  skip('login dan alur terautentikasi', 'E2E_EMAIL / E2E_PASSWORD tidak tersedia');
} else {
  const login = await call('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  const session = login.payload?.data?.session;
  check('login lewat API mengembalikan sesi', login.status === 200 && Boolean(session?.access_token),
    `status ${login.status}`);

  if (!session?.access_token) {
    skip('pemeriksaan terautentikasi', 'sesi tidak terbentuk');
  } else {
    const token = session.access_token;

    const sessionCheck = await call('/auth/session', { token });
    check('token diverifikasi backend', sessionCheck.status === 200 && Boolean(sessionCheck.payload?.data?.user?.id),
      `status ${sessionCheck.status}`);

    const me = await call('/me', { token });
    const profile = me.payload?.data?.profile;
    check('profil + pengaturan berasal dari backend', me.status === 200 && Boolean(profile) && Boolean(me.payload?.data?.settings),
      `role ${me.payload?.data?.role ?? '-'}`);

    const catalog = await call('/curriculum/catalog', { token });
    check('katalog kurikulum terbaca lewat API', catalog.status === 200 && count(catalog.payload) > 0,
      `${count(catalog.payload)} baris`);

    const playerState = await call('/me/player-state', { token });
    check('state pemain terbaca lewat API', playerState.status === 200 && Boolean(playerState.payload?.data),
      `status ${playerState.status}`);

    const wallet = await call('/me/wallet', { token });
    check('wallet terbaca lewat API', wallet.status === 200 && Boolean(wallet.payload?.data),
      `status ${wallet.status}`);

    const quests = await call('/me/quests', { token });
    check('quest terbaca lewat API', quests.status === 200, `status ${quests.status}`);

    const shop = await call('/shop', { token });
    check('katalog toko terbaca lewat API', shop.status === 200, `status ${shop.status}`);

    const mastery = await call('/me/mastery', { token });
    check('mastery terbaca lewat API', mastery.status === 200, `status ${mastery.status}`);

    const levels = await call('/reference/player-levels', { token });
    check('ambang level terbaca untuk sesi login', levels.status === 200 && count(levels.payload) > 0,
      `${count(levels.payload)} level`);

    const refresh = await call('/auth/refresh', {
      method: 'POST',
      body: { refreshToken: session.refresh_token },
    });
    const refreshed = refresh.payload?.data?.session?.access_token;
    check('refresh token menghasilkan access token baru', refresh.status === 200 && Boolean(refreshed),
      `status ${refresh.status}`);

    const afterRefresh = await call('/me', { token: refreshed ?? token });
    check('token hasil refresh dapat memakai API', afterRefresh.status === 200, `status ${afterRefresh.status}`);

    const logout = await call('/auth/logout', { method: 'POST', token: refreshed ?? token });
    check('logout lewat API', logout.status === 200, `status ${logout.status}`);

    const afterLogout = await call('/me', { token: refreshed ?? token });
    check('token yang sudah logout ditolak', afterLogout.status === 401, `status ${afterLogout.status}`);
  }
}

console.log(`\n[verify] ${passed} lulus, ${failed} gagal, ${skipped} dilewati`);
process.exit(failed === 0 ? 0 : 1);
