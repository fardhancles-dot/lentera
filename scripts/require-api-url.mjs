/**
 * GitHub Pages (dan hosting statis lain tanpa rewrite/proxy) tidak dapat
 * meneruskan `/api/*` ke backend. Build tanpa `VITE_API_BASE_URL` akan
 * menghasilkan aplikasi yang terbuka tetapi tidak pernah memuat data.
 * Skrip ini menghentikan build lebih awal dengan pesan yang jelas.
 *
 * Set `ALLOW_SAME_ORIGIN_API=1` bila memang menaruh API di balik reverse proxy
 * pada origin yang sama.
 */
const value = (process.env.VITE_API_BASE_URL ?? '').trim();
const allowSameOrigin = process.env.ALLOW_SAME_ORIGIN_API === '1';

if (!value && !allowSameOrigin) {
  console.error(
    [
      '',
      '[build] VITE_API_BASE_URL belum diisi.',
      '',
      'GitHub Pages adalah hosting statis: tanpa URL API, aplikasi tidak dapat memuat data.',
      'Setel repository variable VITE_API_BASE_URL, atau jalankan:',
      '',
      '  node scripts/connect-backend-url.mjs https://api.contoh.com/api/v1',
      '',
      'Bila API berada di origin yang sama (reverse proxy), jalankan dengan',
      'ALLOW_SAME_ORIGIN_API=1.',
      '',
    ].join('\n'),
  );
  process.exit(1);
}

console.log(`[build] VITE_API_BASE_URL=${value || '(same-origin /api/v1)'}`);
