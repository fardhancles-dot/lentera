import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const frontendRoot = fileURLToPath(new URL('.', import.meta.url));
const projectRoot = fileURLToPath(new URL('..', import.meta.url));

export default defineConfig({
  // Frontend adalah root sendiri: env, index.html, dan hasil build ada di sini.
  root: frontendRoot,
  server: {
    port: 5173,
    strictPort: false,
    // `../shared` berisi kontrak tipe yang diimpor frontend.
    fs: { allow: [projectRoot] },
  },
  build: {
    target: 'es2022',
    sourcemap: true,
    outDir: fileURLToPath(new URL('dist', import.meta.url)),
    emptyOutDir: true,
    rollupOptions: {
      output: {
        // Phaser hanya diunduh saat permukaan gameplay/maskot dipasang.
        manualChunks: (id) => (id.includes('node_modules/phaser') ? 'phaser' : undefined),
      },
    },
  },
});
