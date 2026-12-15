import type { PageModule } from '../app/router';
import { createProfileView } from '../components/profileView';
import { renderAppLayout } from '../layouts/appLayout';
import { socialService } from '../services/social.service';
import { playerStore, type PlayerStoreState } from '../stores/player.store';
import { rewardsStore } from '../stores/rewards.store';
import { sessionStore } from '../stores/session.store';

const meta = { title: 'Profil' };

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  const { profile } = user;
  const displayName = profile.display_name || profile.username;

  let disposed = false;
  ctx.onCleanup(() => {
    disposed = true;
  });

  /* ---------- Satu komponen desain untuk profil sendiri ---------- */
  const view = createProfileView({
    isOwnProfile: true,
    identity: {
      displayName,
      username: profile.username,
      accountNumber: profile.account_number ?? null,
      avatarKey: profile.avatar_key,
      avatarUrl: profile.avatar_url,
      joinedAt: profile.created_at ?? null,
    },
    backHref: '/app',
  });

  renderAppLayout(ctx, { active: 'profile', title: 'Profil', content: view.element });

  /* ---------- Data pemain ---------- */
  const paintLevel = (state: PlayerStoreState): void => {
    const data = state.data;
    if (!data) return;

    view.setLevel({
      level: data.level.level,
      totalXp: data.totalXp,
      nextLevelXp: data.level.nextLevelXp,
      progressPercent: data.level.progressPercent,
      streakDays: data.streak.current,
    });
  };

  ctx.onCleanup(playerStore.subscribe(paintLevel));
  paintLevel(playerStore.getState());
  void playerStore.load();

  const paintAchievements = (): void => {
    const board = rewardsStore.getState().achievements;

    if (rewardsStore.getState().achievementsStatus === 'error') {
      view.setAchievementsMessage('Prestasi gagal dimuat. Buka Misi untuk mencoba lagi.');
      return;
    }

    if (!board) return;

    view.setAchievementSummary(board.unlockedCount, board.total);
    view.setAchievements(
      board.achievements.map((achievement) => ({
        title: achievement.title,
        description: achievement.description,
        unlocked: Boolean(achievement.unlockedAt),
      })),
    );
  };

  paintAchievements();
  void rewardsStore.loadAchievements().then(() => {
    if (!disposed) paintAchievements();
  });

  /* ---------- Followers / Following (sistem sosial lama) ---------- */
  void socialService
    .getFriendProfile(profile.username)
    .then((data) => {
      if (disposed) return;
      view.setSocialCounts(data.followersCount, data.followingCount);
    })
    .catch(() => {
      if (disposed) return;
      view.setSocialCounts(null, null);
    });

}

export { meta, render };
