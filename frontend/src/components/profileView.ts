import { avatar } from './avatar';
import { art, icon } from './designArt';
import { showToast } from './toast';
import { el, formatDate, formatNumber } from '../utils/dom';

/**
 * One profile layout for both `/profile` (own account) and `/players/:username`
 * (a visited player). The markup is the design that already powered the own
 * profile page; the only read-only differences are the edit affordances and the
 * social controls shown in their place.
 */

/** Ilustrasi badge prestasi memakai aset yang sama dengan desain Profil. */
const ACHIEVEMENT_ART = ['medal1', 'hexbook', 'hexgreen', 'hexcal', 'crown'];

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

export function createProfileView(options: ProfileViewOptions): ProfileViewHandle {
  const { identity, isOwnProfile } = options;

  /* ---------- Hero ---------- */
  const back = el('a', { class: 'pf-back', attrs: { href: options.backHref ?? '/app' } });
  back.innerHTML = `${icon('chevl')}Profil`;

  const hero = el('section', { class: 'hero pf-hero' }, [
    back,
    el('h1', { class: 'name', text: 'Profil' }),
    el('p', { class: 'sub', text: 'Lihat informasi akun dan pencapaianmu di sini!' }),
  ]);

  /* ---------- Kartu pengguna ---------- */
  const avatarSlot = el('div', { class: 'pf-av' }, [
    avatar(identity.avatarKey, 'xl', identity.avatarUrl),
  ]);

  if (isOwnProfile) {
    const editIcon = el('a', {
      class: 'pf-edit',
      attrs: { href: '/profile/edit', 'aria-label': 'Edit profil', title: 'Edit profil' },
    });
    editIcon.innerHTML = icon('pencil');
    avatarSlot.append(editIcon);
  }

  const copy = el('button', {
    class: 'pf-copy',
    attrs: { type: 'button', 'aria-label': 'Salin username', title: 'Salin username' },
  });
  copy.innerHTML = icon('copy');
  copy.addEventListener('click', () => {
    void navigator.clipboard
      ?.writeText(identity.username)
      .then(() => showToast('Username disalin.', 'success'))
      .catch(() => showToast('Username tidak bisa disalin.', 'error'));
  });

  // The right side of the identity row: owner tools, or the visitor's social
  // controls. Both occupy the same slot in the same layout.
  const rowAction = isOwnProfile
    ? (() => {
        const editButton = el('a', { class: 'pf-btn', attrs: { href: '/profile/edit' } });
        editButton.innerHTML = `${icon('pencil')}Edit Profil`;
        return editButton;
      })()
    : (options.actions ?? null);

  const levelBadge = el('b', { class: 'lv', text: 'Lv —' });
  const xpBar = el('i', { class: 'bar' });
  const xpFill = el('u');
  xpBar.append(xpFill);
  xpBar.setAttribute('role', 'progressbar');
  xpBar.setAttribute('aria-label', 'Progres XP');
  xpBar.setAttribute('aria-valuemin', '0');
  xpBar.setAttribute('aria-valuemax', '100');
  xpBar.setAttribute('aria-valuenow', '0');
  const xpText = el('span', { text: '— / — XP' });

  const join = el('span', { class: 'join' });
  const paintJoin = (): void => {
    join.innerHTML = `${icon('cal')}Bergabung ${
      identity.joinedAt ? formatDate(identity.joinedAt) : '—'
    }`;
  };
  paintJoin();

  const accountId =
    identity.accountNumber === null ? '' : String(identity.accountNumber).replace(/\D/g, '');
  const idChip = accountId
    ? el('span', { class: 'join pf-id', text: `ID ${accountId}` })
    : null;

  const socialButton = (
    label: string,
    href: string,
    onClick: (() => void) | undefined,
  ): HTMLElement => {
    if (onClick) {
      const button = el('button', { class: 'pf-btn', attrs: { type: 'button' }, text: label });
      button.addEventListener('click', onClick);
      return button;
    }
    return el('a', { class: 'pf-btn', attrs: { href }, text: label });
  };

  const followersLink = socialButton(
    'Followers —',
    '/profile/followers',
    options.onFollowersClick,
  );
  const followingLink = socialButton(
    'Following —',
    '/profile/following',
    options.onFollowingClick,
  );

  const info = el('div', { class: 'pf-info' }, [
    el('div', { class: 'pf-row' }, [
      el('div', {}, [
        el('h2', { text: identity.displayName }),
        el('p', { class: 'pf-h' }, [`@${identity.username}`, copy]),
        idChip,
      ]),
      rowAction,
    ]),
    el('div', { class: 'xp' }, [levelBadge, xpBar, xpText]),
    join,
    el('div', { style: { display: 'flex', gap: '0.5rem', flexWrap: 'wrap' } }, [
      followersLink,
      followingLink,
    ]),
  ]);

  /* ---------- Ranked: visual desain, tanpa sistem rank ---------- */
  const rankTitle = el('h3');
  rankTitle.innerHTML = `${art.trophy ?? ''}<span>Ranked</span>`;

  const rankBadge = el('div', { class: 'rk-b' });
  rankBadge.innerHTML = art.bronze ?? '';
  rankBadge.append(
    el('div', {}, [
      el('b', { text: 'Belum tersedia' }),
      el('small', { text: 'Poin rank belum ada' }),
    ]),
  );

  const rankTop = el('div', { class: 'rk-t' }, [
    el('span', { html: art.barsv ?? '' }),
    el('b', { text: '—' }),
    el('small', { html: 'Peringkatmu<br>saat ini' }),
  ]);

  const rank = el('div', { class: 'pf-rank' }, [
    rankTitle,
    el('div', { class: 'rk' }, [rankBadge, el('i', { class: 'cc-sep' }), rankTop]),
  ]);

  const userCard = el('section', { class: 'pf-one' }, [
    el('div', { class: 'pf-user' }, [avatarSlot, info]),
    rank,
  ]);

  /* ---------- Statistik akun ---------- */
  const statXp = el('b', { text: '—' });
  const statLevel = el('b', { text: '—' });
  const statAchievements = el('b', { text: '—' });
  const statStreak = el('b', { text: '—' });

  const statCell = (cls: string, artKey: string, label: string, value: HTMLElement): HTMLElement => {
    const cell = el('div', { class: cls });
    cell.innerHTML = art[artKey] ?? '';
    cell.append(el('span', {}, [el('small', { text: label }), value]));
    return cell;
  };

  const statsTitle = el('h3');
  statsTitle.innerHTML = `${art.bookgreen ?? ''}<span>Statistik Akun</span>`;

  const stats = el('section', { class: 'pf-stats' }, [
    statsTitle,
    statCell('sa', 'trophy', 'Total XP', statXp),
    statCell('sb', 'star', 'Level', statLevel),
    statCell('sc', 'okc', 'Prestasi', statAchievements),
    statCell('sd', 'clockg', 'Streak', statStreak),
  ]);

  /* ---------- Prestasi ---------- */
  const achTitle = el('h3');
  achTitle.innerHTML = `${art.star ?? ''}<span>Prestasi</span>`;

  const seeAll = el('a', { class: 'pf-all', attrs: { href: '/quests' } });
  seeAll.innerHTML = `Lihat Semua ${icon('arrow')}`;

  const badges = el('div', { class: 'pf-badges' });
  badges.append(el('p', { class: 'empty', text: 'Memuat prestasi…' }));

  const achievements = el('section', { class: 'pf-ach' }, [
    el('header', {}, isOwnProfile ? [achTitle, seeAll] : [achTitle]),
    badges,
  ]);

  const main = el('div', { class: 'pf-main' }, [userCard, stats, achievements]);
  const element = el('section', { class: 'content profile' }, [hero, main]);

  /* ---------- Updaters ---------- */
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
      statXp.textContent = '—';
      statLevel.textContent = '—';
    } else if (view.nextLevelXp === null) {
      xpBar.setAttribute('aria-valuetext', `${xpLabel} XP`);
      xpText.textContent = `${xpLabel} XP · level maksimal`;
      statXp.textContent = xpLabel;
      statLevel.textContent = view.level === null ? '—' : String(view.level);
    } else {
      xpBar.setAttribute(
        'aria-valuetext',
        `${xpLabel} dari ${formatNumber(view.nextLevelXp)} XP`,
      );
      xpText.textContent = `${xpLabel} / ${formatNumber(view.nextLevelXp)} XP`;
      statXp.textContent = xpLabel;
      statLevel.textContent = view.level === null ? '—' : String(view.level);
    }

    statStreak.textContent =
      view.streakDays === null ? '—' : `${formatNumber(view.streakDays)} hari`;
  };

  const setAchievementsMessage = (message: string): void => {
    badges.replaceChildren(el('p', { class: 'empty', text: message }));
  };

  const setAchievementSummary = (unlocked: number | null, total: number | null): void => {
    statAchievements.textContent =
      unlocked === null || total === null
        ? '—'
        : `${formatNumber(unlocked)}/${formatNumber(total)}`;
  };

  const setAchievements = (items: ProfileAchievement[], emptyMessage = 'Belum ada prestasi'): void => {
    if (items.length === 0) {
      const empty = el('div', { class: 'pf-b' });
      empty.innerHTML = art.medal1 ?? '';
      empty.append(el('b', { text: emptyMessage }));
      badges.replaceChildren(empty);
      return;
    }

    badges.replaceChildren(
      ...items.slice(0, 10).map((achievement, index) => {
        const badge = el('div', {
          class: 'pf-b',
          attrs: {
            title: achievement.unlocked
              ? achievement.description
              : `${achievement.description} — belum terbuka`,
          },
        });
        badge.innerHTML = art[ACHIEVEMENT_ART[index % ACHIEVEMENT_ART.length]!] ?? '';
        badge.append(el('b', { text: achievement.title }));
        return badge;
      }),
    );
  };

  const setSocialCounts = (followers: number | null, following: number | null): void => {
    followersLink.textContent = `Followers ${followers === null ? '—' : formatNumber(followers)}`;
    followingLink.textContent = `Following ${following === null ? '—' : formatNumber(following)}`;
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
