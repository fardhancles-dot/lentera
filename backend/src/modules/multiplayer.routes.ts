import { plainRoute, rpcRoute } from '../http/route.js';
import type { ParamSpec, RouteSpec } from '../http/types.js';

const subjectId: ParamSpec = { from: 'body', key: 'subjectId', as: 'p_subject_id', type: 'string', min: 1 };

/**
 * Multiplayer With Friends: undangan, matchmaking random, Masuk Cepat, lobby,
 * paket 25 soal, dan jawaban. Semua aturan bisnis ada di RPC security definer.
 */
export const multiplayerRoutes: RouteSpec[] = [
  plainRoute({
    method: 'GET',
    path: '/multiplayer/subjects',
    summary: 'Mata pelajaran aktif untuk pertandingan multiplayer',
    tag: 'Multiplayer',
    async handler(ctx) {
      const { data, error } = await ctx.db
        .from('subjects')
        .select('id, slug, name, short_name, icon_key, accent_color')
        .eq('status', 'active')
        .order('sort_order', { ascending: true });
      if (error) throw error;

      return (data ?? []).map((row) => ({
        id: String(row.id),
        slug: String(row.slug),
        name: String(row.name),
        shortName: row.short_name ? String(row.short_name) : null,
        iconKey: String(row.icon_key ?? 'book'),
        accentColor: String(row.accent_color ?? '#58CC02'),
      }));
    },
  }),

  rpcRoute({
    method: 'GET',
    path: '/multiplayer/state',
    summary: 'Status multiplayer pemain: undangan masuk, pertandingan aktif, antrean',
    tag: 'Multiplayer',
    fn: 'mp_state',
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/invites',
    summary: 'Kirim undangan pertandingan ke teman',
    tag: 'Multiplayer',
    fn: 'mp_send_invite',
    status: 201,
    params: [
      { from: 'body', key: 'toUserId', as: 'p_to_user_id', type: 'string', min: 1 },
      subjectId,
      { from: 'body', key: 'mode', as: 'p_mode', type: 'string', required: false, max: 24, default: 'Normal' },
      { from: 'body', key: 'visibility', as: 'p_visibility', type: 'string', required: false, max: 12, default: 'private' },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/invites/:inviteId/respond',
    summary: 'Terima, tolak, atau blokir undangan pertandingan',
    tag: 'Multiplayer',
    fn: 'mp_respond_invite',
    params: [
      { from: 'path', key: 'inviteId', as: 'p_invite_id', type: 'string', min: 1 },
      { from: 'body', key: 'action', as: 'p_action', type: 'string', min: 1, max: 12 },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/rooms/open',
    summary: 'Buka atau tutup room publik milik pemain',
    tag: 'Multiplayer',
    fn: 'mp_open_room',
    params: [
      subjectId,
      { from: 'body', key: 'mode', as: 'p_mode', type: 'string', required: false, max: 24, default: 'Normal' },
      { from: 'body', key: 'visibility', as: 'p_visibility', type: 'string', required: false, max: 12, default: 'private' },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/quick-join',
    summary: 'Masuk Cepat: gabung ke room publik yang tersedia',
    tag: 'Multiplayer',
    fn: 'mp_quick_join',
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/queue/tick',
    summary: 'Cari lawan random atau perbarui antrean',
    tag: 'Multiplayer',
    fn: 'mp_queue_tick',
    params: [
      subjectId,
      { from: 'body', key: 'mode', as: 'p_mode', type: 'string', required: false, max: 24, default: 'Normal' },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/queue/leave',
    summary: 'Batalkan pencarian lawan random',
    tag: 'Multiplayer',
    fn: 'mp_queue_leave',
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/matches/:matchId/start',
    summary: 'Mulai pertandingan (khusus pemilik lobby)',
    tag: 'Multiplayer',
    fn: 'mp_start_match',
    params: [{ from: 'path', key: 'matchId', as: 'p_match_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/multiplayer/matches/:matchId',
    summary: 'Status lobby dan kedua pemain',
    tag: 'Multiplayer',
    fn: 'mp_lobby_state',
    params: [{ from: 'path', key: 'matchId', as: 'p_match_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/multiplayer/matches/:matchId/questions',
    summary: 'Paket 25 soal pertandingan beserta progres kedua pemain',
    tag: 'Multiplayer',
    fn: 'mp_match_questions',
    params: [{ from: 'path', key: 'matchId', as: 'p_match_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/matches/:matchId/answers',
    summary: 'Kirim jawaban soal pertandingan; dinilai server',
    tag: 'Multiplayer',
    fn: 'mp_submit_answer',
    params: [
      { from: 'path', key: 'matchId', as: 'p_match_id', type: 'string', min: 1 },
      { from: 'body', key: 'position', as: 'p_position', type: 'integer', min: 1, max: 25 },
      { from: 'body', key: 'answer', as: 'p_answer', type: 'json' },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/matches/:matchId/heartbeat',
    summary: 'Tandai pemain masih terhubung ke pertandingan',
    tag: 'Multiplayer',
    fn: 'mp_heartbeat',
    params: [{ from: 'path', key: 'matchId', as: 'p_match_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/multiplayer/matches/:matchId/leave',
    summary: 'Keluar dari lobby atau tandai terputus dari pertandingan',
    tag: 'Multiplayer',
    fn: 'mp_leave_match',
    params: [{ from: 'path', key: 'matchId', as: 'p_match_id', type: 'string', min: 1 }],
  }),
];
