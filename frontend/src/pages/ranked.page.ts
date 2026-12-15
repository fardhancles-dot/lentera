import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { renderAppLayout } from '../layouts/appLayout';
import { el } from '../utils/dom';

/** Halaman Ranked: hanya tampilan. Rank, poin, dan matchmaking belum ada. */

const meta = { title: 'Ranked' };

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const head = el('div', { class: 'dk-pagehead' }, [
    el('a', {
      class: 'dk-pagehead__back',
      attrs: { href: '/app', 'aria-label': 'Kembali ke Beranda' },
      html: icon('back'),
    }),
    el('div', {}, [
      el('h1', { text: 'Ranked' }),
      el('p', { text: 'Naik peringkat dengan memenangkan pertandingan.' }),
    ]),
  ]);

  const soon = el('div', { class: 'dk-soon' }, [
    el('span', { html: art.info }),
    el('div', {}, [
      el('b', { text: 'Mode Ranked belum tersedia' }),
      el('p', {
        text: 'Halaman ini disiapkan untuk desain Ranked. Belum ada perhitungan rank, poin, promosi, atau degradasi.',
      }),
    ]),
  ]);

  const card = el('section', { class: 'dk-panel' }, [
    el('div', { class: 'dk-cardhead' }, [
      el('span', { html: art.trophy }),
      el('h2', { text: 'Ranked' }),
    ]),
    el('p', {
      text: 'Sistem Ranked akan dibangun pada tahap pengembangan berikutnya. Sampai saat itu, tidak ada data peringkat yang ditampilkan agar tidak menampilkan hasil palsu.',
    }),
    el('div', { class: 'dk-fieldrow', style: { marginTop: '12px' } }, [
      el('div', { class: 'dk-field' }, [
        el('small', { text: 'Rank saat ini' }),
        el('b', { text: 'Belum tersedia' }),
      ]),
      el('div', { class: 'dk-field' }, [
        el('small', { text: 'Poin rank' }),
        el('b', { text: 'Belum tersedia' }),
      ]),
    ]),
    el('a', { class: 'dk-btn', attrs: { href: '/practice' }, style: { marginTop: '14px' } }, [
      'Latihan dulu',
      el('span', { html: icon('arrow') }),
    ]),
  ]);

  const content = el('div', { class: 'dk-page' }, [head, soon, card]);
  renderAppLayout(ctx, { active: 'ranked', title: 'Ranked', content });
}

export { meta, render };
