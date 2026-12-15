import { rpcRoute } from '../http/route.js';
import type { RouteSpec } from '../http/types.js';

/** Dashboard staff: otorisasi tetap dicek di setiap RPC (`is_staff()`). */
export const developerRoutes: RouteSpec[] = [
  rpcRoute({
    method: 'GET',
    path: '/developer/overview',
    summary: 'Overview metrik untuk staf developer',
    tag: 'Developer',
    fn: 'get_developer_overview',
  }),

  rpcRoute({
    method: 'GET',
    path: '/developer/users',
    summary: 'Cari pemain untuk Reward Center',
    tag: 'Developer',
    fn: 'get_developer_users',
    params: [{ from: 'query', key: 'query', as: 'p_query', type: 'string', min: 1, max: 80 }],
  }),

  rpcRoute({
    method: 'GET',
    path: '/developer/audit-logs',
    summary: 'Audit log terbaru',
    tag: 'Developer',
    fn: 'get_audit_logs',
    params: [{ from: 'query', key: 'limit', as: 'p_limit', type: 'integer', min: 1, max: 100, default: 30 }],
  }),

  rpcRoute({
    method: 'POST',
    path: '/developer/rewards',
    summary: 'Berikan Koin/XP ke satu pemain',
    tag: 'Developer',
    fn: 'grant_reward',
    params: [
      { from: 'body', key: 'userId', as: 'p_user_id', type: 'string', min: 1 },
      { from: 'body', key: 'coins', as: 'p_coins', type: 'integer', min: 0, max: 1_000_000 },
      { from: 'body', key: 'xp', as: 'p_xp', type: 'integer', min: 0, max: 1_000_000 },
      { from: 'body', key: 'reason', as: 'p_reason', type: 'string', min: 3, max: 500 },
    ],
  }),

  rpcRoute({
    method: 'POST',
    path: '/developer/notifications',
    summary: 'Broadcast notifikasi ke penerima yang dipilih',
    tag: 'Developer',
    fn: 'broadcast_notification',
    params: [
      { from: 'body', key: 'title', as: 'p_title', type: 'string', min: 3, max: 120 },
      { from: 'body', key: 'body', as: 'p_body', type: 'string', min: 3, max: 1000 },
      { from: 'body', key: 'link', as: 'p_link', type: 'string', required: false, max: 2048 },
    ],
  }),
];
