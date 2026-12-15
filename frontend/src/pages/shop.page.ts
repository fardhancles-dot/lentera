import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { Mascot } from '../components/designMascot';
import { showToast } from '../components/toast';
import { renderAppLayout } from '../layouts/appLayout';
import { rewardsStore } from '../stores/rewards.store';
import { sessionStore } from '../stores/session.store';
import type { ShopItem } from '../types/rewards';
import { el, formatNumber } from '../utils/dom';

const meta = { title: 'Toko' };

/** Tab kategori persis seperti halaman Toko di folder desain. */
const CATEGORIES = ['Semua Item', 'Skin Karakter', 'Frame Avatar', 'Item Pendukung', 'Paket Spesial'];
const CATEGORY_ICONS = ['star', 'shirt', 'frame', 'flask', 'giftl'];

/**
 * Katalog nyata saat ini hanya berisi dua jenis item (potion nyawa dan perisai
 * streak). Keduanya tampil di kategori "Item Pendukung"; kategori desain yang
 * belum punya produk menampilkan keadaan kosong, bukan barang palsu.
 */
const CATEGORY_BY_CATEGORY: Record<ShopItem['category'], number> = {
  support: 3,
  skin: 1,
  frame: 2,
  special: 4,
};

/** Ilustrasi & palet thumb dari desain, dipilih menurut jenis item nyata. */
const LOOK_BY_KIND: Record<ShopItem['kind'], { artKey: string; t1: string; t2: string }> = {
  heart_potion: { artKey: 'potion', t1: '#e3f2ff', t2: '#bfe0ff' },
  streak_freeze: { artKey: 'okbadge', t1: '#dff8cc', t2: '#b7ecb0' },
  hint_reveal: { artKey: 'bulb', t1: '#fff4c2', t2: '#ffe27a' },
  heart_shield: { artKey: 'shield', t1: '#e6ffd8', t2: '#b8ef9a' },
};

function itemCard(item: ShopItem, onBuy: (item: ShopItem) => Promise<void>): HTMLElement {
  const look = LOOK_BY_KIND[item.kind];
  const full = item.owned >= item.maxStack;
  const currencyName = item.currency === 'diamonds' ? 'Diamond' : 'Koin';
  const priceValue = item.currency === 'diamonds' ? item.priceDiamonds : item.priceCoins;
  const label = full ? 'Stok penuh' : item.canBuy ? 'Beli' : `${currencyName} kurang`;

  const thumb = el('span', { class: 'thumb' });
  thumb.style.setProperty('--t1', look.t1);
  thumb.style.setProperty('--t2', look.t2);
  thumb.innerHTML = art[look.artKey] ?? '';

  const price = el('span', { class: 'price' });
  price.innerHTML = item.currency === 'diamonds' ? (art.diamond ?? '') : (art.coin ?? '');
  price.append(el('b', { text: formatNumber(priceValue) }));

  const buy = el('button', { class: 'btn', attrs: { type: 'button' } });
  const paintLabel = (text: string) => {
    buy.innerHTML = text;
    buy.append(el('span', { html: icon('arrow') }));
  };
  paintLabel(label);
  buy.disabled = full || !item.canBuy;

  buy.addEventListener('click', () => {
    if (buy.disabled) return;
    buy.disabled = true;
    paintLabel('Membeli…');
    void onBuy(item).catch(() => {
      buy.disabled = false;
      paintLabel(label);
    });
  });

  return el(
    'article',
    {
      class: 'item',
      attrs: {
        'aria-label': `${item.name}. ${item.description} Harga ${formatNumber(priceValue)} ${currencyName}. Dimiliki ${item.owned} dari ${item.maxStack}.`,
      },
    },
    [
      thumb,
      el('div', { class: 'it-tx' }, [
        el('b', { text: item.name }),
        el('p', { text: item.description }),
      ]),
      el('div', { class: 'it-buy' }, [price, buy]),
    ],
  );
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  let disposed = false;
  ctx.onCleanup(() => {
    disposed = true;
  });

  let activeCategory = 0;

  /* ---------- Hero (markup desain) ---------- */
  const hello = el('span', { class: 'hello ic' });
  hello.innerHTML = `${icon('store')}Toko`;

  const coinCard = el('div', { class: 'coin-card' });
  coinCard.innerHTML = `${art.coin ?? ''}<div class="cc-n"><small>Koin Kamu</small><b>—</b></div><i class="cc-sep"></i>${icon('info')}<span>Kumpulkan koin dari belajar,<br>menyelesaikan misi, dan bermain!</span>`;
  const coinValue = coinCard.querySelector<HTMLElement>('.cc-n b');
  if (!coinValue) return;

  const sub = el('p', { class: 'sub' });
  sub.innerHTML =
    'Kumpulkan koin dan tukarkan dengan berbagai<br>item menarik untuk mendukung petualanganmu!';

  const mascotWrap = el('span', { html: Mascot('shop') });

  const hero = el('section', { class: 'hero st-hero' }, [
    hello,
    el('h1', { class: 'name', text: 'Toko Lentera SiKiko' }),
    sub,
    coinCard,
    mascotWrap.firstElementChild ?? el('span'),
  ]);

  /* ---------- Tab kategori ---------- */
  const tabs = el('nav', { class: 'tabs', attrs: { 'aria-label': 'Kategori item' } });
  const grid = el('section', { class: 'store-items', attrs: { id: 'store-items' } });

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

  const content = el('section', { class: 'content store' }, [hero, tabs, grid]);

  renderAppLayout(ctx, { active: 'shop', title: 'Toko', content });

  /* ---------- Data toko nyata ---------- */
  const buy = async (item: ShopItem): Promise<void> => {
    try {
      const result = await rewardsStore.purchase(item.id);
      if (disposed) return;
      showToast(
        `${item.name} dibeli dan masuk ke Tas. Sisa ${
          result.currency === 'diamonds'
            ? `${formatNumber(result.diamondBalance)} Diamond`
            : `${formatNumber(result.coinBalance)} Koin`
        }.`,
        'success',
      );
      paintGrid();
    } catch (error) {
      if (!disposed) {
        showToast(error instanceof Error ? error.message : 'Pembelian gagal.', 'error');
      }
      throw error;
    }
  };

  const paintGrid = (): void => {
    const state = rewardsStore.getState();

    if (state.shop) coinValue.textContent = formatNumber(state.shop.coins);

    if (state.shopStatus === 'error') {
      grid.replaceChildren(
        el('p', {
          class: 'empty',
          text: `${state.shopError ?? 'Toko gagal dimuat.'} Tekan untuk coba lagi.`,
        }),
      );
      grid.firstElementChild?.addEventListener('click', () => void load());
      return;
    }

    if (!state.shop) {
      grid.replaceChildren(el('p', { class: 'empty', text: 'Memuat toko…' }));
      return;
    }

    const visible = state.shop.items.filter(
      (item) => activeCategory === 0 || CATEGORY_BY_CATEGORY[item.category] === activeCategory,
    );

    if (visible.length === 0) {
      grid.replaceChildren(
        el('p', {
          class: 'empty',
          text:
            activeCategory === 0
              ? 'Toko sedang kosong. Kembali lagi nanti untuk melihat item baru.'
              : 'Belum ada item di kategori ini.',
        }),
      );
      return;
    }

    grid.replaceChildren(...visible.map((item) => itemCard(item, buy)));
  };

  const load = async (): Promise<void> => {
    grid.replaceChildren(el('p', { class: 'empty', text: 'Memuat toko…' }));
    await rewardsStore.loadShop(true);
    if (disposed) return;
    paintGrid();
  };

  tabs.replaceChildren(...tabButtons.map(({ button }) => button));
  paintTabs();
  paintGrid();
  void load();
}

export { meta, render };
