import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { Mascot } from '../components/designMascot';
import { showToast } from '../components/toast';
import { renderAppLayout } from '../layouts/appLayout';
import { rewardsStore } from '../stores/rewards.store';
import { sessionStore } from '../stores/session.store';
import type { Inventory, InventoryItem } from '../types/rewards';
import { el, formatNumber } from '../utils/dom';

const meta = { title: 'Tas' };

/** Tab kategori & ikon dari halaman Tas di folder desain. */
const CATEGORIES = ['Semua Item', 'Skin Karakter', 'Frame Avatar', 'Item Pendukung', 'Paket Spesial'];
const CATEGORY_ICONS = ['bag', 'shirt', 'frame', 'flask', 'giftl'];

/** Item nyata (potion nyawa & perisai streak) berada di kategori "Item Pendukung". */
const CATEGORY_BY_CATEGORY: Record<InventoryItem['category'], number> = {
  support: 3,
  skin: 1,
  frame: 2,
  special: 4,
};

const LOOK_BY_KIND: Record<
  InventoryItem['kind'],
  { artKey: string; tag: string; halo: string; tg: string; tc: string }
> = {
  heart_potion: {
    artKey: 'potion',
    tag: 'Item',
    halo: '#c4e2ff',
    tg: '#d8ecff',
    tc: '#1d5fa8',
  },
  streak_freeze: {
    artKey: 'okbadge',
    tag: 'Item',
    halo: '#c4f5a4',
    tg: '#d7f3bf',
    tc: '#2f7a10',
  },
  hint_reveal: {
    artKey: 'bulb',
    tag: 'Bantuan',
    halo: '#ffe9a6',
    tg: '#fff3c4',
    tc: '#8a6400',
  },
  heart_shield: {
    artKey: 'shield',
    tag: 'Pelindung',
    halo: '#c9f7b4',
    tg: '#dcf8cc',
    tc: '#2f7a10',
  },
};

function itemCard(
  item: InventoryItem,
  activeFreezes: number,
  onUse: (item: InventoryItem) => Promise<void>,
): HTMLElement {
  const look = LOOK_BY_KIND[item.kind];
  const freezeFull = item.kind === 'streak_freeze' && activeFreezes >= 2;
  const gameplayOnly = item.kind === 'hint_reveal' || item.kind === 'heart_shield';
  const label = gameplayOnly
    ? 'Pakai saat bermain'
    : freezeFull
      ? 'Maksimal'
      : item.kind === 'heart_potion'
        ? 'Gunakan'
        : 'Aktifkan';

  const thumb = el('span', { class: 'bg-th', html: art[look.artKey] ?? '' });

  const tag = el('span', { class: 'tag', text: look.tag });
  tag.style.setProperty('--tg', look.tg);
  tag.style.setProperty('--tc', look.tc);

  const use = el('button', { class: 'btn', attrs: { type: 'button' } });
  use.textContent = label;
  use.disabled = item.quantity <= 0 || freezeFull || gameplayOnly;
  if (gameplayOnly) {
    use.setAttribute(
      'title',
      'Pasang item ini ke slot bantuan saat bermain, lalu gunakan dari sana.',
    );
  }

  use.addEventListener('click', () => {
    if (use.disabled) return;
    use.disabled = true;
    use.textContent = 'Menggunakan…';
    void onUse(item).catch(() => {
      use.disabled = false;
      use.textContent = label;
    });
  });

  const detail = el('button', { class: 'btn btn-ghost', attrs: { type: 'button' }, text: 'Detail' });
  detail.addEventListener('click', () => {
    showToast(
      `${item.name} · ${item.quantity} dari ${item.maxStack} di tas. ${item.description}`,
      'default',
    );
  });

  const card = el(
    'article',
    {
      class: 'bg-card',
      attrs: {
        'aria-label': `${item.name}. ${item.description} Jumlah ${item.quantity} dari ${item.maxStack}.`,
      },
    },
    [
      tag,
      thumb,
      el('div', { class: 'bg-tx' }, [
        el('b', { text: item.name }),
        el('p', { text: item.description }),
      ]),
      el('div', { class: 'bg-act' }, [use, detail]),
    ],
  );
  card.style.setProperty('--halo', look.halo);
  return card;
}

/** Kartu ajakan ke toko, sama seperti komponen Bag.ts di folder desain. */
function moreCard(ctx: Parameters<PageModule['render']>[0]): HTMLElement {
  const button = el('a', { class: 'btn', attrs: { href: '/shop' } });
  button.innerHTML = `${icon('cart')}Pergi ke Toko ${icon('arrow')}`;

  const card = el('article', { class: 'bg-card bg-more' }, [
    el('span', { html: art.backpack ?? '' }),
    el('p', { html: 'Masih banyak item menarik<br>lainnya di toko!' }),
    button,
  ]);
  void ctx;
  return card;
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  let disposed = false;
  ctx.onCleanup(() => {
    disposed = true;
  });

  let activeCategory = 0;

  /* ---------- Hero ---------- */
  const mascotWrap = el('span', { html: Mascot('peek') });
  const hero = el('section', { class: 'hero bag-hero' }, [
    el('span', { class: 'hello plain', text: 'Tas' }),
    el('h1', { class: 'name', text: 'Tas Saya' }),
    el('p', { class: 'sub', text: 'Kelola item yang kamu miliki di sini!' }),
    mascotWrap.firstElementChild ?? el('span'),
  ]);

  /* ---------- Tab + grid ---------- */
  const tabs = el('nav', { class: 'tabs', attrs: { 'aria-label': 'Kategori tas' } });
  const grid = el('section', { class: 'bag-grid', attrs: { id: 'bag-grid' } });

  const tabButtons = CATEGORIES.map((label, index) => {
    const button = el('button', { class: 'tab', attrs: { type: 'button' } });
    button.innerHTML = `${icon(CATEGORY_ICONS[index]!, index ? 'ico' : 'ico fill')}${label}`;
    button.addEventListener('click', () => {
      if (activeCategory === index) return;
      activeCategory = index;
      paintTabs();
      paintGrid();
    });
    return { index, button };
  });

  const paintTabs = (): void => {
    for (const { index, button } of tabButtons) {
      const on = index === activeCategory;
      button.classList.toggle('on', on);
      button.setAttribute('aria-pressed', String(on));
    }
  };

  const content = el('section', { class: 'content bag' }, [
    hero,
    el('div', { class: 'bag-main' }, [tabs, grid]),
  ]);

  renderAppLayout(ctx, { active: 'inventory', title: 'Tas', content });

  /* ---------- Data tas nyata ---------- */
  const use = async (item: InventoryItem): Promise<void> => {
    try {
      const result = await rewardsStore.useItem(item.id);
      if (disposed) return;
      if (result.effect === 'hearts') {
        showToast(`${formatNumber(result.restored)} Hearts dipulihkan.`, 'success');
      } else {
        showToast(`Perisai Streak aktif. Total perisai: ${result.freezes}.`, 'success');
      }
      paintGrid();
    } catch (error) {
      if (!disposed) {
        showToast(error instanceof Error ? error.message : 'Item gagal digunakan.', 'error');
      }
      throw error;
    }
  };

  const paintGrid = (): void => {
    const state = rewardsStore.getState();

    if (state.inventoryStatus === 'error') {
      grid.replaceChildren(
        el('p', {
          class: 'empty',
          text: `${state.inventoryError ?? 'Tas gagal dimuat.'} Tekan untuk coba lagi.`,
        }),
      );
      grid.firstElementChild?.addEventListener('click', () => void load());
      return;
    }

    if (!state.inventory) {
      grid.replaceChildren(el('p', { class: 'empty', text: 'Memuat tas…' }));
      return;
    }

    const inventory: Inventory = state.inventory;
    const visible = inventory.items.filter(
      (item) => activeCategory === 0 || CATEGORY_BY_CATEGORY[item.category] === activeCategory,
    );

    if (visible.length === 0) {
      grid.replaceChildren(
        el('p', {
          class: 'empty',
          text:
            activeCategory === 0
              ? 'Tas kamu masih kosong. Kunjungi Toko untuk mendapatkan item pertama.'
              : 'Belum ada item di kategori ini.',
        }),
      );
      if (activeCategory === 0) grid.append(moreCard(ctx));
      return;
    }

    const cards = visible.map((item) => itemCard(item, inventory.streakFreezes, use));
    grid.replaceChildren(...cards);
    if (activeCategory === 0) grid.append(moreCard(ctx));
  };

  const load = async (): Promise<void> => {
    grid.replaceChildren(el('p', { class: 'empty', text: 'Memuat tas…' }));
    await rewardsStore.loadInventory(true);
    if (disposed) return;
    paintGrid();
  };

  tabs.replaceChildren(...tabButtons.map(({ button }) => button));
  paintTabs();
  paintGrid();
  void load();
}

export { meta, render };
