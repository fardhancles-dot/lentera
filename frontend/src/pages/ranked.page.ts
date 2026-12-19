import type { PageModule } from '../app/router';
import { avatar } from '../components/avatar';
import { art, icon } from '../components/designArt';
import { renderAppLayout } from '../layouts/appLayout';
import { playerStore } from '../stores/player.store';
import { sessionStore } from '../stores/session.store';
import { el } from '../utils/dom';

/**
 * Halaman Ranked — desain `Ranked.ts` (spanduk, emblem, panggung, season).
 * Sistem rank, poin, matchmaking, dan season belum ada di backend, jadi tidak
 * ada angka atau lawan palsu: tombol matchmaking dinonaktifkan dan rank/season
 * ditampilkan "Belum tersedia".
 */

const meta = { title: 'Ranked' };

const RK_STAR = 'M0-5l1.5 3.4 3.7.4-2.8 2.5.8 3.7L0 2.2-3.2 4l.8-3.7-2.8-2.5 3.7-.4z';
const RK_FLAG = `<svg class="rk-flag" viewBox="0 0 110 272" aria-hidden="true"><rect x="6" y="10" width="14" height="262" rx="5" fill="#9a6a30" stroke="#6a4218" stroke-width="2.5"/><rect x="0" y="22" width="110" height="14" rx="6" fill="#b9792f" stroke="#6a4218" stroke-width="2.5"/><circle cx="13" cy="9" r="9" fill="#f5c542" stroke="#9a6406" stroke-width="2.5"/>
<path d="M28 36h72v150l-36 40-36-40z" fill="#2f6fe0" stroke="#f5c542" stroke-width="5" stroke-linejoin="round"/><path d="M37 45h54v136l-27 31-27-31z" fill="none" stroke="#8fb8ff" stroke-width="2" opacity=".6"/>
<path d="M44 126l-4-32 14 12 10-18 10 18 14-12-4 32z" fill="#ffd23f" stroke="#c98a0a" stroke-width="2.5" stroke-linejoin="round"/><rect x="43" y="124" width="42" height="9" rx="3" fill="#f0a914" stroke="#c98a0a" stroke-width="2"/></svg>`;
const RK_WING = 'M122 156C98 124 62 116 28 98C32 136 48 166 80 182C68 182 54 178 42 170C58 198 92 210 124 202Z';
const RK_EMB = `<svg viewBox="0 0 360 320" aria-hidden="true"><defs><linearGradient id="rkg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#e8a010"/></linearGradient><linearGradient id="rkb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7bd45"/><stop offset="1" stop-color="#cf7d16"/></linearGradient></defs>
<path d="${RK_WING}" fill="url(#rkg)" stroke="#b8780a" stroke-width="3" stroke-linejoin="round"/><g transform="matrix(-1 0 0 1 360 0)"><path d="${RK_WING}" fill="url(#rkg)" stroke="#b8780a" stroke-width="3" stroke-linejoin="round"/></g>
<path d="M180 122L272 152V212C272 252 234 278 180 296C126 278 88 252 88 212V152Z" fill="#6b5b5b" stroke="#3e3232" stroke-width="3.5" stroke-linejoin="round"/><path d="M180 134L260 160V212C260 246 228 268 180 284" fill="none" stroke="#9a8888" stroke-width="3" opacity=".7"/>
<path d="M132 36h96v62c0 28-21 50-48 50s-48-22-48-50z" fill="url(#rkg)" stroke="#b8780a" stroke-width="3.5" stroke-linejoin="round"/>
<path d="M132 52c-26-4-42 6-40 26 2 16 22 28 42 28M228 52c26-4 42 6 40 26-2 16-22 28-42 28" fill="none" stroke="#e8a010" stroke-width="10" stroke-linecap="round"/><path d="M132 52c-26-4-42 6-40 26 2 16 22 28 42 28M228 52c26-4 42 6 40 26-2 16-22 28-42 28" fill="none" stroke="#ffe27a" stroke-width="4" stroke-linecap="round"/>
<path d="M168 144h24v22h-24zM146 166h68v14h-68z" fill="url(#rkg)" stroke="#b8780a" stroke-width="3" stroke-linejoin="round"/>
<path transform="translate(180 84) scale(3.4)" d="${RK_STAR}" fill="#fff3a8" stroke="#d9960a" stroke-width=".6" stroke-linejoin="round"/>
<path d="M38 222L94 212V264L38 274L58 248Z" fill="#c8741a" stroke="#7a410a" stroke-width="3" stroke-linejoin="round"/><path d="M322 222L266 212V264L322 274L302 248Z" fill="#c8741a" stroke="#7a410a" stroke-width="3" stroke-linejoin="round"/>
<path d="M90 206H270L262 268H98Z" fill="url(#rkb)" stroke="#7a410a" stroke-width="3.5" stroke-linejoin="round"/><path d="M96 214H264" stroke="#ffe08a" stroke-width="3" opacity=".7"/>
<text x="180" y="252" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="44" fill="#fff" stroke="#7a410a" stroke-width="1.2" letter-spacing="1">RANKED</text></svg>`;
const LPOD = `<svg class="lb-pod" viewBox="0 0 360 150" aria-hidden="true"><defs><radialGradient id="gpg"><stop offset="0" stop-color="#fff6c0"/><stop offset=".55" stop-color="#ffd23f"/><stop offset="1" stop-color="#f0a914" stop-opacity="0"/></radialGradient><linearGradient id="gps" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d4e8"/><stop offset="1" stop-color="#9690b0"/></linearGradient></defs>
<ellipse cx="180" cy="104" rx="176" ry="38" fill="none" stroke="#f5c542" stroke-width="5" opacity=".8"/><ellipse cx="180" cy="104" rx="150" ry="30" fill="rgba(255,236,160,.35)"/>
<path d="M44 84v32a136 30 0 0 0 272 0V84z" fill="url(#gps)"/><ellipse cx="180" cy="84" rx="136" ry="30" fill="#d3cee3"/>
<path d="M70 52v34a110 24 0 0 0 220 0V52z" fill="url(#gps)"/><path d="M80 70h200M96 86h168" stroke="#8f8aa8" stroke-width="2" opacity=".4"/>
<ellipse cx="180" cy="52" rx="110" ry="24" fill="#e6e2f1"/><ellipse cx="180" cy="50" rx="92" ry="18" fill="url(#gpg)"/><ellipse cx="180" cy="50" rx="92" ry="18" fill="none" stroke="#fff3b0" stroke-width="4"/></svg>`;

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  const displayName = user.profile.display_name || user.profile.username;

  const head = el('header', { class: 'fr-head rk-head' });
  head.innerHTML = art.trophy;
  head.append(
    el('div', {}, [
      el('h1', { text: 'Ranked' }),
      el('p', { text: 'Tunjukkan kemampuan terbaikmu!' }),
    ]),
  );

  /* ---------- Profil pemain (data asli) ---------- */
  const medal = el('div', { class: 'medal rk-medal' });
  const mRing = el('span', { class: 'm-ring' });
  const mIn = el('span', { class: 'm-in' });
  mIn.append(avatar(user.profile.avatar_key, 'md', user.profile.avatar_url));
  mRing.append(mIn);
  medal.append(mRing, el('i', { class: 'flag-id' }), el('i', { class: 'm-lv', text: '—' }));

  const levelBadge = el('span', { class: 'lvb', text: 'Lv. —' });

  const rankRow = el('div', { class: 'rk-rank' });
  rankRow.innerHTML = `${art.bronze ?? ''}<div><b>Belum tersedia</b><small>Poin rank belum ada</small></div>`;

  const profileCard = el('div', { class: 'rk-prof' }, [
    medal,
    el('b', { class: 'rk-name', text: displayName }),
    levelBadge,
    rankRow,
  ]);

  const left = el('div', { class: 'rk-left' });
  left.innerHTML = RK_FLAG;
  left.append(profileCard);

  /* ---------- Panggung tengah ---------- */
  const center = el('section', {
    class: 'rk-center',
    attrs: { id: 'rk-center', 'data-kind': 'asli' },
  });
  const glow = el('i', { class: 'rk-glow' });
  const view = el('div', { class: 'rk-view' });
  view.innerHTML = `<div class="rkv a"><div class="rk-emb">${RK_EMB}</div></div>`;
  const status = el('div', { class: 'rk-status' }, [
    el('span', { text: 'Mode Ranked belum tersedia' }),
  ]);
  const startButton = el('button', {
    class: 'go rk-go',
    attrs: {
      type: 'button',
      disabled: true,
      title: 'Sistem matchmaking belum tersedia',
      'aria-label': 'Mulai Matchmaking (belum tersedia)',
    },
  });
  startButton.innerHTML = `${icon('search')}Mulai Matchmaking`;
  const podium = el('span');
  podium.style.display = 'contents';
  podium.innerHTML = LPOD;
  center.append(glow, view, podium.firstElementChild as HTMLElement, status, startButton);

  /* ---------- Season (belum ada sistem season) ---------- */
  const seasonHead = el('h3');
  seasonHead.innerHTML = `${icon('cal')}Season Saat Ini`;
  const seasonBadge = el('div', { class: 'ss' });
  seasonBadge.innerHTML = `${art.crown}<b>Belum tersedia</b>`;
  const seasonTime = el('div', { class: 'ss-t' });
  seasonTime.innerHTML = `<span>${icon('clock')}Berakhir dalam:</span><b>—</b>`;
  const season = el('aside', { class: 'rk-season' }, [seasonHead, seasonBadge, seasonTime]);

  /* ---------- Tautan bawah ---------- */
  const lbLink = el('a', { class: 'rk-link', attrs: { href: '/leaderboard' } });
  lbLink.innerHTML = `${art.trophy}Leaderboard${icon('chevron')}`;
  const rewardLink = el('a', {
    class: 'rk-link rd',
    attrs: { href: '/rank-rewards' },
  });
  rewardLink.innerHTML = `${art.gift.replace('<svg', '<svg style="--g1:#e8483a;--g2:#ff7a6a"')}Hadiah Rank${icon('chevron')}`;
  const historyLink = el('a', {
    class: 'rk-link',
    attrs: { href: '/rank-history' },
  });
  historyLink.innerHTML = `${art.barsv}Riwayat Rank${icon('chevron')}`;

  const bar = el('div', { class: 'rk-bar' }, [
    lbLink,
    el('div', { class: 'rk-r' }, [rewardLink, historyLink]),
  ]);

  const body = el('div', { class: 'rk-body' }, [left, center, season, bar]);
  const content = el('section', { class: 'content ranked' }, [head, body]);

  renderAppLayout(ctx, { active: 'ranked', title: 'Ranked', content });

  const paintLevel = () => {
    const data = playerStore.getState().data;
    const level = data ? data.level.level : null;
    const levelText = level === null ? '—' : String(level);
    const lvNode = medal.querySelector('.m-lv');
    if (lvNode) lvNode.textContent = levelText;
    levelBadge.textContent = level === null ? 'Lv. —' : `Lv. ${level}`;
  };
  paintLevel();
  ctx.onCleanup(playerStore.subscribe(paintLevel));
  void playerStore.load();
}

export { meta, render };
