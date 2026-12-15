import type { RouteContext } from '../app/router';
import { avatar } from '../components/avatar';
import { art as designArt, icon as designIcon } from '../components/designArt';
import { face } from '../components/designMascot';
import { applyGlobalBackground } from '../components/globalBackground';
import { createNotificationDot } from '../components/notificationDot';
import { showToast } from '../components/toast';
import { contentService } from '../services/content.service';
import {
  notificationIndicatorsStore,
  type NotificationIndicatorsState,
} from '../stores/notificationIndicators.store';
import { playerStore, type PlayerStoreState } from '../stores/player.store';
import { sessionStore } from '../stores/session.store';
import { el, formatNumber, trapFocus } from '../utils/dom';
import { drawerIndicatorActive, indicatorActive } from '../utils/notificationIndicators';

export type NavKey =
  | 'home'
  | 'learn'
  | 'practice'
  | 'shop'
  | 'quests'
  | 'profile'
  | 'inventory'
  | 'withFriends'
  | 'leaderboard'
  | 'leaderboardXp'
  | 'ranked'
  | 'multiplayer'
  | 'wallet'
  | 'diamond'
  | 'friends'
  | 'inbox'
  | 'notifications'
  | 'developer'
  | 'settings'
  | 'followers';

interface NavItem {
  key: NavKey;
  href: string;
  label: string;
  shortLabel: string;
  icon: string;
}

/**
 * Urutan navigasi mengikuti desain: Beranda, Belajar, Latihan, Toko,
 * Misi, Profil, Tas, Teman, Leaderboard (papan XP), Lainnya.
 * Halaman Ranked, Multiplayer, dan With Friends belum punya sistem sehingga
 * tidak ditautkan dari menu.
 */
const NAV_ITEMS: NavItem[] = [
  { key: 'home', href: '/app', label: 'Beranda', shortLabel: 'Beranda', icon: 'home' },
  { key: 'learn', href: '/learn', label: 'Belajar', shortLabel: 'Belajar', icon: 'book' },
  { key: 'practice', href: '/practice', label: 'Latihan', shortLabel: 'Latihan', icon: 'play' },
  { key: 'shop', href: '/shop', label: 'Toko', shortLabel: 'Toko', icon: 'store' },
  { key: 'quests', href: '/quests', label: 'Misi', shortLabel: 'Misi', icon: 'flag' },
  { key: 'profile', href: '/profile', label: 'Profil', shortLabel: 'Profil', icon: 'user' },
  { key: 'inventory', href: '/inventory', label: 'Tas', shortLabel: 'Tas', icon: 'bag' },
  {
    key: 'withFriends',
    href: '/with-friends',
    label: 'With Friends',
    shortLabel: 'With Friends',
    icon: 'users',
  },
  {
    key: 'leaderboard',
    href: '/leaderboard/xp',
    label: 'Leaderboard',
    shortLabel: 'Leaderboard',
    icon: 'trophy',
  },
  { key: 'ranked', href: '/ranked', label: 'Ranked', shortLabel: 'Ranked', icon: 'trophy' },
  {
    key: 'multiplayer',
    href: '/multiplayer',
    label: 'Multiplayer',
    shortLabel: 'Multiplayer',
    icon: 'users',
  },
  { key: 'wallet', href: '/wallet', label: 'Wallet', shortLabel: 'Wallet', icon: 'bag' },
  { key: 'diamond', href: '/diamond', label: 'Coin & Diamond Shop', shortLabel: 'Diamond', icon: 'star' },
  { key: 'friends', href: '/friends', label: 'Teman', shortLabel: 'Teman', icon: 'users' },
  { key: 'inbox', href: '/inbox', label: 'Kotak Masuk', shortLabel: 'Kotak', icon: 'inbox' },
  {
    key: 'notifications',
    href: '/notifications',
    label: 'Notifikasi',
    shortLabel: 'Kabar',
    icon: 'bell',
  },
  {
    key: 'leaderboardXp',
    href: '/leaderboard/xp',
    label: 'Papan XP Mingguan',
    shortLabel: 'Papan XP',
    icon: 'star',
  },
  { key: 'settings', href: '/settings', label: 'Pengaturan', shortLabel: 'Atur', icon: 'gear' },
  { key: 'developer', href: '/admin', label: 'Admin Dashboard', shortLabel: 'Admin', icon: 'shield' },
];

const SIDEBAR_KEYS: readonly NavKey[] = [
  'home',
  'learn',
  'practice',
  'shop',
  'quests',
  'profile',
  'inventory',
  'friends',
  'leaderboard',
];

/**
 * Menu lama tanpa slot di desain baru tetap bisa diakses dari "Lainnya".
 * Teman TIDAK diganti With Friends: keduanya halaman dan sistem berbeda.
 */
const DRAWER_KEYS: readonly NavKey[] = [
  'quests',
  'friends',
  'wallet',
  'inbox',
  'notifications',
  'leaderboardXp',
  'settings',
];

/** Desain: Beranda, Belajar, Latihan, Toko, Profil. */
const MOBILE_NAV_KEYS: readonly NavKey[] = ['home', 'learn', 'practice', 'shop', 'profile'];

/** Nilai `data-page` yang dipakai CSS desain untuk memilih layout halaman. */
const PAGE_SLUG: Partial<Record<NavKey, string>> = {
  home: 'beranda',
  learn: 'belajar',
  practice: 'latihan',
  shop: 'toko',
  quests: 'misi',
  profile: 'profil',
  inventory: 'tas',
  withFriends: 'withfriends',
  leaderboard: 'leaderboard',
  notifications: 'notifikasi',
};

const itemFor = (key: NavKey): NavItem => NAV_ITEMS.find((item) => item.key === key)!;

function navLink(item: NavItem, active: NavKey): HTMLAnchorElement {
  const link = el('a', {
    class: 'nav-item',
    attrs: {
      href: item.href,
      'aria-current': item.key === active ? 'page' : null,
    },
  });
  link.dataset.navKey = item.key;

  const iconWrap = el('span', { class: 'dk-dot-host' });
  iconWrap.innerHTML = designIcon(item.icon);
  iconWrap.append(createNotificationDot().root);

  link.append(iconWrap, el('span', { text: item.label }));
  return link;
}

export interface AppLayoutOptions {
  active: NavKey;
  title: string;
  content: HTMLElement;
}

interface ResourceView {
  root: HTMLElement;
  paint: (state: PlayerStoreState) => void;
}

/** Kapsul koin/diamond/nyawa/streak dengan nilai asli dari playerStore. */
function resourceChips(rootClass: 'stats-d' | 'stats-m'): ResourceView {
  const coinValue = el('b', { text: '—' });
  const diamondValue = el('b', { text: '—' });
  const heartsValue = el('b', { text: '—' });
  const streakValue = el('b', { text: '—' });

  let lastHearts: number | null = null;
  let lastCoins: number | null = null;
  let lastDiamonds: number | null = null;
  let heartTimer = 0;
  let coinTimer = 0;
  let diamondTimer = 0;

  const buildPill = (
    kind: string,
    label: string,
    href: string,
    value: HTMLElement,
    plusHref: string | null,
    plusLabel: string,
  ): HTMLElement => {
    const pill = el('span', {
      class: `pill stat s-${kind}`,
      attrs: { title: label },
    });

    const valueLink = el('a', {
      class: 'dk-pill-value',
      attrs: { href, 'aria-label': label },
    });
    valueLink.innerHTML = designArt[kind] ?? '';
    valueLink.append(el('span', { class: 'sr', text: label }), value);
    pill.append(valueLink);

    if (plusHref) {
      const plus = el('a', {
        class: 'plus',
        attrs: { href: plusHref, 'aria-label': plusLabel, title: plusLabel },
      });
      plus.innerHTML = designIcon('plus');
      pill.append(plus);
    }

    return pill;
  };

  const coinPill = buildPill('coin', 'Koin', '/wallet', coinValue, '/diamond', 'Tambah Koin');
  const diamondPill = buildPill(
    'diamond',
    'Diamond',
    '/diamond',
    diamondValue,
    '/diamond',
    'Tambah Diamond',
  );
  const heartPill = buildPill('heart', 'Nyawa', '/wallet', heartsValue, '/wallet', 'Isi Nyawa');
  const streakPill = buildPill('flame', 'Streak', '/wallet', streakValue, null, '');

  const root = el(
    'div',
    { class: rootClass, attrs: { 'aria-label': 'Ringkasan progres' } },
    [coinPill, diamondPill, heartPill, streakPill],
  );

  const pulse = (node: HTMLElement, className: string, timer: number): number => {
    window.clearTimeout(timer);
    node.classList.remove(className);
    void node.offsetWidth;
    node.classList.add(className);
    return window.setTimeout(() => node.classList.remove(className), 900);
  };

  const paint = (state: PlayerStoreState) => {
    const data = state.data;
    const hearts = data ? data.hearts.current : null;
    const coins = data ? data.coins : null;
    const diamonds = data ? data.diamonds : null;

    coinValue.textContent = data ? formatNumber(data.coins) : '—';
    diamondValue.textContent = data ? formatNumber(data.diamonds) : '—';
    heartsValue.textContent = data ? String(data.hearts.current) : '—';
    streakValue.textContent = data ? String(data.streak.current) : '—';

    heartPill.setAttribute(
      'title',
      data ? `Nyawa ${data.hearts.current} dari ${data.hearts.max}` : 'Nyawa',
    );
    streakPill.setAttribute('title', data ? `Streak ${data.streak.current} hari` : 'Streak');

    if (hearts !== null && lastHearts !== null && hearts < lastHearts) {
      heartTimer = pulse(heartPill, 'is-losing', heartTimer);
    }
    if (coins !== null && lastCoins !== null && coins > lastCoins) {
      coinTimer = pulse(coinPill, 'is-gaining', coinTimer);
    }
    if (diamonds !== null && lastDiamonds !== null && diamonds > lastDiamonds) {
      diamondTimer = pulse(diamondPill, 'is-gaining', diamondTimer);
    }

    lastHearts = hearts;
    lastCoins = coins;
    lastDiamonds = diamonds;
  };

  return { root, paint };
}

/** Dekorasi latar dunia dari desain (awan, bukit, kastil, pohon). */
function sceneMarkup(): string {
  return `
  <div class="scene" aria-hidden="true"><i class="cloud c1"></i><i class="cloud c2"></i><i class="hill h1"></i><i class="hill h2"></i>
  <svg class="castle" viewBox="0 0 120 120"><g fill="#d9f0ec"><rect x="10" y="60" width="22" height="50"/><rect x="48" y="40" width="26" height="70"/><rect x="90" y="64" width="20" height="46"/><rect x="30" y="84" width="20" height="26"/><rect x="72" y="84" width="20" height="26"/></g><g fill="#3fb8a8"><path d="M6 60l15-30 15 30zM44 40l17-36 17 36zM86 64l14-26 14 26z"/></g><path d="M54 110v-18a7 7 0 0 1 14 0v18z" fill="#8fa8c8"/></svg>
  <i class="hill h3"></i><i class="tree t1"></i><i class="tree t2"></i></div>`;
}

export function renderAppLayout(ctx: RouteContext, options: AppLayoutOptions): void {
  const state = sessionStore.getState();
  const user = state.user;
  if (!user) return;

  const displayName = user.profile.display_name || user.profile.username;
  const isStaff = user.role === 'developer' || user.role === 'admin';
  const site = contentService.settings;

  const logout = () => {
    void (async () => {
      notificationIndicatorsStore.clear();
      await sessionStore.signOut();
      showToast('Kamu sudah keluar. Sampai jumpa!', 'success');
      ctx.navigate('/login', { replace: true });
    })();
  };

  /* ---------- Sidebar ---------- */
  const moreButton = el(
    'button',
    {
      class: 'nav-item more',
      attrs: {
        type: 'button',
        'aria-label': 'Buka menu lainnya',
        'aria-expanded': 'false',
        'aria-controls': 'app-drawer',
      },
    },
    [el('span', { class: 'dk-dot-host', html: designIcon('menu') }), el('span', { text: 'Lainnya' })],
  );
  const moreDot = createNotificationDot();
  moreButton.querySelector('.dk-dot-host')?.append(moreDot.root);

  const sidebar = el('aside', { class: 'sidebar', attrs: { 'aria-label': 'Navigasi utama' } }, [
    el('a', { class: 'brand', attrs: { href: '/app' } }, [
      el('span', { class: 'dk-face', html: face() }),
      el('b', {}, ['Lentera', el('br'), 'SiKiko']),
    ]),
    el(
      'nav',
      { attrs: { 'aria-label': 'Menu utama' } },
      SIDEBAR_KEYS.map((key) => navLink(itemFor(key), options.active)),
    ),
    moreButton,
    el('a', { class: 'me', attrs: { href: '/profile' } }, [
      avatar(user.profile.avatar_key, 'sm', user.profile.avatar_url),
      el('b', { text: displayName }),
      el('small', { text: 'Edition' }),
    ]),
  ]);

  /* ---------- Header sumber daya ---------- */
  const resources = resourceChips('stats-d');
  const mobileResources = resourceChips('stats-m');

  const bellDot = createNotificationDot();
  const bellLink = el('a', {
    class: 'round',
    attrs: { href: '/notifications', 'aria-label': 'Notifikasi', title: 'Notifikasi' },
  });
  const bellGlyph = el('span', { class: 'dk-dot-host', html: designIcon('bell') });
  bellGlyph.append(bellDot.root);
  bellLink.append(bellGlyph);

  const hamburgerDot = createNotificationDot();
  const hamburger = el('button', {
    class: 'round sq',
    attrs: {
      type: 'button',
      'aria-label': 'Buka menu',
      'aria-expanded': 'false',
      'aria-controls': 'app-drawer',
    },
  });
  const hamburgerGlyph = el('span', { class: 'dk-dot-host', html: designIcon('menu') });
  hamburgerGlyph.append(hamburgerDot.root);
  hamburger.append(hamburgerGlyph);

  const desktopHeader = el('header', { class: 'hdr hdr--d' }, [
    resources.root,
    el('a', {
      class: 'round',
      attrs: { href: '/settings', 'aria-label': 'Pengaturan', title: 'Pengaturan' },
      html: designIcon('gear'),
    }),
    bellLink,
  ]);

  const mobileHeader = el('header', { class: 'hdr hdr--m' }, [
    hamburger,
    el('div', { class: 'brand-pill' }, [
      el('b', { text: site.siteName || 'Lentera SiKiko' }),
      el('small', { text: site.tagline || 'Belajar, Bermain, Bertumbuh' }),
    ]),
    mobileResources.root,
    el('a', { class: 'hdr-avatar', attrs: { href: '/profile', 'aria-label': 'Buka profil' } }, [
      avatar(user.profile.avatar_key, 'xs', user.profile.avatar_url),
    ]),
  ]);

  /* ---------- Drawer "Lainnya" ---------- */
  const drawerKeys: readonly NavKey[] = isStaff ? [...DRAWER_KEYS, 'developer'] : DRAWER_KEYS;

  const drawerPanel = el('aside', {
    class: 'drawer',
    attrs: {
      id: 'app-drawer',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-label': 'Menu lainnya',
      tabindex: '-1',
    },
  });

  const closeDrawerButton = el('button', {
    class: 'x',
    attrs: { type: 'button', 'aria-label': 'Tutup menu' },
    html: designIcon('x'),
  });

  const drawerLinks = drawerKeys.map((key) => {
    const item = itemFor(key);
    const link = el('a', {
      class: 'dr-item',
      attrs: { href: item.href, 'aria-current': item.key === options.active ? 'page' : null },
    });
    link.dataset.navKey = key;
    const iconWrap = el('span', { class: 'dr-ico dk-dot-host', html: designIcon(item.icon) });
    iconWrap.append(createNotificationDot().root);
    link.append(
      iconWrap,
      el('span', { text: item.label }),
      el('span', { class: 'ico chev-r', html: designIcon('chevron') }),
    );
    return link;
  });

  const leaveButton = el(
    'button',
    { class: 'dr-item', attrs: { type: 'button' } },
    [
      el('span', { class: 'dr-ico', html: designIcon('logout') }),
      el('span', { text: 'Keluar' }),
    ],
  );
  leaveButton.addEventListener('click', logout);

  drawerPanel.append(
    el('div', { class: 'dr-head' }, [
      el('span', { class: 'dk-face', html: face() }),
      el('b', { text: site.siteName || 'Lentera SiKiko' }),
      closeDrawerButton,
    ]),
    el('nav', {
      attrs: { 'aria-label': 'Menu lainnya' },
    }, [...drawerLinks, leaveButton]),
  );

  const overlay = el('div', { class: 'overlay' });
  const drawerLayer = el('div', { class: 'dr-layer' }, [overlay, drawerPanel]);

  let focusTrap: (() => void) | null = null;
  let lastFocused: HTMLElement | null = null;
  let drawerOpen = false;

  const root = el('div', {
    class: 'dk-ref',
    attrs: { 'data-page': PAGE_SLUG[options.active] ?? 'beranda' },
  });

  const openDrawer = () => {
    if (drawerOpen) return;
    drawerOpen = true;
    lastFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    for (const trigger of [hamburger, moreButton]) trigger.setAttribute('aria-expanded', 'true');
    root.classList.add('drawer-open');
    document.documentElement.classList.add('app-drawer-open');
    focusTrap = trapFocus(drawerPanel);
    closeDrawerButton.focus();
  };

  const closeDrawer = (restoreFocus = false) => {
    if (!drawerOpen) return;
    drawerOpen = false;
    for (const trigger of [hamburger, moreButton]) trigger.setAttribute('aria-expanded', 'false');
    root.classList.remove('drawer-open');
    document.documentElement.classList.remove('app-drawer-open');
    focusTrap?.();
    focusTrap = null;
    if (restoreFocus) (lastFocused ?? moreButton).focus();
  };

  hamburger.addEventListener('click', openDrawer);
  moreButton.addEventListener('click', openDrawer);
  closeDrawerButton.addEventListener('click', () => closeDrawer(true));
  overlay.addEventListener('click', () => closeDrawer(true));
  for (const link of drawerLinks) link.addEventListener('click', () => closeDrawer(false));

  const onDocumentKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && drawerOpen) {
      event.preventDefault();
      closeDrawer(true);
    }
  };
  document.addEventListener('keydown', onDocumentKeyDown);
  ctx.onCleanup(() => {
    document.removeEventListener('keydown', onDocumentKeyDown);
    focusTrap?.();
    document.documentElement.classList.remove('app-drawer-open');
  });

  /* ---------- Panggung + konten halaman ---------- */
  const announcementSlot = el('div', { class: 'dk-announce' });
  if (site.maintenanceMode) {
    announcementSlot.append(
      el(
        'div',
        { class: 'site-announcement site-announcement--maintenance', attrs: { role: 'status' } },
        [
          el('span', { class: 'site-announcement__icon', html: designIcon('clock') }),
          el('div', { class: 'site-announcement__body' }, [
            el('strong', { text: 'Mode pemeliharaan aktif' }),
            el('span', {
              text: 'Aksi yang mengubah data sedang dinonaktifkan sementara. Kamu masih bisa membaca konten yang sudah ada.',
            }),
          ]),
        ],
      ),
    );
  }
  void contentService
    .getAnnouncements()
    .then((items) => {
      if (items.length === 0) return;
      announcementSlot.append(
        ...items.slice(0, 2).map((item) =>
          el('div', { class: 'site-announcement', attrs: { role: 'status' } }, [
            el('span', { class: 'site-announcement__icon', html: designIcon('bell') }),
            el('div', { class: 'site-announcement__body' }, [
              el('strong', { text: item.title }),
            ]),
          ]),
        ),
      );
    })
    .catch(() => undefined);

  // Halaman mengisi sendiri container `.content` miliknya. Halaman yang belum
  // dimigrasi memakai `.content legacy` agar tetap bisa digulir.
  const pageContent = options.content.classList.contains('content')
    ? options.content
    : el('div', { class: 'content legacy shell__main' }, [
        el('div', { class: 'page' }, [options.content]),
      ]);

  const stage = el('main', { class: 'stage', attrs: { id: 'main', tabindex: '-1' } });
  stage.innerHTML = sceneMarkup();
  applyGlobalBackground(stage);
  stage.append(desktopHeader, mobileHeader, announcementSlot, pageContent);

  const bottomNav = el(
    'nav',
    { class: 'bnav', attrs: { 'aria-label': 'Navigasi cepat' } },
    MOBILE_NAV_KEYS.map((key) => navLink(itemFor(key), options.active)),
  );

  root.append(el('div', { class: 'app' }, [sidebar, stage]), bottomNav, drawerLayer);
  ctx.outlet.append(root);

  /* ---------- Data sumber daya ---------- */
  for (const view of [resources, mobileResources]) {
    view.paint(playerStore.getState());
    ctx.onCleanup(playerStore.subscribe(view.paint));
  }
  void playerStore.load();

  /* ---------- Titik notifikasi ---------- */
  const navIndicatorLinks = Array.from(
    root.querySelectorAll<HTMLElement>('[data-nav-key]'),
  ).map((node) => {
    const key = node.dataset.navKey ?? '';
    return {
      key,
      node,
      dot: node.querySelector<HTMLElement>('.notification-dot'),
      label: NAV_ITEMS.find((item) => item.key === key)?.label ?? '',
    };
  });

  const paintIndicators = (indicatorState: NotificationIndicatorsState) => {
    for (const control of navIndicatorLinks) {
      const active = indicatorActive(control.key, indicatorState.counts);
      control.dot?.setAttribute('data-active', String(active));
      if (active) control.node.setAttribute('aria-label', `${control.label}, ada aktivitas baru`);
      else control.node.removeAttribute('aria-label');
    }

    const drawerActive = drawerIndicatorActive(indicatorState.counts);
    bellDot.setActive(indicatorState.counts.notifications > 0);
    hamburgerDot.setActive(drawerActive);
    moreDot.setActive(drawerActive);
    hamburger.setAttribute('aria-label', drawerActive ? 'Buka menu, ada aktivitas baru' : 'Buka menu');
    moreButton.setAttribute(
      'aria-label',
      drawerActive ? 'Buka menu lainnya, ada aktivitas baru' : 'Buka menu lainnya',
    );
  };

  paintIndicators(notificationIndicatorsStore.getState());
  ctx.onCleanup(notificationIndicatorsStore.subscribe(paintIndicators));

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') void notificationIndicatorsStore.load();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);
  ctx.onCleanup(() => document.removeEventListener('visibilitychange', onVisibilityChange));
  void notificationIndicatorsStore.load();
}

export function pageHeader(options: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: HTMLElement[];
}): HTMLElement {
  return el('div', { class: 'page-header' }, [
    el('div', {}, [
      options.eyebrow
        ? el('span', { class: 'page-header__eyebrow' }, [
            el('span', { html: designIcon('star') }),
            el('span', { text: options.eyebrow }),
          ])
        : null,
      el('h1', { class: 'page-header__title', text: options.title }),
      options.subtitle ? el('p', { class: 'page-header__subtitle', text: options.subtitle }) : null,
    ]),
    options.actions?.length
      ? el('div', { style: { display: 'flex', gap: '0.5rem', flexWrap: 'wrap' } }, options.actions)
      : null,
  ]);
}
