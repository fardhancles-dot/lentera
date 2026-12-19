import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { renderAppLayout } from '../layouts/appLayout';
import { el } from '../utils/dom';

/**
 * Riwayat Rank — desain `History.ts`. Belum ada sistem season/rank, jadi tidak
 * ada kartu season atau peringkat palsu. Struktur desain tetap ditampilkan
 * dengan keadaan kosong yang jujur.
 */

const meta = { title: 'Riwayat Rank' };

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const head = el('header', { class: 'fr-head' }, [
    el('div', {}, [
      el('h1', { text: 'Riwayat Rank' }),
      el('p', { text: 'Lihat perjalanan rank kamu dari season ke season' }),
    ]),
  ]);

  const railItems: [string, string, string | null, boolean][] = [
    ['home', 'Beranda', '/app', false],
    ['bars', 'Statistik', null, false],
    ['trophy', 'Riwayat Rank', null, true],
    ['star', 'Prestasi', '/profile', false],
    ['image', 'Galeri', null, false],
    ['gear', 'Pengaturan', '/settings', false],
  ];
  const rail = el('nav', { class: 'rh-rail', attrs: { 'aria-label': 'Menu' } });

  for (const [ic, label, href, on] of railItems) {
    const tag = href ? 'a' : 'button';
    const node = el(tag, {
      class: `rh-it${on ? ' on' : ''}`,
      attrs: href
        ? { href }
        : { type: 'button', disabled: true, title: 'Belum tersedia' },
    });
    node.innerHTML = `${icon(ic)}<span>${label}</span>`;
    rail.append(node);
  }

  const summary = el('section', { class: 'rh-sum' });
  const big = el('span', { class: 'rh-big' });
  big.innerHTML = art.trophy ?? '';
  const best = el('div', { class: 'rh-best' });
  best.innerHTML = `<small>Rank Tertinggi</small><b>Belum tersedia</b>`;
  const total = el('div', { class: 'rh-total' });
  total.innerHTML = `${icon('cal')}<div><small>Total Season</small><b>—</b><em>Riwayat rank belum tersedia</em></div>`;
  summary.append(big, best, total);

  const tabs = el('nav', { class: 'rh-tabs', attrs: { 'aria-label': 'Urutan season' } });
  tabs.innerHTML = `<button class="rh-tab on" type="button" disabled>${icon('grid')}Semua Season</button><button class="rh-tab" type="button" disabled>${icon('star')}Season Terbaru</button><button class="rh-tab" type="button" disabled>${icon('history')}Season Tertua</button>`;

  const panel = el('section', { class: 'rh-panel' });
  const prev = el('button', { class: 'rh-arr l', attrs: { type: 'button', 'aria-label': 'Sebelumnya', disabled: true }, html: icon('chevl') });
  const cards = el('div', { class: 'rh-cards', attrs: { id: 'rh-cards' } }, [
    el('p', {
      class: 'empty',
      text: 'Belum ada riwayat rank. Season dan peringkat akan muncul di sini setelah sistem Rank tersedia.',
    }),
  ]);
  const next = el('button', { class: 'rh-arr r', attrs: { type: 'button', 'aria-label': 'Berikutnya', disabled: true }, html: icon('chevron') });
  panel.append(prev, cards, next);

  const main = el('div', { class: 'rh-main' }, [summary, tabs, panel]);
  const body = el('div', { class: 'rh-body' }, [rail, main]);
  const content = el('section', { class: 'content rhist' }, [head, body]);

  renderAppLayout(ctx, { active: 'rankHistory', title: 'Riwayat Rank', content });
}

export { meta, render };
