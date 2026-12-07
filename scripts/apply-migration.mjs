#!/usr/bin/env node
/**
 * Menerapkan satu file migration ke project Supabase nyata lewat Management API,
 * lalu memverifikasi hasilnya sebagai akun uji.
 *
 * Pemakaian:
 *   npm run db:apply-migration
 *   npm run db:apply-migration -- backend/supabase/migrations/20261129100000_pai_subject.sql
 *   npm run db:apply-migration -- --dry-run
 *
 * Butuh SUPABASE_ACCESS_TOKEN (bukan anon key) dan SUPABASE_PROJECT_REF atau
 * VITE_SUPABASE_URL di `.env`. Berbeda dengan `supabase db push`, skrip ini
 * hanya menjalankan file yang diminta, jadi migration lama tidak diulang.
 */
import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { createClient } from '@supabase/supabase-js';

const DEFAULT_MIGRATION = 'backend/supabase/migrations/20261129100000_pai_subject.sql';
const API = 'https://api.supabase.com/v1';
const args = process.argv.slice(2);
const dryRun = args.includes('--dry-run');
const migrationPath = args.find((arg) => !arg.startsWith('--')) ?? DEFAULT_MIGRATION;

function loadEnv() {
  if (!existsSync('.env')) return;
  const text = readFileSync('.env', 'utf8');
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const separator = line.indexOf('=');
    if (separator === -1) continue;
    const key = line.slice(0, separator).trim();
    let value = line.slice(separator + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

/**
 * Pisahkan statement dengan menghormati dollar-quoted body fungsi (`$$ ... $$`),
 * string literal, dan komentar baris. Split naif per `;` akan memotong badan
 * `create or replace function ... $$ ... $$`.
 */
function splitStatements(sql) {
  const statements = [];
  let current = '';
  let index = 0;
  let dollar = null;

  while (index < sql.length) {
    const char = sql[index];
    const next = sql[index + 1];

    if (dollar) {
      if (sql.startsWith(dollar, index)) {
        current += dollar;
        index += dollar.length;
        dollar = null;
        continue;
      }
      current += char;
      index += 1;
      continue;
    }

    if (char === '-' && next === '-') {
      while (index < sql.length && sql[index] !== '\n') index += 1;
      continue;
    }

    if (char === "'") {
      current += char;
      index += 1;
      while (index < sql.length) {
        const inside = sql[index];
        current += inside;
        index += 1;
        if (inside === "'") {
          if (sql[index] === "'") {
            current += sql[index];
            index += 1;
            continue;
          }
          break;
        }
      }
      continue;
    }

    if (char === '$') {
      const match = sql.slice(index).match(/^\$[A-Za-z_]*\$/);
      if (match) {
        dollar = match[0];
        current += dollar;
        index += dollar.length;
        continue;
      }
    }

    if (char === ';') {
      if (current.trim()) statements.push(current.trim());
      current = '';
      index += 1;
      continue;
    }

    current += char;
    index += 1;
  }

  if (current.trim()) statements.push(current.trim());
  return statements;
}

function projectRef(url) {
  const fromEnv = (process.env.SUPABASE_PROJECT_REF ?? '').trim();
  if (fromEnv) return fromEnv;
  const match = url.match(/^https?:\/\/([a-z0-9-]+)\.supabase\.co/i);
  return match ? match[1] : '';
}

loadEnv();

const url = (process.env.VITE_SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
const anonKey = (process.env.VITE_SUPABASE_ANON_KEY ?? '').trim();
const email = (process.env.E2E_EMAIL ?? '').trim();
const password = process.env.E2E_PASSWORD ?? '';
const token = (process.env.SUPABASE_ACCESS_TOKEN ?? '').trim();
const ref = projectRef(url);

if (!existsSync(migrationPath)) {
  console.error(`File migration tidak ditemukan: ${migrationPath}`);
  process.exit(1);
}
if (!ref) {
  console.error(
    'Project ref tidak ditemukan. Set SUPABASE_PROJECT_REF atau VITE_SUPABASE_URL di `.env`.',
  );
  process.exit(1);
}

const sql = await readFile(migrationPath, 'utf8');
const statements = splitStatements(sql);

if (dryRun) {
  console.log(`Target : https://api.supabase.com/v1/projects/${ref}/database/query`);
  console.log(`Token  : ${token ? 'terdeteksi (tidak ditampilkan)' : 'TIDAK ADA'}`);
  console.log(`File   : ${migrationPath} (${statements.length} statement)`);
  statements.forEach((statement, index) => {
    console.log(`\n--- statement ${index + 1} ---\n${statement.split('\n')[0]} …`);
  });
  process.exit(0);
}

const dbPassword = (process.env.SUPABASE_DB_PASSWORD ?? '').trim();

if (!token && !dbPassword) {
  console.error('SUPABASE_ACCESS_TOKEN belum diset dan SUPABASE_DB_PASSWORD kosong.');
  console.error('Isi salah satunya di `.env`, atau jalankan migration lewat SQL Editor.');
  process.exit(1);
}

async function applyStatements(run) {
  for (const [index, statement] of statements.entries()) {
    const label = statement.split('\n')[0].slice(0, 70);
    await run(statement);
    console.log(`ok   statement ${index + 1}/${statements.length}: ${label}`);
  }
}

/**
 * Jalur utama: Management API memakai Personal Access Token. Bila token di
 * `.env` kedaluwarsa atau ditolak, skrip jatuh ke koneksi Postgres langsung
 * dengan SUPABASE_DB_PASSWORD supaya migration tetap bisa diterapkan otomatis.
 */
async function applyViaManagementApi() {
  await applyStatements(async (statement) => {
    const response = await fetch(`${API}/projects/${ref}/database/query`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ query: `${statement};` }),
    });

    if (!response.ok) {
      const detail = (await response.text()).slice(0, 600);
      throw new Error(`HTTP ${response.status} — ${detail}`);
    }
  });
}

async function applyViaDatabase() {
  const { Client } = await import('pg');
  const candidates = [
    { host: 'aws-0-ap-southeast-1.pooler.supabase.com', user: `postgres.${ref}` },
    { host: 'aws-1-ap-southeast-1.pooler.supabase.com', user: `postgres.${ref}` },
    { host: `db.${ref}.supabase.co`, user: 'postgres' },
  ];
  const errors = [];
  let client = null;

  for (const candidate of candidates) {
    const attempt = new Client({
      host: candidate.host,
      port: 5432,
      user: candidate.user,
      password: dbPassword,
      database: 'postgres',
      ssl: { rejectUnauthorized: false },
      connectionTimeoutMillis: 15000,
    });
    try {
      await attempt.connect();
      client = attempt;
      console.log(`ok   terhubung ke ${candidate.host}`);
      break;
    } catch (error) {
      errors.push(`${candidate.host}: ${error.message}`);
      try {
        await attempt.end();
      } catch {
        /* koneksi yang gagal tidak perlu ditutup dua kali */
      }
    }
  }

  if (!client) {
    throw new Error(`koneksi database gagal — ${errors.join(' | ')}`);
  }

  try {
    await applyStatements((sql) => client.query(sql));
  } finally {
    await client.end();
  }
}

let applied = false;

if (token) {
  try {
    await applyViaManagementApi();
    applied = true;
  } catch (error) {
    console.error(`Management API gagal: ${error.message}`);
    if (!dbPassword) {
      console.error('Tidak ada SUPABASE_DB_PASSWORD untuk fallback; migration belum diterapkan.');
      process.exit(1);
    }
    console.log('Mencoba fallback koneksi database dengan SUPABASE_DB_PASSWORD…');
  }
}

if (!applied) {
  try {
    await applyViaDatabase();
    applied = true;
  } catch (error) {
    console.error(`Gagal menerapkan migration: ${error.message}`);
    console.error('Periksa pesan di atas; tidak ada statement berikutnya yang dijalankan.');
    process.exit(1);
  }
}

console.log(`\nMigration diterapkan: ${migrationPath}`);

await verify();

async function verify() {
  if (!url || !anonKey || !email || !password) {
    console.log('\nVerifikasi dilewati: kredensial Supabase/akun uji belum lengkap di `.env`.');
    return;
  }

  const supabase = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  try {
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password });
    if (authError) throw new Error(`login akun uji gagal: ${authError.message}`);

    const { data, error } = await supabase
      .from('subject_overview')
      .select('slug, learn_category, level_count, lesson_count, question_count')
      .eq('slug', 'pendidikan-agama-islam')
      .maybeSingle();

    if (error) throw new Error(`katalog belum terbaca pemain: ${error.message}`);
    if (!data) {
      console.error('\nFAIL mapel PAI belum ada di katalog. Migration mungkin masuk ke project lain.');
      process.exitCode = 1;
      return;
    }
    if (data.learn_category !== 'agama') {
      console.error(
        `\nFAIL PAI masih di tab ${data.learn_category}, bukan agama. Periksa statement terakhir.`,
      );
      process.exitCode = 1;
      return;
    }

    console.log(
      `\nok   PAI di tab agama — ${data.level_count} level, ${data.lesson_count} lesson, ${data.question_count} soal`,
    );
  } catch (error) {
    console.error(`\nFAIL ${error.message}`);
    process.exitCode = 1;
  } finally {
    await supabase.auth.signOut();
  }
}
