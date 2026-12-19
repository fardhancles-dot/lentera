import { avatar } from './avatar';
import { art, icon } from './designArt';
import { LGSTAR, MINI_L, RankDefs } from './designRank';
import { showToast } from './toast';
import { el, formatDate, formatNumber } from '../utils/dom';

/**
 * Satu layout profil untuk `/profile` (akun sendiri) dan `/players/:username`
 * (pemain lain). Markup mengikuti desain baru `Profile.ts` (kelas `pf2-*`);
 * seluruh data berasal dari sesi, API pemain, dan sistem prestasi yang ada.
 */

/* Ilustrasi kartu prestasi dari desain Profile.ts */
const P2_LEAVES =
  '<ellipse cx="14" cy="64" rx="12" ry="5" transform="rotate(-60 14 64)"/><ellipse cx="10" cy="48" rx="12" ry="5" transform="rotate(-80 10 48)"/><ellipse cx="14" cy="32" rx="12" ry="5" transform="rotate(-110 14 32)"/><ellipse cx="126" cy="64" rx="12" ry="5" transform="rotate(60 126 64)"/><ellipse cx="130" cy="48" rx="12" ry="5" transform="rotate(80 130 48)"/><ellipse cx="126" cy="32" rx="12" ry="5" transform="rotate(110 126 32)"/>';
const P2_STAR_PATH =
  'M32 7L38.8 24.7L57.7 25.7L42.9 37.6L47.9 55.8L32 45.5L16.1 55.8L21.1 37.6L6.3 25.7L25.2 24.7Z';
const P2_TROPHY = `<svg class="pf2-ai" viewBox="0 0 140 110" aria-hidden="true"><g fill="url(#g-gold)" stroke="#9a5a08" stroke-width="1.3">${P2_LEAVES}</g><path d="M46 96h48v10H46z" fill="#2f6fe0" stroke="#1d4fc8" stroke-width="2"/><path d="M62 78h16v18H62z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="2"/><path d="M46 8h48v34c0 20-11 34-24 34S46 62 46 42z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="3" stroke-linejoin="round"/><path d="M46 20c-18-4-26 6-22 20 3 11 14 16 24 17M94 20c18-4 26 6 22 20-3 11-14 16-24 17" fill="none" stroke="#e8a010" stroke-width="7" stroke-linecap="round"/><path transform="translate(70 36) scale(.62)" d="${P2_STAR_PATH}" fill="#fff6c0" stroke="#b8780a" stroke-width="2.4" stroke-linejoin="round"/></svg>`;
const P2_BWING =
  '<path d="M64 52C44 30 20 24 4 10c0 26 14 46 34 52-8 0-15-2-22-6 6 14 22 22 44 18z" fill="#3a8fe8" stroke="#f5c542" stroke-width="3" stroke-linejoin="round"/>';
const P2_BOOK = `<svg class="pf2-ai" viewBox="0 0 140 110" aria-hidden="true">${P2_BWING}<g transform="matrix(-1 0 0 1 140 0)">${P2_BWING}</g><path d="M70 40C58 32 40 32 28 36V82C42 78 58 80 70 88C82 80 98 78 112 82V36C100 32 82 32 70 40Z" fill="#fff6dc" stroke="#b8780a" stroke-width="3" stroke-linejoin="round"/><path d="M70 40V88" stroke="#d6c590" stroke-width="2.5"/><path d="M36 46c10-2 20 0 28 4M36 58c10-2 20 0 28 4M104 46c-10-2-20 0-28 4M104 58c-10-2-20 0-28 4" fill="none" stroke="#d6c590" stroke-width="2.5" stroke-linecap="round"/><path d="M70 6L82 20L70 34L58 20Z" fill="#6cc0ff" stroke="#1d5fa8" stroke-width="2.5" stroke-linejoin="round"/></svg>`;
const P2_GW =
  '<path d="M46 56C34 40 18 38 4 28c1 20 10 34 26 40-6 0-11-1-16-4 6 12 20 18 34 14z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="2.5" stroke-linejoin="round"/>';
const P2_STAR = `<svg class="pf2-ai" viewBox="0 0 140 110" aria-hidden="true">${P2_GW}<g transform="matrix(-1 0 0 1 140 0)">${P2_GW}</g><path transform="translate(70 56) scale(1.5) translate(-32 -32)" d="${P2_STAR_PATH}" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="2.4" stroke-linejoin="round"/><circle cx="70" cy="60" r="13" fill="url(#g-ruby)" stroke="#fff" stroke-width="2.5"/><path d="M62 54q3-6 10-5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`;
const ACHIEVEMENT_ART = [P2_TROPHY, P2_BOOK, P2_STAR];

const P2_MEDAL_S =
  '<svg class="art" viewBox="0 0 48 48" aria-hidden="true"><path d="M16 3h6l3 12h-6zM32 3h-6l-3 12h6z" fill="#e8483a"/><circle cx="24" cy="30" r="13" fill="url(#g-gold)" stroke="#b8780a" stroke-width="2.5"/><circle cx="24" cy="30" r="8" fill="none" stroke="#fff3a8" stroke-width="2"/></svg>';
const P2_WING =
  '<path d="M22 28C12 18 4 18 0 8c0 10 5 18 12 22-4 0-7-1-10-3 4 8 12 12 21 10z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="1.4" stroke-linejoin="round"/>';
const P2_MEDAL = `<svg class="pf2-md" viewBox="0 0 64 58" aria-hidden="true">${P2_WING}<g transform="matrix(-1 0 0 1 64 0)">${P2_WING}</g><circle cx="32" cy="32" r="17" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="2.5"/><circle cx="32" cy="32" r="12" fill="url(#g-crim)" stroke="#ffd23f" stroke-width="2"/><path d="M32 23L40 32L32 43L24 32Z" fill="url(#g-ruby)" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/><path d="M23 17L25 8L29 12L32 5L35 12L39 8L41 17Z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

const P2_WREATH = Array.from({ length: 8 }, (_, i) => {
  const d = 112 + i * 19;
  const t = (d * Math.PI) / 180;
  const x = 100 + 86 * Math.cos(t);
  const y = 100 + 86 * Math.sin(t);
  const leaf = (cx: number, cy: number, a: number) =>
    `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="12" ry="5.2" transform="rotate(${a.toFixed(0)} ${cx.toFixed(1)} ${cy.toFixed(1)})" fill="url(#g-gold)" stroke="#b8780a" stroke-width="1.2"/>`;
  return leaf(x, y, d + 90) + leaf(200 - x, y, 180 - (d + 90));
}).join('');
const P2_GUILD =
  '<svg class="pf2-gs" viewBox="0 0 60 66" aria-hidden="true"><path d="M30 3L54 11V32C54 48 44 58 30 63C16 58 6 48 6 32V11Z" fill="url(#g-vio)" stroke="#f5c542" stroke-width="3.5" stroke-linejoin="round"/><path d="M30 8L49 14V32C49 45 41 53 30 58" fill="none" stroke="#c9a6ff" stroke-width="2" opacity=".6"/><path d="M16 38L13 22L22 28L30 16L38 28L47 22L44 38Z" fill="#fff" stroke="#fff" stroke-width="1" stroke-linejoin="round"/><rect x="16" y="38" width="28" height="4" rx="2" fill="#fff"/></svg>';
const P2_CASTLE =
  '<svg class="pf2-castle" viewBox="0 0 220 160" aria-hidden="true"><g fill="#bdd0ec"><rect x="20" y="70" width="26" height="90"/><rect x="80" y="40" width="34" height="120"/><rect x="150" y="60" width="30" height="100"/><rect x="46" y="100" width="34" height="60"/><rect x="114" y="96" width="36" height="64"/></g><g fill="#a8c0e4"><path d="M14 70l19-40 19 40zM74 40l23-38 23 38zM144 60l21-36 21 36z"/></g></svg>';

function corner(cls: string): HTMLElement {
  const svg = el('span');
  svg.style.display = 'contents';
  svg.innerHTML = `<svg class="pf2-cn ${cls}" viewBox="0 0 120 110" aria-hidden="true"><path d="M6 104C4 46 36 8 100 6C86 16 66 26 56 46C46 68 34 90 6 104Z" fill="url(#g-gold)" stroke="#b8780a" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 90C22 52 44 26 84 14" fill="none" stroke="#fff6c8" stroke-width="3" stroke-linecap="round" opacity=".8"/></svg>`;
  return svg.firstElementChild as HTMLElement;
}

export interface ProfileIdentity {
  displayName: string;
  username: string;
  accountNumber: number | null;
  avatarKey: string;
  avatarUrl: string | null;
  joinedAt: string | null;
}

export interface ProfileLevel {
  level: number | null;
  totalXp: number | null;
  nextLevelXp: number | null;
  progressPercent: number | null;
  streakDays: number | null;
}

export interface ProfileAchievement {
  title: string;
  description: string;
  unlocked: boolean;
}

export interface ProfileViewOptions {
  isOwnProfile: boolean;
  identity: ProfileIdentity;
  backHref?: string;
  /** Social controls (follow / remove friend) replace the edit button when read-only. */
  actions?: HTMLElement | null;
  onFollowersClick?: () => void;
  onFollowingClick?: () => void;
}

export interface ProfileViewHandle {
  element: HTMLElement;
  setLevel(level: ProfileLevel): void;
  setAchievements(items: ProfileAchievement[], emptyMessage?: string): void;
  setAchievementsMessage(message: string): void;
  setAchievementSummary(unlocked: number | null, total: number | null): void;
  setSocialCounts(followers: number | null, following: number | null): void;
}

function copyButton(value: string, label: string): HTMLButtonElement {
  const button = el('button', {
    class: 'cp-btn',
    attrs: { type: 'button', 'aria-label': label, title: label },
    html: icon('copy'),
  });
  button.addEventListener('click', () => {
    void navigator.clipboard
      ?.writeText(value)
      .then(() => showToast(`${label.replace('Salin ', '')} disalin.`, 'success'))
      .catch(() => showToast('Tidak bisa menyalin.', 'error'));
  });
  return button;
}

export function createProfileView(options: ProfileViewOptions): ProfileViewHandle {
  const { identity, isOwnProfile } = options;

  /* ---------- Avatar ---------- */
  const avatarSlot = el('div', { class: 'pf2-av' });
  const laurel = el('span', { html: '' });
  laurel.style.display = 'contents';
  laurel.innerHTML = `<svg class="pf2-laurel" viewBox="0 0 200 200" aria-hidden="true">${P2_WREATH}</svg>`;
  const ring = el('span', { class: 'pf2-ring' });
  const disc = el('span', { class: 'pf2-disc' }, [
    avatar(identity.avatarKey, 'xl', identity.avatarUrl),
  ]);
  ring.append(disc);
  avatarSlot.append(...Array.from(laurel.childNodes), ring);

  if (isOwnProfile) {
    const edit = el('a', {
      class: 'pf2-edit',
      attrs: { href: '/profile/edit', 'aria-label': 'Edit profil', title: 'Edit profil' },
      html: icon('pencil'),
    });
    avatarSlot.append(edit);
  }

  /* ---------- Identitas ---------- */
  const nameHeading = el('h2', {}, [
    identity.displayName,
    copyButton(identity.displayName, 'Salin nama'),
  ]);

  const usernameChip = el('span', { class: 'pf2-chip pf-h' }, [
    `@${identity.username}`,
    copyButton(`@${identity.username}`, 'Salin username'),
  ]);

  const accountId =
    identity.accountNumber === null ? '' : String(identity.accountNumber).replace(/\D/g, '');
  const idChip = accountId
    ? el('span', { class: 'pf2-chip green pf-id' }, [
        `ID: ${accountId}`,
        copyButton(accountId, 'Salin ID'),
      ])
    : null;

  const levelBadge = el('b', { class: 'lvp lv', text: 'Lv —' });
  const xpBar = el('i', { class: 'bar' });
  const xpFill = el('u');
  xpBar.append(xpFill);
  xpBar.setAttribute('role', 'progressbar');
  xpBar.setAttribute('aria-label', 'Progres XP');
  xpBar.setAttribute('aria-valuemin', '0');
  xpBar.setAttribute('aria-valuemax', '100');
  xpBar.setAttribute('aria-valuenow', '0');
  const xpText = el('span', { text: '— / — XP' });

  const join = el('span', { class: 'pf2-join' });
  const paintJoin = (): void => {
    join.innerHTML = `${icon('cal')}Bergabung ${
      identity.joinedAt ? formatDate(identity.joinedAt) : '—'
    }`;
  };
  paintJoin();

  const streak = el('span', { class: 'pf2-join pf2-streak' });
  streak.innerHTML = `${art.flame ?? ''}<span>Streak —</span>`;

  const idBlock = el('div', { class: 'pf2-id pf-info' }, [
    nameHeading,
    el('div', { class: 'pf2-chips' }, [usernameChip, idChip].filter(Boolean) as HTMLElement[]),
    options.actions ? el('div', { class: 'pf2-actions' }, [options.actions]) : null,
    el('div', { class: 'pf2-xp xp' }, [levelBadge, xpBar, xpText]),
    join,
    streak,
  ]);

  const guildLink = el('a', {
    class: 'pf2-guild',
    attrs: { href: '/guild', 'aria-label': 'Guild' },
  });
  guildLink.innerHTML = `${P2_GUILD}<span>Belum bergabung dengan guild</span>${icon('chevron')}`;

  const top = el('div', { class: 'pf2-top' }, [
    (() => {
      const castle = el('span');
      castle.style.display = 'contents';
      castle.innerHTML = P2_CASTLE;
      return castle.firstElementChild as HTMLElement;
    })(),
    avatarSlot,
    idBlock,
    el('i', { class: 'pf2-vdiv', attrs: { 'aria-hidden': 'true' } }),
    guildLink,
  ]);

  /* ---------- Rank (visual desain; sistem rank belum tersedia) ---------- */
  const rankCard = (
    titleArt: string,
    title: string,
    emblem: string,
    value: string,
  ): HTMLElement => {
    const cell = el('div', { class: 'rk3' });
    const h3 = el('h3');
    h3.innerHTML = `${titleArt}<span>${title}</span>`;
    const badge = el('div', { class: 'rk3-b' }, [
      el('span', { class: 'rk3-e', html: emblem }),
      el('b', { class: 'rk3-p', text: value }),
    ]);
    cell.append(h3, badge);
    return cell;
  };

  const highestEmblem = MINI_L.replace('class="mi"', 'class="mi"');
  const ranks = el('div', { class: 'pf2-ranks pf-rank pf-stats' }, [
    rankCard(art.bronze ?? '', 'Rank Saat Ini', art.bronze ?? '', 'Belum tersedia'),
    (() => {
      const cell = rankCard(art.crown ?? '', 'Rank Tertinggi', highestEmblem, 'Belum tersedia');
      const star = el('span', { class: 'rk3-s', html: LGSTAR });
      cell.append(star);
      return cell;
    })(),
    rankCard(P2_MEDAL_S, 'Medali Rank', P2_MEDAL, 'Belum tersedia'),
  ]);

  /* ---------- Prestasi ---------- */
  const achTitle = el('h3');
  achTitle.innerHTML = `${art.star ?? ''}<span>Achievement</span>`;
  const achCount = el('span', { class: 'pf2-count', text: '—' });
  const seeAll = el('a', { class: 'pf-all', attrs: { href: '/quests' } });
  seeAll.innerHTML = `Lihat Semua ${icon('arrow')}`;
  const badges = el('div', { class: 'pf2-acards' });
  badges.append(el('p', { class: 'empty', text: 'Memuat prestasi…' }));

  const achievements = el('div', { class: 'pf2-ach pf-ach' }, [
    el('header', {}, [
      el('div', { class: 'pf2-ach-title' }, [achTitle, achCount]),
      ...(isOwnProfile ? [seeAll] : []),
    ]),
    badges,
  ]);

  /* ---------- Followers / Following (sistem sosial lama) ---------- */
  const socialLink = (
    label: string,
    href: string,
    onClick: (() => void) | undefined,
  ): HTMLElement => {
    const value = el('b', { text: '—' });
    const content = [
      el('span', { class: 'lk-i', html: icon('thumb') }),
      el('span', { text: label }),
      value,
    ];
    let node: HTMLElement;
    if (onClick) {
      node = el('button', { class: 'pf2-like', attrs: { type: 'button' } }, content);
      node.addEventListener('click', onClick);
    } else {
      node = el('a', { class: 'pf2-like', attrs: { href } }, content);
    }
    return Object.assign(node, { __value: value });
  };

  const followersLink = socialLink(
    'Followers',
    '/profile/followers',
    options.onFollowersClick,
  ) as HTMLElement & { __value?: HTMLElement };
  const followingLink = socialLink(
    'Following',
    '/profile/following',
    options.onFollowingClick,
  ) as HTMLElement & { __value?: HTMLElement };

  const socialBar = el('div', { class: 'pf2-social' }, [followersLink, followingLink]);

  const card = el('section', { class: 'pf2-card pf-one' }, [
    corner('tl'),
    corner('tr'),
    corner('bl'),
    corner('br'),
    top,
    ranks,
    achievements,
  ]);

  const pf2 = el('div', { class: 'pf2' }, [card, socialBar]);
  const element = el('section', { class: 'content profile' });
  const defs = el('div', { attrs: { 'aria-hidden': 'true' } });
  defs.style.display = 'none';
  defs.innerHTML = RankDefs;
  element.append(el('h1', { class: 'sr', text: 'Profil' }), defs, pf2);

  /* ---------- Updater ---------- */
  const setLevel = (view: ProfileLevel): void => {
    const percent =
      view.progressPercent === null ? 0 : Math.max(0, Math.min(100, view.progressPercent));
    const xpLabel = view.totalXp === null ? null : formatNumber(view.totalXp);

    levelBadge.textContent = view.level === null ? 'Lv —' : `Lv ${view.level}`;
    xpFill.style.width = `${percent}%`;
    xpBar.setAttribute('aria-valuenow', String(percent));

    if (view.totalXp === null) {
      xpBar.removeAttribute('aria-valuetext');
      xpText.textContent = '— / — XP';
    } else if (view.nextLevelXp === null) {
      xpBar.setAttribute('aria-valuetext', `${xpLabel} XP`);
      xpText.textContent = `${xpLabel} XP · level maksimal`;
    } else {
      xpBar.setAttribute(
        'aria-valuetext',
        `${xpLabel} dari ${formatNumber(view.nextLevelXp)} XP`,
      );
      xpText.textContent = `${xpLabel} / ${formatNumber(view.nextLevelXp)} XP`;
    }

    const streakText = streak.querySelector('span');
    if (streakText) {
      streakText.textContent =
        view.streakDays === null ? 'Streak —' : `Streak ${formatNumber(view.streakDays)} hari`;
    }
  };

  const setAchievementsMessage = (message: string): void => {
    badges.replaceChildren(el('p', { class: 'empty', text: message }));
  };

  const setAchievementSummary = (unlocked: number | null, total: number | null): void => {
    achCount.textContent =
      unlocked === null || total === null
        ? '—'
        : `${formatNumber(unlocked)}/${formatNumber(total)}`;
  };

  const setAchievements = (items: ProfileAchievement[], emptyMessage = 'Belum ada prestasi'): void => {
    if (items.length === 0) {
      badges.replaceChildren(el('p', { class: 'empty', text: emptyMessage }));
      return;
    }

    badges.replaceChildren(
      ...items.slice(0, 9).map((achievement, index) => {
        const cardEl = el('div', {
          class: `ac${achievement.unlocked ? '' : ' locked'}`,
          attrs: {
            title: achievement.unlocked
              ? achievement.description
              : `${achievement.description} — belum terbuka`,
          },
        });
        cardEl.innerHTML = ACHIEVEMENT_ART[index % ACHIEVEMENT_ART.length] ?? '';
        cardEl.append(el('b', { text: achievement.title }));
        return cardEl;
      }),
    );
  };

  const setSocialCounts = (followers: number | null, following: number | null): void => {
    if (followersLink.__value) {
      followersLink.__value.textContent = followers === null ? '—' : formatNumber(followers);
    }
    if (followingLink.__value) {
      followingLink.__value.textContent = following === null ? '—' : formatNumber(following);
    }
  };

  return {
    element,
    setLevel,
    setAchievements,
    setAchievementsMessage,
    setAchievementSummary,
    setSocialCounts,
  };
}
