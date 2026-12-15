import { rpcRoute } from '../http/route.js';
import type { ParamSpec, RouteSpec } from '../http/types.js';

const jsonAnswer: ParamSpec = { from: 'body', key: 'answer', as: 'p_answer', type: 'json' };

/**
 * Seluruh operasi gameplay menulis lewat RPC `security definer`. Backend hanya
 * memvalidasi bentuk input lalu meneruskan token pemain, sehingga XP, Koin,
 * Hearts, Streak, dan kunci jawaban tetap tidak pernah dipercaya dari client.
 */
export const gameplayRoutes: RouteSpec[] = [
  // ── Lesson engine ────────────────────────────────────────────────────────
  rpcRoute({
    method: 'POST',
    path: '/lessons/:nodeId/attempts',
    summary: 'Mulai attempt lesson untuk satu node',
    tag: 'Lesson',
    fn: 'start_lesson',
    status: 201,
    params: [{ from: 'path', key: 'nodeId', as: 'p_node_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/lesson-attempts/:attemptId/answers',
    summary: 'Kirim jawaban; penilaian dilakukan server',
    tag: 'Lesson',
    fn: 'submit_attempt_answer',
    params: [
      { from: 'path', key: 'attemptId', as: 'p_attempt_id', type: 'string', min: 1 },
      { from: 'body', key: 'questionId', as: 'p_question_id', type: 'string', min: 1 },
      jsonAnswer,
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/lesson-attempts/:attemptId/complete',
    summary: 'Selesaikan attempt dan hitung progres + reward',
    tag: 'Lesson',
    fn: 'complete_lesson_attempt',
    params: [{ from: 'path', key: 'attemptId', as: 'p_attempt_id', type: 'string', min: 1 }],
  }),

  // ── Practice engine ──────────────────────────────────────────────────────
  rpcRoute({
    method: 'POST',
    path: '/practice/sessions',
    summary: 'Mulai sesi latihan untuk satu mode',
    tag: 'Latihan',
    fn: 'start_practice',
    status: 201,
    params: [
      {
        from: 'body',
        key: 'mode',
        as: 'p_mode',
        type: 'string',
        min: 1,
      },
      { from: 'body', key: 'courseId', as: 'p_course_id', type: 'string', min: 1 },
      { from: 'body', key: 'unitId', as: 'p_unit_id', type: 'string', required: false },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/practice/sessions/:sessionId/answers',
    summary: 'Kirim jawaban latihan beserta durasi menjawab',
    tag: 'Latihan',
    fn: 'submit_practice_answer',
    params: [
      { from: 'path', key: 'sessionId', as: 'p_session_id', type: 'string', min: 1 },
      { from: 'body', key: 'questionId', as: 'p_question_id', type: 'string', min: 1 },
      jsonAnswer,
      { from: 'body', key: 'elapsedMs', as: 'p_elapsed_ms', type: 'integer', min: 0, max: 600_000 },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/practice/sessions/:sessionId/complete',
    summary: 'Selesaikan sesi latihan dan berikan XP sekali',
    tag: 'Latihan',
    fn: 'complete_practice_session',
    params: [{ from: 'path', key: 'sessionId', as: 'p_session_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/practice/review-sessions',
    summary: 'Mulai sesi review terjadwal (spaced repetition)',
    tag: 'Latihan',
    fn: 'start_scheduled_review',
    status: 201,
    params: [{ from: 'body', key: 'courseId', as: 'p_course_id', type: 'string', min: 1 }],
  }),

  // ── Player state & wallet ────────────────────────────────────────────────
  rpcRoute({
    method: 'GET',
    path: '/me/player-state',
    summary: 'Snapshot progres pemain (level, XP, Hearts, Streak)',
    tag: 'Pemain',
    fn: 'get_player_state',
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/wallet',
    summary: 'Saldo dan riwayat transaksi pemain',
    tag: 'Pemain',
    fn: 'get_my_wallet',
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/hearts/refill',
    summary: 'Isi ulang Hearts memakai Koin',
    tag: 'Pemain',
    fn: 'refill_hearts',
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/diamonds/exchange',
    summary: 'Tukar Diamond menjadi Koin',
    tag: 'Pemain',
    fn: 'exchange_diamonds_to_coins',
    params: [{ from: 'body', key: 'diamonds', as: 'p_diamonds', type: 'integer', min: 1, max: 100_000 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/daily-goal',
    summary: 'Target harian dan progres hari ini',
    tag: 'Pemain',
    fn: 'get_my_daily_goal',
  }),

  rpcRoute({
    method: 'POST',
    path: '/study-sessions/ping',
    summary: 'Catat sesi belajar aktif',
    tag: 'Pemain',
    fn: 'ping_study_session',
    params: [{ from: 'body', key: 'attemptId', as: 'p_attempt_id', type: 'string', min: 1 }],
  }),

  // ── Mastery ──────────────────────────────────────────────────────────────
  rpcRoute({
    method: 'GET',
    path: '/me/mastery',
    summary: 'Ringkasan penguasaan soal dan jadwal review',
    tag: 'Mastery',
    fn: 'get_my_mastery',
  }),

  // ── Rewards, shop, inventory ─────────────────────────────────────────────
  rpcRoute({
    method: 'GET',
    path: '/me/quests',
    summary: 'Quest harian dan mingguan pemain',
    tag: 'Hadiah',
    fn: 'get_my_quests',
  }),

  rpcRoute({
    method: 'POST',
    path: '/quests/:questId/claim',
    summary: 'Klaim hadiah quest',
    tag: 'Hadiah',
    fn: 'claim_quest_reward',
    params: [{ from: 'path', key: 'questId', as: 'p_quest_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/achievements',
    summary: 'Daftar achievement pemain',
    tag: 'Hadiah',
    fn: 'get_my_achievements',
  }),

  rpcRoute({
    method: 'GET',
    path: '/shop',
    summary: 'Katalog toko',
    tag: 'Hadiah',
    fn: 'get_shop_catalog',
  }),

  rpcRoute({
    method: 'POST',
    path: '/shop/items/:itemId/purchase',
    summary: 'Beli item toko',
    tag: 'Hadiah',
    fn: 'purchase_shop_item',
    params: [{ from: 'path', key: 'itemId', as: 'p_item_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/quick-items',
    summary: 'Slot item cepat pemain',
    tag: 'Hadiah',
    fn: 'get_quick_items',
  }),

  rpcRoute({
    method: 'PUT',
    path: '/me/quick-items/:slot',
    summary: 'Pasang item ke slot cepat',
    tag: 'Hadiah',
    fn: 'set_quick_item',
    params: [
      { from: 'path', key: 'slot', as: 'p_slot', type: 'integer', min: 1, max: 4 },
      { from: 'body', key: 'itemId', as: 'p_item_id', type: 'string', min: 1 },
    ],
  }),

  rpcRoute({
    method: 'DELETE',
    path: '/me/quick-items/:slot',
    summary: 'Kosongkan slot item cepat',
    tag: 'Hadiah',
    fn: 'clear_quick_item',
    params: [{ from: 'path', key: 'slot', as: 'p_slot', type: 'integer', min: 1, max: 4 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/items/hint',
    summary: 'Pakai item bantuan pada satu soal',
    tag: 'Hadiah',
    fn: 'use_hint_item',
    params: [
      { from: 'body', key: 'itemId', as: 'p_item_id', type: 'string', min: 1 },
      { from: 'body', key: 'contextType', as: 'p_context_type', type: 'string', min: 1 },
      { from: 'body', key: 'contextId', as: 'p_context_id', type: 'string', min: 1 },
      { from: 'body', key: 'questionId', as: 'p_question_id', type: 'string', min: 1 },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/items/heart-shield',
    summary: 'Aktifkan Perisai Hati pada satu attempt',
    tag: 'Hadiah',
    fn: 'activate_heart_shield',
    params: [
      { from: 'body', key: 'itemId', as: 'p_item_id', type: 'string', min: 1 },
      { from: 'body', key: 'attemptId', as: 'p_attempt_id', type: 'string', min: 1 },
      { from: 'body', key: 'questionId', as: 'p_question_id', type: 'string', min: 1 },
    ],
  }),

  rpcRoute({
    method: 'GET',
    path: '/lesson-attempts/:attemptId/heart-shield',
    summary: 'Status Perisai Hati pada attempt',
    tag: 'Hadiah',
    fn: 'get_heart_shield_status',
    params: [{ from: 'path', key: 'attemptId', as: 'p_attempt_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'DELETE',
    path: '/heart-shields/:activationId',
    summary: 'Batalkan aktivasi Perisai Hati',
    tag: 'Hadiah',
    fn: 'cancel_heart_shield',
    params: [
      { from: 'path', key: 'activationId', as: 'p_activation_id', type: 'string', min: 1 },
    ],
  }),

  rpcRoute({
    method: 'GET',
    path: '/me/inventory',
    summary: 'Isi tas item pemain',
    tag: 'Hadiah',
    fn: 'get_my_inventory',
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/inventory/:itemId/use',
    summary: 'Pakai item dari tas',
    tag: 'Hadiah',
    fn: 'use_inventory_item',
    params: [{ from: 'path', key: 'itemId', as: 'p_item_id', type: 'string', min: 1 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/learning-nodes/:nodeId/reward/claim',
    summary: 'Klaim hadiah node level',
    tag: 'Hadiah',
    fn: 'claim_reward_node',
    params: [{ from: 'path', key: 'nodeId', as: 'p_node_id', type: 'string', min: 1 }],
  }),

  // ── Friends Quest ────────────────────────────────────────────────────────
  rpcRoute({
    method: 'GET',
    path: '/friend-quests',
    summary: 'Daftar Friends Quest pemain',
    tag: 'Friends Quest',
    fn: 'get_my_friend_quests',
  }),

  rpcRoute({
    method: 'POST',
    path: '/friend-quests',
    summary: 'Buat Friends Quest baru',
    tag: 'Friends Quest',
    fn: 'create_friend_quest',
    status: 201,
    params: [
      { from: 'body', key: 'title', as: 'p_title', type: 'string', min: 3, max: 80 },
      { from: 'body', key: 'targetXp', as: 'p_target_xp', type: 'integer', min: 10, max: 100_000 },
      { from: 'body', key: 'rewardXp', as: 'p_reward_xp', type: 'integer', min: 0, max: 10_000 },
      { from: 'body', key: 'rewardCoins', as: 'p_reward_coins', type: 'integer', min: 0, max: 10_000 },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/friend-quests/join',
    summary: 'Gabung Friends Quest memakai kode undangan',
    tag: 'Friends Quest',
    fn: 'join_friend_quest',
    params: [{ from: 'body', key: 'code', as: 'p_code', type: 'string', min: 3, max: 16 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/friend-quests/:questId/claim',
    summary: 'Klaim hadiah Friends Quest',
    tag: 'Friends Quest',
    fn: 'claim_friend_quest_reward',
    params: [{ from: 'path', key: 'questId', as: 'p_quest_id', type: 'string', min: 1 }],
  }),

  // ── Music & public content ───────────────────────────────────────────────
  rpcRoute({
    method: 'GET',
    path: '/music/active',
    summary: 'Musik latar aktif',
    tag: 'Konten',
    auth: 'public',
    fn: 'get_background_music',
  }),

  rpcRoute({
    method: 'GET',
    path: '/content/site',
    summary: 'Konten situs publik (branding, pengaturan, halaman)',
    tag: 'Konten',
    auth: 'public',
    fn: 'get_public_site_content',
  }),

  rpcRoute({
    method: 'GET',
    path: '/content/pages/:slug',
    summary: 'Halaman publik berdasarkan slug',
    tag: 'Konten',
    auth: 'public',
    fn: 'get_public_page',
    params: [{ from: 'path', key: 'slug', as: 'p_slug', type: 'string', min: 1, max: 120 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/content/announcements',
    summary: 'Pengumuman yang sedang aktif',
    tag: 'Konten',
    auth: 'public',
    fn: 'get_active_announcements',
  }),
];
