import { backendEnv } from '../config/env.js';
import { isSupabaseConfigured } from '../data/supabase.js';
import { plainRoute } from '../http/route.js';
import type { RouteSpec } from '../http/types.js';

export const healthRoutes: RouteSpec[] = [
  plainRoute({
    method: 'GET',
    path: '/health',
    summary: 'Status API dan konfigurasi database',
    tag: 'Sistem',
    auth: 'public',
    async handler() {
      return {
        status: 'ok',
        service: 'lentera-api',
        environment: backendEnv.nodeEnv,
        databaseConfigured: isSupabaseConfigured(),
        time: new Date().toISOString(),
      };
    },
  }),
];
