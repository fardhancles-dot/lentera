import type { PageModule } from '../app/router';
import { kikoMarkup, lampMarkup } from '../components/brandArt';
import { icon } from '../components/icons';
import { brand } from '../config/brand';
import { el } from '../utils/dom';

const meta = { title: 'Setup backend' };

function code(text: string): HTMLElement {
  return el('pre', { class: 'setup-code' }, [el('code', { text })]);
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const page = el('div', { class: 'state-page' }, [
    el('div', { class: 'state-card', style: { textAlign: 'left', maxWidth: '640px' } }, [
      el('div', { class: 'brand', style: { justifyContent: 'center', marginBottom: '1rem' } }, [
        el('span', { class: 'brand__mark', html: lampMarkup(30) }),
        el('span', { class: 'brand__text' }, [
          el('span', { class: 'brand__name', text: brand.name }),
          el('span', { class: 'brand__tag', text: 'Setup backend' }),
        ]),
      ]),
      el('div', { class: 'state-card__icon' }, [icon('settings', 30)]),
      el('h1', { class: 'state-card__title', text: 'Backend belum tersambung' }),
      el('p', {
        class: 'state-card__body',
        text: 'Frontend hanya memanggil API backend. Akun, profil, dan penyimpanan cloud dilayani backend yang terhubung ke database. Ikuti langkah berikut, lalu muat ulang halaman ini.',
      }),
      el('ol', { class: 'setup-list' }, [
        el('li', {}, [
          el('strong', { text: 'Buat project Supabase' }),
          el('p', {
            text: 'Pilih region terdekat untuk pemain Indonesia, misalnya Singapore (ap-southeast-1).',
          }),
        ]),
        el('li', {}, [
          el('strong', { text: 'Salin kredensial publik' }),
          el('p', {}, [
            'Buka Project Settings → API. Gunakan ',
            el('code', { class: 'code', text: 'anon' }),
            ' / ',
            el('code', { class: 'code', text: 'publishable' }),
            ' key. Jangan pernah menaruh ',
            el('code', { class: 'code', text: 'service_role' }),
            ' di frontend.',
          ]),
        ]),
        el('li', {}, [
          el('strong', { text: 'Isi environment backend' }),
          el('p', {
            text: 'Kredensial database hanya disimpan di backend. Frontend tidak pernah menerimanya.',
          }),
          code('cp .env.example .env'),
          code('SUPABASE_URL=https://<project-ref>.supabase.co\nSUPABASE_ANON_KEY=<anon-key-dari-dashboard>'),
        ]),
        el('li', {}, [
          el('strong', { text: 'Arahkan frontend ke API' }),
          code('cp frontend/.env.example frontend/.env.local'),
          code('VITE_API_BASE_URL=http://localhost:3001/api/v1'),
        ]),
        el('li', {}, [
          el('strong', { text: 'Jalankan kedua bagian' }),
          code('npm run dev:api   # backend\nnpm run dev       # frontend'),
          el('p', { text: 'Dokumentasi API tersedia di http://localhost:3001/api/docs.' }),
        ]),
        el('li', {}, [
          el('strong', { text: 'Jalankan migrasi database' }),
          el('p', {
            text: 'Buka SQL Editor di dashboard Supabase, lalu jalankan isi file migrasi berikut secara berurutan.',
          }),
          code('backend/supabase/migrations/20261108090000_identity.sql'),
        ]),
        el('li', {}, [
          el('strong', { text: 'Jadikan akunmu Developer' }),
          el('p', {
            text: 'Daftar lewat halaman Register, verifikasi email, lalu jalankan fungsi bootstrap di SQL Editor (lihat docs/SETUP.md).',
          }),
          code("select public.bootstrap_developer('email-kamu@contoh.com');"),
        ]),
        el('li', {}, [
          el('strong', { text: 'Muat ulang halaman ini' }),
          el('p', { text: 'Setelah backend dan frontend berjalan, halaman ini akan tersambung otomatis.' }),
        ]),
      ]),
      el('div', { class: 'state-card__actions' }, [
        el('a', { class: 'btn', attrs: { href: '/' } }, ['Kembali ke beranda']),
        el(
          'button',
          {
            class: 'btn btn--secondary',
            attrs: { type: 'button' },
            events: { click: () => window.location.reload() },
          },
          ['Muat ulang'],
        ),
      ]),
      el('div', { style: { marginTop: '1.5rem', textAlign: 'center' } }, [
        el('span', { html: kikoMarkup(96) }),
      ]),
    ]),
  ]);

  ctx.outlet.append(page);
}

export { meta, render };
