import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { renderAppLayout } from '../layouts/appLayout';
import { el } from '../utils/dom';

/** Halaman Multiplayer: hanya tampilan. Room dan matchmaking belum ada. */

const meta = { title: 'Multiplayer' };

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const head = el('div', { class: 'dk-pagehead' }, [
    el('a', {
      class: 'dk-pagehead__back',
      attrs: { href: '/app', 'aria-label': 'Kembali ke Beranda' },
      html: icon('back'),
    }),
    el('div', {}, [
      el('h1', { text: 'Multiplayer' }),
      el('p', { text: 'Bermain bersama pemain lain dalam satu pertandingan.' }),
    ]),
  ]);

  const soon = el('div', { class: 'dk-soon' }, [
    el('span', { html: art.info }),
    el('div', {}, [
      el('b', { text: 'Mode Multiplayer belum tersedia' }),
      el('p', {
        text: 'Belum ada room, matchmaking, atau server pertandingan. Halaman ini hanya menampilkan desainnya.',
      }),
    ]),
  ]);

  const card = el('section', { class: 'dk-panel' }, [
    el('div', { class: 'dk-cardhead' }, [
      el('span', { html: art.swords }),
      el('h2', { text: 'Multiplayer' }),
    ]),
    el('p', {
      text: 'Kalau sistem pertandingan sudah dibuat, room dan daftar pemain akan muncul di sini. Sekarang tidak ada data pemain atau undangan palsu yang ditampilkan.',
    }),
    el('a', {
      class: 'dk-btn dk-btn--ghost',
      attrs: { href: '/with-friends' },
      style: { marginTop: '14px' },
    }, [el('span', { html: icon('users') }), 'Lihat desain With Friends']),
  ]);

  const content = el('div', { class: 'dk-page' }, [head, soon, card]);
  renderAppLayout(ctx, { active: 'multiplayer', title: 'Multiplayer', content });
}

export { meta, render };
