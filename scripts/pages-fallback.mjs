/**
 * GitHub Pages tidak punya rewrite: deep link seperti `/lentera/learn/ipa`
 * akan 404, bukan memuat SPA. Menyalin index.html menjadi 404.html membuat
 * Pages menyajikan aplikasi untuk path tersebut sementara router membaca URL asli.
 */
import { copyFile, writeFile } from 'node:fs/promises';

const dist = new URL('../frontend/dist/', import.meta.url);

await copyFile(new URL('index.html', dist), new URL('404.html', dist));
await writeFile(new URL('.nojekyll', dist), '');
console.log('[pages] wrote frontend/dist/404.html and frontend/dist/.nojekyll');
