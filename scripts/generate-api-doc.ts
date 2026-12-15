/**
 * Menghasilkan docs/API.md dari registry route backend, sehingga dokumentasi
 * endpoint tidak pernah menyimpang dari implementasi.
 *
 *   npm run docs:api
 */
import { writeFile } from 'node:fs/promises';
import { apiRoutes } from '../backend/src/routes.js';
import type { ParamSpec, RouteSpec } from '../backend/src/http/types.js';

const BASE_PATH = '/api/v1';

function formatParam(spec: ParamSpec): string {
  const name = spec.as && spec.as !== spec.key ? `${spec.key} → ${spec.as}` : spec.key;
  const flags: string[] = [];
  if (spec.type !== 'string') flags.push(spec.type);
  if (spec.required === false) flags.push('opsional');
  if (spec.default !== undefined) flags.push(`default ${JSON.stringify(spec.default)}`);
  if (spec.min !== undefined || spec.max !== undefined) {
    flags.push(`${spec.min ?? ''}–${spec.max ?? ''}`);
  }
  return `\`${name}\`${flags.length ? ` (${flags.join(', ')})` : ''}`;
}

function errorTable(route: RouteSpec): string {
  const auth = route.auth === 'user' ? 'Butuh `Authorization: Bearer <access_token>`' : 'Publik';
  return [
    '| Method | Path | Akses | Fungsi database |',
    '| --- | --- | --- | --- |',
    `| \`${route.method}\` | \`${BASE_PATH}${route.path}\` | ${auth} | ${
      route.rpc ? `\`${route.rpc}\`` : '—'
    } |`,
  ].join('\n');
}

function routeSection(route: RouteSpec): string {
  const lines: string[] = [];
  lines.push(`### ${route.summary}`);
  lines.push('');
  lines.push(errorTable(route));
  lines.push('');

  const specs = route.params ?? [];
  if (specs.length > 0) {
    for (const from of ['path', 'query', 'body'] as const) {
      const group = specs.filter((spec) => spec.from === from);
      if (group.length === 0) continue;
      lines.push(`**${from === 'body' ? 'Body JSON' : from === 'query' ? 'Query' : 'Path'}**`);
      lines.push('');
      for (const spec of group) lines.push(`- ${formatParam(spec)}`);
      lines.push('');
    }
  }

  lines.push('Respons sukses:');
  lines.push('');
  lines.push('```json');
  lines.push('{ "data": … }');
  lines.push('```');
  lines.push('');
  return lines.join('\n');
}

const byTag = new Map<string, RouteSpec[]>();
for (const route of apiRoutes) {
  const list = byTag.get(route.tag) ?? [];
  list.push(route);
  byTag.set(route.tag, list);
}

const header = `# API Backend Lentera

Referensi ini **dihasilkan dari kode backend** (\`backend/src/routes.ts\`) dengan
\`npm run docs:api\`. Jangan menyunting tabel secara manual: ubah route lalu regenerasi.

- Base URL pengembangan: \`http://localhost:3001${BASE_PATH}\`
- Spesifikasi OpenAPI 3.1 (runtime): \`GET ${BASE_PATH}/openapi.json\`
- Dokumentasi interaktif: \`GET /api/docs\`

## Aturan umum

1. **Envelope respons.** Sukses: \`{ "data": … }\`. Gagal:
   \`{ "error": { "code", "message", "details?", "requestId" } }\`.
2. **Autentikasi.** Kirim \`Authorization: Bearer <access_token>\` dari
   \`POST /auth/login\`. Backend memverifikasi token lalu meneruskannya ke database,
   sehingga RLS, grant kolom, dan RPC \`security definer\` tetap menjadi penegak aturan.
3. **Kode error** meneruskan kode PostgreSQL (\`23505\`, \`42501\`, \`P0001\`, …) atau kode
   GoTrue (\`invalid_credentials\`, \`otp_expired\`, …) agar pemetaan pesan di frontend tetap
   stabil.
4. **Validasi.** Tipe, panjang, dan rentang parameter diperiksa backend sebelum menyentuh
   database (\`422\` bila gagal, \`400\` untuk JSON rusak, \`429\` untuk rate limit).
5. **CORS.** Hanya origin di \`CORS_ORIGINS\` (plus \`localhost\`, \`*.vercel.app\`,
   \`*.github.io\`) yang diizinkan; origin lain ditolak \`403\`.
6. **Independen dari UI.** Semua endpoint di bawah dapat dipakai frontend mana pun;
   tidak ada payload yang dirancang untuk satu halaman tertentu.
7. **Upload file** memakai \`POST ${BASE_PATH}/storage/{bucket}\` dengan body biner dan
   header \`X-Object-Path\`, atau query \`path\`.

## Ringkasan

| Tag | Endpoint |
| --- | --- |
${[...byTag.entries()].map(([tag, routes]) => `| ${tag} | ${routes.length} |`).join('\n')}
`;

const body = [...byTag.entries()]
  .map(([tag, routes]) => {
    const sections = routes.map(routeSection).join('\n');
    return `\n---\n\n## ${tag}\n\n${sections}`;
  })
  .join('\n');

const footer = [
  '',
  '---',
  '',
  '## Alur autentikasi',
  '',
  '```text',
  'POST /auth/register  → { user, session | needsEmailConfirmation }',
  'POST /auth/login     → { user, session }',
  'GET  /auth/session   → { user }            (Bearer)',
  'POST /auth/refresh   → { user, session }   { refreshToken }',
  'POST /auth/logout    → { ok: true }        (Bearer, mencabut sesi)',
  'POST /auth/password/forgot  → { ok: true } { email, redirectTo? }',
  'POST /auth/password/verify  → { user, session, recovery: true }',
  'POST /auth/password         → { ok: true } (Bearer)',
  'POST /auth/recovery-session → { user, session, recovery: true }',
  '```',
  '',
  '## Menambah frontend baru',
  '',
  '1. Login lewat endpoint auth, simpan `access_token` + `refresh_token`.',
  '2. Panggil endpoint domain dengan header Bearer.',
  '3. Perbarui token lewat `/auth/refresh` sebelum kedaluwarsa (frontend ini memakai',
  '   ambang 30 detik).',
  '4. Tambahkan origin frontend baru ke `CORS_ORIGINS` backend.',
  '',
  'Tidak ada perubahan backend yang diperlukan selama kontrak di atas dipatuhi.',
  '',
].join('\n');

const output = `${header}${body}${footer}`;
await writeFile(new URL('../docs/API.md', import.meta.url), output, 'utf8');
console.log(`[docs] docs/API.md ditulis: ${apiRoutes.length} endpoint, ${byTag.size} tag.`);
