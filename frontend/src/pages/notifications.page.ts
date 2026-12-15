import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { showToast } from '../components/toast';
import { renderAppLayout } from '../layouts/appLayout';
import { socialService } from '../services/social.service';
import { notificationIndicatorsStore } from '../stores/notificationIndicators.store';
import type { NotificationItem } from '../types/social';
import { el, formatDate } from '../utils/dom';

const meta = { title: 'Notifikasi' };

const PER_PAGE = 4;
const TABS = [
  { key: 'grid', label: 'Semua' },
  { key: 'giftl', label: 'Event' },
  { key: 'star', label: 'Sistem' },
];

/** 1 = Event, 2 = Sistem. Kabar event hanya yang benar-benar bertema event. */
function categoryOf(kind: string): 1 | 2 {
  return kind.includes('event') || kind.includes('gift') ? 1 : 2;
}

/** Ilustrasi baris dari aset desain, dipilih menurut jenis notifikasi nyata. */
function artFor(kind: string): string {
  if (kind.includes('friend') || kind.includes('follow') || kind.includes('request')) {
    return art.friends ?? '';
  }
  if (kind.includes('quest') || kind.includes('achievement') || kind.includes('reward')) {
    return art.okc ?? '';
  }
  if (kind.includes('league') || kind.includes('rank') || kind.includes('trophy')) {
    return art.trophy ?? '';
  }
  if (categoryOf(kind) === 1) {
    return (art.gift ?? '').replace('<svg', '<svg style="--g1:#ef4b4b;--g2:#ff7a7a"');
  }
  return art.info ?? '';
}

function preview(body: string): string {
  const text = body.replace(/\s+/g, ' ').trim();
  return text.length > 110 ? `${text.slice(0, 107)}…` : text;
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  let disposed = false;
  ctx.onCleanup(() => {
    disposed = true;
    window.clearTimeout(askTimer);
  });

  let items: NotificationItem[] = [];
  let loading = true;
  let error: string | null = null;
  let tab = 0;
  let page = 0;
  let openId: string | null = null;
  let askDelete = false;
  let askTimer = 0;

  const view = (): NotificationItem[] =>
    tab === 0 ? items : items.filter((item) => categoryOf(item.kind) === tab);

  const pageCount = (): number => Math.max(1, Math.ceil(view().length / PER_PAGE));

  /* ---------- Kerangka halaman ---------- */
  const bell = el('span', { class: 'nt-bell', html: art.bellg ?? '' });

  const head = el('header', { class: 'fr-head nt-head' }, [
    bell,
    el('div', {}, [
      el('h1', { text: 'Notifikasi' }),
      el('p', { text: 'Pantau semua informasi terbaru dari Lentera.' }),
    ]),
  ]);

  const tabs = el('nav', {
    class: 'tabs nt-tabs',
    attrs: { 'aria-label': 'Kategori notifikasi' },
  });

  const clear = el('button', {
    class: 'nt-clear',
    attrs: { type: 'button', 'aria-label': 'Hapus semua notifikasi yang sudah dibaca' },
  });
  clear.innerHTML = `${icon('trash')}<span>Hapus Semua</span>`;

  const markAll = el('button', {
    class: 'nt-clear',
    attrs: { type: 'button', 'aria-label': 'Tandai semua notifikasi dibaca' },
  });
  markAll.innerHTML = `${icon('okc')}<span>Tandai Dibaca</span>`;

  const bar = el('div', { class: 'nt-bar' }, [tabs, el('div', { style: { display: 'flex', gap: '0.5rem' } }, [markAll, clear])]);
  const list = el('section', { class: 'nt-list', attrs: { id: 'nt-list' } });
  const pager = el('nav', { class: 'nt-pg', attrs: { 'aria-label': 'Halaman notifikasi' } });

  const content = el('section', { class: 'content notif' }, [head, bar, list, pager]);

  renderAppLayout(ctx, { active: 'notifications', title: 'Notifikasi', content });

  /* ---------- Tindakan ---------- */
  const unreadCount = (): number => items.filter((item) => !item.read).length;
  const readCount = (): number => items.filter((item) => item.read).length;

  const refreshIndicators = (): void => {
    void notificationIndicatorsStore.refresh();
  };

  const markRead = async (item: NotificationItem): Promise<void> => {
    try {
      await socialService.markNotificationsRead(item.id);
      refreshIndicators();
      await load();
    } catch (failure) {
      showToast(
        failure instanceof Error ? failure.message : 'Notifikasi gagal ditandai.',
        'error',
      );
    }
  };

  clear.addEventListener('click', () => {
    if (!askDelete) {
      askDelete = true;
      window.clearTimeout(askTimer);
      askTimer = window.setTimeout(() => {
        askDelete = false;
        paint();
      }, 3000);
      paint();
      return;
    }

    window.clearTimeout(askTimer);
    askDelete = false;
    clear.disabled = true;

    void socialService
      .deleteReadNotifications()
      .then((deleted) => {
        showToast(
          deleted > 0
            ? `${deleted} notifikasi dibaca dihapus.`
            : 'Tidak ada notifikasi dibaca untuk dihapus.',
          deleted > 0 ? 'success' : 'default',
        );
        refreshIndicators();
        void load();
      })
      .catch((failure: unknown) => {
        clear.disabled = false;
        showToast(
          failure instanceof Error ? failure.message : 'Notifikasi gagal dihapus.',
          'error',
        );
        paint();
      });
  });

  markAll.addEventListener('click', () => {
    if (markAll.disabled) return;
    markAll.disabled = true;
    void socialService
      .markNotificationsRead()
      .then(() => {
        showToast('Semua notifikasi ditandai dibaca.', 'success');
        refreshIndicators();
        void load();
      })
      .catch((failure: unknown) => {
        markAll.disabled = false;
        showToast(
          failure instanceof Error ? failure.message : 'Notifikasi gagal ditandai.',
          'error',
        );
      });
  });

  /* ---------- Baris notifikasi ---------- */
  const row = (item: NotificationItem): HTMLElement => {
    const open = item.id === openId;

    const iconBox = el('span', { class: 'nt-ic' });
    iconBox.innerHTML = artFor(item.kind);

    const title = el('b', { text: item.title });
    if (!item.read) title.append(el('span', { class: 'sr', text: ' (belum dibaca)' }));

    const text = el('div', { class: 'nt-tx' }, [title]);
    if (item.body) text.append(el('p', { text: preview(item.body) }));
    text.append(
      el('small', {}, [el('span', { html: icon('clock') }), formatDate(item.createdAt)]),
    );

    const detail = el('button', {
      class: 'nt-btn',
      attrs: { type: 'button', 'aria-expanded': String(open) },
    });
    detail.innerHTML = `${open ? 'Tutup' : 'Lihat Detail'} ${icon('chevron')}`;
    detail.addEventListener('click', () => {
      if (openId === item.id) {
        openId = null;
        paint();
        return;
      }
      openId = item.id;
      if (item.read) {
        paint();
        return;
      }
      void markRead(item);
    });

    const article = el(
      'article',
      { class: `nt-item${item.read ? '' : ' unread'}${open ? ' open' : ''}` },
      [iconBox, text, detail],
    );
    if (item.body) article.append(el('p', { class: 'nt-more', text: item.body }));
    return article;
  };

  /* ---------- Render ulang ---------- */
  const paint = (): void => {
    page = Math.max(0, Math.min(page, pageCount() - 1));

    tabs.replaceChildren(
      ...TABS.map((entry, index) => {
        const button = el('button', {
          class: `tab${index === tab ? ' on' : ''}`,
          attrs: { type: 'button', 'aria-pressed': String(index === tab) },
        });
        button.innerHTML = `${icon(entry.key)}${entry.label}`;
        button.addEventListener('click', () => {
          if (tab === index) return;
          tab = index;
          page = 0;
          openId = null;
          paint();
        });
        return button;
      }),
    );

    clear.classList.toggle('ask', askDelete);
    const clearLabel = clear.querySelector('span');
    if (clearLabel) clearLabel.textContent = askDelete ? 'Yakin hapus?' : 'Hapus Semua';
    clear.disabled = !askDelete && readCount() === 0;
    markAll.disabled = unreadCount() === 0;

    if (error) {
      const retry = el('button', { class: 'btn', attrs: { type: 'button' }, text: 'Coba lagi' });
      retry.addEventListener('click', () => void load());
      list.replaceChildren(
        el('div', { class: 'nt-empty' }, [
          el('span', { html: art.bellg ?? '' }),
          el('b', { text: 'Notifikasi gagal dimuat' }),
          el('small', { text: error }),
          retry,
        ]),
      );
      pager.replaceChildren();
      return;
    }

    if (loading) {
      list.replaceChildren(
        el('div', { class: 'nt-empty' }, [
          el('span', { html: art.bellg ?? '' }),
          el('b', { text: 'Memuat notifikasi…' }),
        ]),
      );
      pager.replaceChildren();
      return;
    }

    const visible = view().slice(page * PER_PAGE, page * PER_PAGE + PER_PAGE);

    if (visible.length === 0) {
      list.replaceChildren(
        el('div', { class: 'nt-empty' }, [
          el('span', { html: art.bellg ?? '' }),
          el('b', { text: 'Belum ada notifikasi' }),
          el('small', {
            text:
              tab === 1
                ? 'Belum ada kabar event. Informasi event akan muncul di sini.'
                : 'Informasi terbaru dari Lentera akan muncul di sini.',
          }),
        ]),
      );
    } else {
      list.replaceChildren(...visible.map(row));
    }

    const prev = el('button', {
      class: 'nt-pb',
      attrs: { type: 'button', 'aria-label': 'Halaman sebelumnya' },
    });
    prev.innerHTML = icon('chevl');
    prev.disabled = page === 0;
    prev.addEventListener('click', () => {
      page = Math.max(0, page - 1);
      openId = null;
      paint();
    });

    const next = el('button', {
      class: 'nt-pb',
      attrs: { type: 'button', 'aria-label': 'Halaman berikutnya' },
    });
    next.innerHTML = icon('chevron');
    next.disabled = page >= pageCount() - 1;
    next.addEventListener('click', () => {
      page = Math.min(pageCount() - 1, page + 1);
      openId = null;
      paint();
    });

    pager.replaceChildren(
      prev,
      el('b', { class: 'nt-cur', text: String(page + 1) }),
      el('span', { text: `/ ${pageCount()}` }),
      next,
    );
  };

  /* ---------- Data notifikasi nyata ---------- */
  const load = async (): Promise<void> => {
    loading = true;
    error = null;
    paint();

    try {
      const payload = await socialService.getNotifications();
      if (disposed) return;
      items = payload.items;
      loading = false;
      if (openId && !items.some((item) => item.id === openId)) openId = null;
      paint();
    } catch (failure) {
      if (disposed) return;
      loading = false;
      error = failure instanceof Error ? failure.message : 'Periksa koneksi lalu coba lagi.';
      paint();
    }
  };

  paint();
  void load();
}

export { meta, render };
