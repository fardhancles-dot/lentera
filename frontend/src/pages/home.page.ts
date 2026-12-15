import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { Mascot } from '../components/designMascot';
import { renderAppLayout } from '../layouts/appLayout';
import { studyService } from '../services/study.service';
import { playerStore } from '../stores/player.store';
import { sessionStore } from '../stores/session.store';
import { el, formatNumber } from '../utils/dom';

const meta = { title: 'Beranda' };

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

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  const { profile, settings } = user;
  const displayName = profile.display_name || profile.username;

  /* ---------- Hero ---------- */
  const hero = el('section', { class: 'hero' });
  hero.innerHTML = `<span class="hello">${greetingForHour(new Date().getHours())}</span>`;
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
  targetHead.innerHTML = art.target;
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

  const targetCard = el('section', { class: 'card target' }, [
    targetHead,
    ring,
    targetMain,
    targetDetail,
    targetButton,
  ]);

  /* ---------- Empat tombol utama ---------- */
  const menu = el('section', { class: 'menu' }, [
    menuButton('green', 'map', 'Buka Peta<br>Belajar', '/learn'),
    menuButton('gold', 'trophy', 'Papan<br>Peringkat', '/leaderboard/xp'),
    menuButton('violet', 'swords', 'Latihan<br>Soal', '/practice'),
    menuButton('blue', 'friends', 'Teman', '/friends'),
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
  ]);

  const content = el('section', { class: 'content home' }, [
    hero,
    targetCard,
    menu,
    el('div', { class: 'side' }, [walletCard, missionCard]),
    promo,
  ]);

  renderAppLayout(ctx, { active: 'home', title: 'Beranda', content });

  /* Wallet: satu sumber data (playerStore → Supabase). */
  const paintCoins = () => {
    const state = playerStore.getState();
    coinValue.textContent = state.data ? formatNumber(state.data.coins) : '—';
  };
  paintCoins();
  ctx.onCleanup(playerStore.subscribe(paintCoins));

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
