import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { MINI_L, MINI_M, RankDefs } from '../components/designRank';
import { renderAppLayout } from '../layouts/appLayout';
import { el } from '../utils/dom';

/**
 * Hadiah Rank — desain `Rewards.ts`. Sistem rank/season belum ada di backend,
 * jadi semua tier ditampilkan terkunci dan tidak ada hadiah yang bisa diklaim.
 */

const meta = { title: 'Hadiah Rank' };

interface RewardItem {
  k: string;
  c: string;
  n: string;
  d: string;
}

const KOIN = 'Mata uang untuk membeli item di Toko.';
const DIAM = 'Mata uang premium untuk item spesial.';
const hrI = (k: string, c: string, n: string, d: string): RewardItem => ({ k, c, n, d });

const CARD = hrI('card', '1', 'Kartu Pelindung Rank', 'Aktif otomatis setelah diperoleh, berlaku 7 hari. Mencegah kamu kehilangan rank 1 kali.');

const HR_TIERS = [
  {
    n: 'Bronze',
    emb: () => art.bronze ?? '',
    items: [hrI('coin', '500', 'Koin', KOIN), hrI('potion', '1', 'Potion XP', 'Tambah XP untuk naik level lebih cepat!')],
    season: [hrI('coin', '1.000', 'Koin', KOIN), hrI('heart', '3', 'Hati', 'Tambahan kesempatan belajar.')],
  },
  {
    n: 'Silver',
    emb: () => art.silvers ?? '',
    items: [hrI('coin', '1.000', 'Koin', KOIN), hrI('gem', '5', 'Diamond', DIAM)],
    season: [hrI('coin', '2.500', 'Koin', KOIN), hrI('gem', '10', 'Diamond', DIAM)],
  },
  {
    n: 'Gold',
    emb: () => art.golds ?? '',
    items: [hrI('gem', '10', 'Diamond', DIAM), hrI('frame', '1', 'Frame Petualang', 'Hiasi profilmu dengan frame spesial!')],
    season: [hrI('gem', '20', 'Diamond', DIAM), hrI('frame', '1', 'Frame Petualang', 'Hiasi profilmu dengan frame spesial!')],
  },
  {
    n: 'Master',
    emb: () => MINI_M,
    items: [hrI('skin', '1', 'Skin SiKiko Ranger', 'Ubah tampilan SiKiko menjadi lebih keren!'), hrI('medal', '1', 'Medali Prestasi', 'Tunjukkan prestasimu dengan medali ini!'), hrI('gem', '25', 'Diamond', DIAM)],
    season: [hrI('skin', '1', 'Skin SiKiko Ranger', 'Ubah tampilan SiKiko menjadi lebih keren!'), hrI('gem', '50', 'Diamond', DIAM), hrI('medal', '1', 'Medali Prestasi', 'Tunjukkan prestasimu dengan medali ini!')],
  },
  {
    n: 'Legend',
    emb: () => MINI_L,
    items: [hrI('chestg', '2', 'Paket Hadiah Spesial', 'Dapatkan item menarik secara acak!'), hrI('gem', '50', 'Diamond', DIAM), hrI('star', '100', 'Bintang Legend', 'Lencana bintang khusus rank Legend.')],
    season: [hrI('chestg', '3', 'Paket Hadiah Spesial', 'Dapatkan item menarik secara acak!'), hrI('gem', '100', 'Diamond', DIAM), hrI('crown', '1', 'Gelar Legend', 'Gelar eksklusif untuk pemain Legend.')],
  },
];

function render(ctx: Parameters<PageModule['render']>[0]): void {
  let hrTab = 0;

  const head = el('header', { class: 'fr-head' }, [
    el('div', {}, [
      el('h1', { text: 'Hadiah Rank' }),
      el('p', { text: 'Capai tier untuk mengklaim hadiahnya!' }),
    ]),
  ]);

  const seasonBadge = el('div', { class: 'hr-season' });
  seasonBadge.innerHTML = `${art.crown}<b>Season —</b>`;

  const tabRank = el('button', { class: 'hr-tab on', attrs: { type: 'button', 'data-hrtab': '0' } });
  tabRank.innerHTML = `Hadiah Rank${icon('chevron')}`;
  const tabSeason = el('button', { class: 'hr-tab', attrs: { type: 'button', 'data-hrtab': '1' } });
  tabSeason.innerHTML = `Hadiah Season${icon('chevron')}`;
  const side = el('nav', { class: 'hr-side', attrs: { 'aria-label': 'Jenis hadiah' } }, [seasonBadge, tabRank, tabSeason]);

  const main = el('section', { class: 'hr-main', attrs: { id: 'hr-main' } });

  const rw = (i: RewardItem): HTMLElement => {
    const span = el('span', { class: 'rw', attrs: { tabindex: '0' } });
    span.innerHTML = `<span class="rw-ic">${art[i.k] ?? ''}</span><i class="rw-c">${i.c}</i><span class="tip"><b>${i.n}</b>${i.d}</span>`;
    return span;
  };

  const paintTiers = (): void => {
    main.replaceChildren(
      ...HR_TIERS.map((tier) => {
        const card = el('div', { class: 'tier locked' });
        const headRow = el('div', { class: 'tier-head' });
        const emb = el('span', { class: 'tier-emb', html: tier.emb() });
        headRow.append(emb, el('b', { text: tier.n }));
        const line = el('div', { class: 'tier-line' });
        line.innerHTML = `<i class="tier-node">${icon('lock')}</i>`;
        const body = el('div', { class: 'tier-card' });
        body.append(el('small', { text: hrTab ? 'Hadiah Akhir Season' : 'Hadiah Naik Tier' }));
        const grid = el('div', { class: 'rw-grid' });
        for (const item of hrTab ? tier.season : tier.items) grid.append(rw(item));
        const foot = el('div', { class: 'tier-foot' });
        if (hrTab) {
          foot.append(el('div', { class: 'tf-lock', html: `${icon('lock')}<span>Hadiah akhir season belum tersedia.</span>` }));
        } else {
          foot.append(
            el('div', { class: 'tf-lock', html: `${icon('lock')}<span>Sistem Rank belum tersedia.</span>` }),
            rw(CARD),
          );
        }
        body.append(grid, foot);
        card.append(headRow, line, body);
        return card;
      }),
    );
  };

  tabRank.addEventListener('click', () => {
    hrTab = 0;
    tabRank.classList.add('on');
    tabSeason.classList.remove('on');
    paintTiers();
  });
  tabSeason.addEventListener('click', () => {
    hrTab = 1;
    tabSeason.classList.add('on');
    tabRank.classList.remove('on');
    paintTiers();
  });
  paintTiers();

  const defs = el('div', { attrs: { 'aria-hidden': 'true' } });
  defs.style.display = 'none';
  defs.innerHTML = RankDefs;

  const note = el('p', {
    class: 'hr-note',
    text: 'Sistem Rank dan Season belum tersedia. Hadiah di atas adalah pratinjau desain dan belum dapat diklaim.',
  });

  const content = el('section', { class: 'content hadiah' }, [head, defs, el('div', { class: 'hr-body' }, [side, main]), note]);
  renderAppLayout(ctx, { active: 'rankRewards', title: 'Hadiah Rank', content });
}

export { meta, render };
