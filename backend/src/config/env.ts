/**
 * Env backend. Satu-satunya tempat kredensial Supabase dibaca.
 * Frontend tidak pernah menerima nilai-nilai ini.
 */
function readEnv(name: string): string {
  return (process.env[name] ?? '').trim();
}

// Fallback ke nama lama (VITE_*) agar `.env` yang sudah ada tetap berfungsi
// saat migrasi; frontend sendiri tidak lagi membaca variabel ini.
const rawSupabaseUrl = (readEnv('SUPABASE_URL') || readEnv('VITE_SUPABASE_URL')).replace(/\/+$/, '');
const supabaseAnonKey = readEnv('SUPABASE_ANON_KEY') || readEnv('VITE_SUPABASE_ANON_KEY');

const defaultCorsOrigins = ['http://localhost:5173', 'http://localhost:4173'];

const corsOrigins = readEnv('CORS_ORIGINS')
  .split(',')
  .map((origin) => origin.trim().replace(/\/+$/, ''))
  .filter(Boolean);

function readInt(name: string, fallback: number): number {
  const value = Number.parseInt(readEnv(name), 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

export const backendEnv = {
  nodeEnv: readEnv('NODE_ENV') || 'development',
  port: readInt('PORT', 3001),
  host: readEnv('API_HOST') || '0.0.0.0',
  supabaseUrl: rawSupabaseUrl,
  supabaseAnonKey,
  isConfigured: /^https?:\/\/[^\s]+$/i.test(rawSupabaseUrl) && supabaseAnonKey.length >= 20,
  corsOrigins: corsOrigins.length > 0 ? corsOrigins : defaultCorsOrigins,
  authRateLimitPerMinute: readInt('AUTH_RATE_LIMIT_PER_MINUTE', 30),
} as const;

/** URL publik Supabase Storage untuk bucket publik. */
export function publicStorageUrl(bucket: string, path: string): string {
  const cleanPath = path.replace(/^\/+/, '');
  return `${backendEnv.supabaseUrl}/storage/v1/object/public/${bucket}/${cleanPath}`;
}
