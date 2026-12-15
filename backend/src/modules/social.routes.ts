import { plainRoute, rpcRoute } from '../http/route.js';
import type { RouteSpec } from '../http/types.js';

export const socialRoutes: RouteSpec[] = [
  rpcRoute({
    method: 'GET',
    path: '/players/search',
    summary: 'Cari pemain berdasarkan username atau nama tampilan',
    tag: 'Sosial',
    fn: 'search_players',
    params: [{ from: 'query', key: 'q', as: 'p_query', type: 'string', min: 1, max: 60 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/players/:username/follow',
    summary: 'Ikuti pemain lain',
    tag: 'Sosial',
    fn: 'follow_player',
    params: [{ from: 'path', key: 'username', as: 'p_username', type: 'string', min: 1, max: 32 }],
  }),

  rpcRoute({
    method: 'DELETE',
    path: '/players/:userId/follow',
    summary: 'Berhenti mengikuti pemain',
    tag: 'Sosial',
    fn: 'unfollow_player',
    params: [{ from: 'path', key: 'userId', as: 'p_user_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/players/suggestions',
    summary: 'Saran pemain untuk diikuti',
    tag: 'Sosial',
    fn: 'get_follow_suggestions',
    params: [{ from: 'query', key: 'limit', as: 'p_limit', type: 'integer', min: 1, max: 50, default: 12 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/new-followers',
    summary: 'Pengikut baru pemain',
    tag: 'Sosial',
    fn: 'get_new_followers',
    params: [{ from: 'query', key: 'limit', as: 'p_limit', type: 'integer', min: 1, max: 100, default: 30 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/players/:username/followers',
    summary: 'Daftar pengikut pemain',
    tag: 'Sosial',
    fn: 'get_followers',
    params: [{ from: 'path', key: 'username', as: 'p_username', type: 'string', min: 1, max: 32 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/players/:username/following',
    summary: 'Daftar akun yang diikuti pemain',
    tag: 'Sosial',
    fn: 'get_following',
    params: [{ from: 'path', key: 'username', as: 'p_username', type: 'string', min: 1, max: 32 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/friend-requests',
    summary: 'Kirim permintaan pertemanan',
    tag: 'Sosial',
    fn: 'send_friend_request',
    status: 201,
    params: [{ from: 'body', key: 'username', as: 'p_username', type: 'string', min: 1, max: 32 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/friend-requests/:requestId/respond',
    summary: 'Terima atau tolak permintaan pertemanan',
    tag: 'Sosial',
    fn: 'respond_friend_request',
    params: [
      { from: 'path', key: 'requestId', as: 'p_request_id', type: 'string', min: 1 },
      { from: 'body', key: 'accept', as: 'p_accept', type: 'boolean' },
    ],
  }),

  rpcRoute({
    method: 'DELETE',
    path: '/friends/:userId',
    summary: 'Hapus pertemanan',
    tag: 'Sosial',
    fn: 'remove_friend',
    params: [{ from: 'path', key: 'userId', as: 'p_user_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/friends',
    summary: 'Daftar teman pemain',
    tag: 'Sosial',
    fn: 'get_my_friends',
  }),

  rpcRoute({
    method: 'GET',
    path: '/players/:username/friend-profile',
    summary: 'Profil publik pemain sesuai pengaturan privasi',
    tag: 'Sosial',
    fn: 'get_friend_profile',
    params: [{ from: 'path', key: 'username', as: 'p_username', type: 'string', min: 1, max: 32 }],
  }),

  plainRoute({
    method: 'GET',
    path: '/reference/player-levels',
    summary: 'Ambang XP setiap level pemain',
    tag: 'Sosial',
    async handler(ctx) {
      const { data, error } = await ctx.db
        .from('player_levels')
        .select('level, xp_required')
        .order('level', { ascending: true });
      if (error) throw error;

      return (data ?? [])
        .map((row) => ({ level: Number(row.level), xpRequired: Number(row.xp_required) }))
        .filter((row) => Number.isFinite(row.level) && Number.isFinite(row.xpRequired));
    },
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/friend-activity',
    summary: 'Aktivitas teman terbaru',
    tag: 'Sosial',
    fn: 'get_friend_activity',
    params: [{ from: 'query', key: 'limit', as: 'p_limit', type: 'integer', min: 1, max: 50, default: 20 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/leaderboard',
    summary: 'Peringkat global atau teman',
    tag: 'Sosial',
    fn: 'get_leaderboard',
    params: [
      { from: 'query', key: 'scope', as: 'p_scope', type: 'string', min: 6, max: 7 },
    ],
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/league',
    summary: 'Liga mingguan pemain',
    tag: 'Sosial',
    fn: 'get_my_league',
  }),

  rpcRoute({
    method: 'POST',
    path: '/leagues/:weekStart/claim',
    summary: 'Klaim hadiah liga mingguan',
    tag: 'Sosial',
    fn: 'claim_league_reward',
    params: [{ from: 'path', key: 'weekStart', as: 'p_week_start', type: 'string', min: 10, max: 10 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/events/active',
    summary: 'Event mingguan yang sedang aktif',
    tag: 'Sosial',
    fn: 'get_active_event',
  }),

  rpcRoute({
    method: 'POST',
    path: '/events/active/claim',
    summary: 'Klaim hadiah event aktif',
    tag: 'Sosial',
    fn: 'claim_event_reward',
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/notifications',
    summary: 'Notifikasi pemain',
    tag: 'Notifikasi',
    fn: 'get_my_notifications',
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/notifications/read',
    summary: 'Tandai satu atau semua notifikasi sebagai dibaca',
    tag: 'Notifikasi',
    fn: 'mark_notifications_read',
    params: [{ from: 'body', key: 'id', as: 'p_id', type: 'string', required: false }],
  }),

  rpcRoute({
    method: 'DELETE',
    path: '/me/notifications/read',
    summary: 'Hapus semua notifikasi yang sudah dibaca',
    tag: 'Notifikasi',
    fn: 'delete_my_read_notifications',
  }),

  rpcRoute({
    method: 'DELETE',
    path: '/me/notifications/:id',
    summary: 'Hapus satu notifikasi',
    tag: 'Notifikasi',
    fn: 'delete_my_notification',
    params: [{ from: 'path', key: 'id', as: 'p_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/notification-indicators',
    summary: 'Indikator lonceng, inbox, dan achievement',
    tag: 'Notifikasi',
    fn: 'get_notification_indicators',
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/achievements/seen',
    summary: 'Tandai achievement baru sudah dilihat',
    tag: 'Notifikasi',
    fn: 'mark_achievements_seen',
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/inbox/read',
    summary: 'Tandai inbox notifikasi sudah dibaca',
    tag: 'Notifikasi',
    fn: 'mark_inbox_notifications_read',
  }),
];
