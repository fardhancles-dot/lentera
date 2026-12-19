import type { PageModule } from '../app/router';
import { avatar } from '../components/avatar';
import { art, icon } from '../components/designArt';
import { Mascot } from '../components/designMascot';
import { audioEngine } from '../game/audio/audioEngine';
import { renderAppLayout } from '../layouts/appLayout';
import { studyService } from '../services/study.service';
import { playerStore } from '../stores/player.store';
import { sessionStore } from '../stores/session.store';
import { el, formatNumber } from '../utils/dom';

const meta = { title: 'Beranda' };

const HX_DART =
  '<svg viewBox="0 0 72 72" class="art" aria-hidden="true"><circle cx="30" cy="42" r="26" fill="#ff6fae" stroke="#fff" stroke-width="3"/><circle cx="30" cy="42" r="19" fill="#fff"/><circle cx="30" cy="42" r="13" fill="#ff6fae"/><circle cx="30" cy="42" r="7" fill="#fff"/><circle cx="30" cy="42" r="3.2" fill="#ff6fae"/><path d="M30 42L58 14" stroke="#b9651f" stroke-width="4.6" stroke-linecap="round"/><path d="M30 42L58 14" stroke="#f0a24c" stroke-width="2.2" stroke-linecap="round"/><path d="M52 20l2-12 10 4zM58 26l12-2-4-10z" fill="#ffd9a0" stroke="#d98a3a" stroke-width="1.4" stroke-linejoin="round"/></svg>';

function greetingForHour(hour: number): string {
  if (hour < 11) return 'Selamat Pagi,';
  if (hour < 15) return 'Selamat Siang,';
  if (hour < 19) return 'Selamat Sore,';
  return 'Selamat Malam,';
}

function formatStudyDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  if (seconds < 60) return `${seconds} detik`;
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return rest > 0 ? `${minutes} menit ${rest} detik` : `${minutes} menit`;
}

/** Markup tombol besar, sama seperti komponen Home.ts di folder desain. */
function menuButton(
  tone: string,
  artKey: string,
  labelHtml: string,
  href: string,
): HTMLAnchorElement {
  const link = el('a', { class: `mbtn m-${tone}`, attrs: { href } });
  link.innerHTML = art[artKey] ?? '';
  link.append(
    el('span', { html: labelHtml }),
    el('i', { class: 'chev', html: icon('chevron') }),
  );
  return link;
}

/** Navigasi HUD desktop Beranda dari desain (`HudNav` di Home.ts). */
function hudItem(cls: string, iconKey: string, label: string, href: string): HTMLAnchorElement {
  const link = el('a', {
    class: cls,
    attrs: { href, 'aria-current': href === '/app' ? 'page' : null },
  });
  link.innerHTML = icon(iconKey);
  link.append(el('span', { text: label }));
  return link;
}

function buildHudNav(): HTMLElement[] {
  const sideItems: [string, string, string][] = [
    ['home', 'Beranda', '/app'],
    ['book', 'Belajar', '/learn'],
    ['play', 'Latihan', '/practice'],
    ['store', 'Toko', '/shop'],
    ['flag', 'Misi', '/quests'],
    ['users', 'With Friends', '/with-friends'],
    ['board', 'Ruang Kelas', '/classroom'],
    ['shield', 'Guild', '/guild'],
    ['trophy', 'Leaderboard', '/leaderboard/xp'],
  ];
  const bottomItems: [string, string, string][] = [
    ['home', 'Beranda', '/app'],
    ['book', 'Belajar', '/learn'],
    ['dumbbell', 'Latihan', '/practice'],
    ['store', 'Toko', '/shop'],
    ['flag', 'Misi', '/quests'],
    ['user', 'Profil', '/profile'],
  ];

  const more = el('button', {
    class: 'hx-it',
    attrs: { type: 'button', 'data-open-drawer': '', 'aria-label': 'Buka menu lainnya' },
  });
  more.innerHTML = icon('menu');
  more.append(el('span', { text: 'Lainnya' }));

  const list = el('div', { class: 'hx-list' }, [
    ...sideItems.map(([ic, label, href]) => hudItem('hx-it', ic, label, href)),
    more,
  ]);
  const down = el('i', { class: 'hx-dn', attrs: { 'aria-hidden': 'true' }, html: icon('down') });
  const pill = el('nav', { class: 'hx-pill', attrs: { 'aria-label': 'Menu utama' } }, [list, down]);

  const bar = el(
    'nav',
    { class: 'hx-bar', attrs: { 'aria-label': 'Navigasi bawah' } },
    [
      el(
        'div',
        { class: 'hx-bi' },
        bottomItems.map(([ic, label, href]) => hudItem('hx-bt', ic, label, href)),
      ),
    ],
  );

  const music = el('button', {
    class: 'hx-music',
    attrs: {
      type: 'button',
      'aria-label': 'Musik',
      'aria-pressed': String(!audioEngine.isMuted()),
    },
    html: icon('music'),
  });
  music.addEventListener('click', () => {
    const muted = audioEngine.toggleMuted();
    music.setAttribute('aria-pressed', String(!muted));
  });

  return [pill, bar, music];
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  const { profile, settings } = user;
  const displayName = profile.display_name || profile.username;

  /* ---------- Hero ---------- */
  const hero = el('section', { class: 'hero' });

  const hxAvatar = el('a', {
    class: 'hx-av',
    attrs: { href: '/profile', 'aria-label': `Profil, ${displayName}` },
  });
  const hxAvatarFace = el('span', { class: 'hx-avf' });
  hxAvatarFace.append(avatar(profile.avatar_key, 'md', profile.avatar_url));
  const hxAvatarLevel = el('b', { text: 'Lv. —' });
  hxAvatar.append(hxAvatarFace, hxAvatarLevel);

  hero.append(hxAvatar);
  hero.innerHTML += `<span class="hello">${greetingForHour(new Date().getHours())}</span>`;
  const name = el('h1', { class: 'name', text: `${displayName}!` });
  const sub = el('p', { class: 'sub' });
  sub.innerHTML = 'Mulai hari dengan belajar<br>dan raih lebih banyak poin hari ini!';
  const mascot = el('span', { html: Mascot() });
  hero.append(name, sub, mascot.firstElementChild ?? el('span'));

  /* ---------- Target harian (data asli) ---------- */
  const ring = el('div', { class: 'ring' });
  const ringValue = el('b', { text: '0%' });
  ring.append(ringValue);
  ring.style.setProperty('--p', '0');
  ring.setAttribute('role', 'progressbar');
  ring.setAttribute('aria-label', 'Progres target harian');
  ring.setAttribute('aria-valuemin', '0');
  ring.setAttribute('aria-valuemax', '100');
  ring.setAttribute('aria-valuenow', '0');

  const targetHead = el('div', { class: 't-head' });
  const targetCheck = el('span', { class: 't-ck', html: icon('check') });
  targetHead.innerHTML = art.target;
  targetHead.prepend(targetCheck);
  targetHead.append(
    el('div', {}, [
      el('h3', { text: 'Target Harian' }),
      el('small', { class: 'd-only', text: `Target ${settings.daily_goal_minutes} menit` }),
    ]),
  );

  const targetMain = el('p', { class: 't-main' });
  targetMain.innerHTML = 'Belum ada sesi<br>belajar hari ini';
  const targetDetail = el('small', {
    class: 'd-only',
    text: 'Mulai lesson untuk mencapai durasi belajar!',
  });

  const targetButton = el('a', { class: 'btn', attrs: { href: '/settings' } });
  targetButton.innerHTML = 'Lihat detail';
  targetButton.append(el('span', { html: icon('arrow') }));

  const targetDart = el('span', { class: 't-art-d', attrs: { 'aria-hidden': 'true' } });
  targetDart.innerHTML = HX_DART;

  const targetCard = el('section', { class: 'card target' }, [
    targetDart,
    targetHead,
    ring,
    targetMain,
    targetDetail,
    targetButton,
  ]);

  /* ---------- Empat tombol utama (desain Home.ts terbaru) ---------- */
  const menu = el('section', { class: 'menu' }, [
    menuButton('green', 'map', 'Buka Peta<br>Belajar', '/learn'),
    menuButton('gold', 'trophy', 'Ranked', '/ranked'),
    menuButton('violet', 'swords', 'Ruang Kelas', '/classroom'),
    menuButton('blue', 'friends', 'With Friends', '/with-friends'),
  ]);

  /* ---------- Wallet (saldo asli) ---------- */
  const coinValue = el('b', { text: '—' });
  const walletHead = el('div', { class: 'c-head' });
  walletHead.innerHTML = art.wallet;
  walletHead.append(el('h3', { text: 'Wallet' }));

  const walletCoins = el('p', { class: 'coins' }, [coinValue, ' Koin']);
  const walletCard = el('section', { class: 'card wallet' }, [
    walletHead,
    walletCoins,
    el('a', { class: 'btn btn--line', attrs: { href: '/diamond' }, text: 'Coin & Diamond' }),
  ]);

  /* ---------- Misi ---------- */
  const missionHead = el('div', { class: 'c-head' });
  missionHead.innerHTML = art.flag;
  missionHead.append(el('h3', { text: 'Misi' }));

  const missionButton = el('a', { class: 'btn', attrs: { href: '/quests' } });
  missionButton.innerHTML = 'Lihat misi';
  missionButton.append(el('span', { html: icon('arrow') }));

  const giftRight = el('span', { class: 'gift-r' });
  giftRight.innerHTML = art.gift;

  const missionCard = el('section', { class: 'card mission' }, [
    missionHead,
    el('p', {}, ['Selesaikan misi', el('br'), 'untuk dapat hadiah!']),
    missionButton,
    giftRight,
  ]);

  /* ---------- Banner ---------- */
  const promoGift = el('span', { class: 'gift-l' });
  promoGift.innerHTML = art.gift.replace('<svg', '<svg style="--g1:#4cc968;--g2:#7be08e"');

  const promoButton = el('a', { class: 'btn', attrs: { href: '/quests' } });
  promoButton.innerHTML = 'Main sekarang';
  promoButton.append(el('span', { html: icon('arrow') }));

  const promo = el('section', { class: 'promo' }, [
    promoGift,
    el('div', {}, [
      el('h3', { text: 'Ayo main lebih seru!' }),
      el('p', { text: 'Selesaikan misi dan kumpulkan hadiah menarik!' }),
    ]),
    promoButton,
    el('i', { class: 'pr-go', attrs: { 'aria-hidden': 'true' }, html: icon('chevron') }),
  ]);

  const content = el('section', { class: 'content home' }, [
    hero,
    targetCard,
    menu,
    el('div', { class: 'side' }, [walletCard, missionCard]),
    promo,
    ...buildHudNav(),
  ]);

  renderAppLayout(ctx, { active: 'home', title: 'Beranda', content });

  /* Wallet + level: satu sumber data (playerStore → API). */
  const paintPlayer = () => {
    const state = playerStore.getState();
    coinValue.textContent = state.data ? formatNumber(state.data.coins) : '—';
    hxAvatarLevel.textContent = state.data ? `Lv. ${state.data.level.level}` : 'Lv. —';
  };
  paintPlayer();
  ctx.onCleanup(playerStore.subscribe(paintPlayer));

  /* Target harian: durasi yang benar-benar tercatat. */
  void studyService
    .loadDailyGoal()
    .then((progress) => {
      if (!targetCard.isConnected) return;

      ring.style.setProperty('--p', String(progress.percent));
      ring.setAttribute('aria-valuenow', String(progress.percent));
      ring.setAttribute(
        'aria-valuetext',
        `${formatStudyDuration(progress.studiedSeconds)} dari ${progress.goalMinutes} menit`,
      );
      ringValue.textContent = `${progress.percent}%`;

      if (progress.sessionCount === 0) {
        targetMain.innerHTML = 'Belum ada sesi<br>belajar hari ini';
        targetDetail.textContent = `Target ${progress.goalMinutes} menit. Mulai lesson untuk mencatat durasi belajarmu.`;
        return;
      }

      targetMain.textContent = `${formatStudyDuration(progress.studiedSeconds)} dari ${progress.goalMinutes} menit`;
      targetDetail.textContent =
        progress.percent >= 100
          ? 'Target hari ini sudah tercapai. Kerja bagus!'
          : `${progress.sessionCount} sesi hari ini · sisa ${formatStudyDuration(progress.remainingSeconds)}`;
    })
    .catch((error) => {
      if (!targetCard.isConnected) return;
      console.error('[home] failed to load daily goal', error);
      targetDetail.textContent = 'Progres belajar hari ini belum bisa dimuat. Coba muat ulang.';
    });
}

export { meta, render };
