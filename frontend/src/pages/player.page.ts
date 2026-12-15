import type { PageModule } from '../app/router';
import { createFollowButton, createFollowPanel, type FollowPanelHandle } from '../components/follow';
import { icon } from '../components/icons';
import { createProfileView } from '../components/profileView';
import { showToast } from '../components/toast';
import { renderAppLayout } from '../layouts/appLayout';
import { socialService } from '../services/social.service';
import type { FriendProfile } from '../types/social';
import { el } from '../utils/dom';

const meta = { title: 'Profil' };

/**
 * Profil teman memakai komponen desain yang sama dengan profil sendiri
 * (`createProfileView`). Halaman ini hanya menyiapkan data pemilik profil dan
 * kontrol sosial milik pengunjung; tidak ada tombol edit atau pengaturan akun.
 */

function actionSlot(profile: FriendProfile, reload: () => void): HTMLElement {
  const slot = el('span', {
    class: 'player-actions',
    style: { display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' },
  });

  if (profile.isFriend) {
    slot.append(el('span', { class: 'badge', text: 'Teman' }));

    const remove = el('button', { class: 'btn btn--ghost btn--sm', attrs: { type: 'button' } }, [
      icon('users', 16),
      'Hapus teman',
    ]);
    remove.addEventListener('click', () => {
      if (!window.confirm(`Hapus ${profile.displayName} dari daftar teman?`)) return;
      remove.disabled = true;
      void socialService
        .removeFriend(profile.userId)
        .then(() => {
          showToast('Teman dihapus.', 'success');
          reload();
        })
        .catch((error: unknown) => {
          remove.disabled = false;
          showToast(error instanceof Error ? error.message : 'Gagal menghapus teman.', 'error');
        });
    });
    slot.append(remove);
    return slot;
  }

  slot.append(
    createFollowButton({
      userId: profile.userId,
      username: profile.username,
      isFollowing: profile.isFollowing,
      onChange: () => reload(),
    }),
  );

  if (profile.followsYou) {
    slot.append(el('span', { class: 'badge badge--muted', text: 'Mengikuti kamu' }));
  }

  return slot;
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const username = ctx.params.username ?? '';
  let disposed = false;
  let followPanel: FollowPanelHandle | null = null;
  let followDialog: HTMLElement | null = null;

  const closeNetwork = (): void => {
    followPanel?.destroy();
    followPanel = null;
    followDialog?.remove();
    followDialog = null;
  };

  const openNetwork = (): void => {
    if (followDialog) return;

    followPanel = createFollowPanel({ username });
    const close = el('button', { class: 'btn btn--secondary btn--sm', attrs: { type: 'button' } }, [
      'Tutup',
    ]);

    const backdrop = el(
      'div',
      { class: 'dialog-backdrop' },
      [
        el(
          'div',
          { class: 'dialog', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Jejaring' } },
          [followPanel.element, el('div', { class: 'dialog__actions' }, [close])],
        ),
      ],
    );

    const onKey = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') closeNetwork();
    };

    close.addEventListener('click', closeNetwork);
    backdrop.addEventListener('click', (event) => {
      if (event.target === backdrop) closeNetwork();
    });
    document.addEventListener('keydown', onKey);
    followDialog = backdrop;
    document.body.append(backdrop);
    close.focus();

    const destroy = followPanel.destroy;
    followPanel.destroy = () => {
      document.removeEventListener('keydown', onKey);
      destroy();
    };
  };

  ctx.onCleanup(() => {
    disposed = true;
    closeNetwork();
  });

  const slot = el('div', { class: 'loading-screen' }, [
    el('span', { class: 'spinner' }),
    el('p', { text: 'Memuat profil…' }),
  ]);

  // Wadah ini sudah memakai kelas desain agar komponen profil dapat dipasang
  // tanpa membungkusnya lagi ketika data siap.
  const content = el('section', { class: 'content profile' }, [slot]);

  const load = (): void => {
    closeNetwork();
    slot.className = 'loading-screen';
    slot.replaceChildren(el('span', { class: 'spinner' }), el('p', { text: 'Memuat profil…' }));
    content.replaceChildren(slot);

    void socialService
      .getFriendProfile(username)
      .then((profile) => {
        if (disposed || !content.isConnected) return;

        if (profile.isSelf) {
          ctx.navigate('/profile', { replace: true });
          return;
        }

        document.title = `${profile.displayName} · Lentera`;

        const view = createProfileView({
          isOwnProfile: false,
          identity: {
            displayName: profile.displayName,
            username: profile.username,
            accountNumber: profile.accountNumber,
            avatarKey: profile.avatarKey,
            avatarUrl: profile.avatarUrl,
            joinedAt: profile.createdAt || null,
          },
          backHref: '/friends',
          actions: actionSlot(profile, load),
          onFollowersClick: openNetwork,
          onFollowingClick: openNetwork,
        });

        view.setLevel({
          level: profile.level,
          totalXp: profile.totalXp,
          nextLevelXp: profile.nextLevelXp,
          progressPercent: profile.levelProgressPercent,
          streakDays: profile.currentStreak,
        });
        view.setSocialCounts(profile.followersCount, profile.followingCount);
        view.setAchievementSummary(profile.achievements, profile.achievementsTotal);
        view.setAchievements(
          profile.achievementList.map((achievement) => ({
            title: achievement.title,
            description: achievement.description,
            unlocked: Boolean(achievement.unlockedAt),
          })),
          profile.achievementsVisible ? 'Belum ada prestasi' : 'Prestasi disembunyikan',
        );

        content.replaceChildren(...Array.from(view.element.childNodes));
      })
      .catch((error: unknown) => {
        if (disposed || !content.isConnected) return;
        document.title = 'Profil · Lentera';
        const retry = el('button', { class: 'btn btn--secondary', attrs: { type: 'button' } }, [
          icon('refresh', 18),
          'Coba lagi',
        ]);
        retry.addEventListener('click', load);
        content.replaceChildren(
          el('div', { class: 'card empty-state' }, [
            el('span', { class: 'empty-state__art' }, [icon('user', 34)]),
            el('h2', { class: 'empty-state__title', text: 'Profil tidak dapat dimuat' }),
            el('p', {
              class: 'empty-state__body',
              text: error instanceof Error ? error.message : 'Pemain mungkin tidak ada.',
            }),
            el('div', { class: 'empty-state__actions' }, [
              el('a', { class: 'btn btn--secondary', attrs: { href: '/friends' } }, [
                'Kembali ke Teman',
              ]),
              retry,
            ]),
          ]),
        );
      });
  };

  renderAppLayout(ctx, { active: 'profile', title: 'Profil', content });
  load();
}

export { meta, render };
