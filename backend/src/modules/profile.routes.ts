import { HttpError } from '../http/errors.js';
import { plainRoute, requireUser, rpcRoute } from '../http/route.js';
import type { RouteSpec } from '../http/types.js';

export const PROFILE_COLUMNS = '*';
export const SETTINGS_COLUMNS = '*';

const ALLOWED_PROFILE_FIELDS = [
  'username',
  'display_name',
  'avatar_key',
  'avatar_url',
  'bio',
] as const;

const ALLOWED_SETTINGS_FIELDS = [
  'locale',
  'timezone',
  'daily_goal_minutes',
  'music_volume',
  'sfx_volume',
  'voice_volume',
  'reduced_motion',
  'email_opt_in',
  'profile_visibility',
  'following_privacy',
] as const;

/** Hanya kolom yang memang boleh diubah pemain yang diteruskan ke database. */
export function pickAllowed(
  body: unknown,
  fields: readonly string[],
): Record<string, unknown> {
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    throw new HttpError(422, 'invalid_body', 'Body request tidak valid.');
  }

  const source = body as Record<string, unknown>;
  const patch: Record<string, unknown> = {};

  for (const field of fields) {
    if (field in source) patch[field] = source[field];
  }

  if (Object.keys(patch).length === 0) {
    throw new HttpError(422, 'empty_patch', 'Tidak ada perubahan yang dikirim.');
  }

  return patch;
}

export const profileRoutes: RouteSpec[] = [
  plainRoute({
    method: 'GET',
    path: '/me',
    summary: 'Identitas, profil, pengaturan, dan role pemain yang sedang login',
    tag: 'Profil',
    async handler(ctx) {
      const user = requireUser(ctx);

      const [profile, settings, role] = await Promise.all([
        ctx.db.from('profiles').select(PROFILE_COLUMNS).eq('id', user.id).maybeSingle(),
        ctx.db.from('user_settings').select(SETTINGS_COLUMNS).eq('user_id', user.id).maybeSingle(),
        ctx.db.from('user_roles').select('role').eq('user_id', user.id).maybeSingle(),
      ]);

      if (profile.error) throw profile.error;
      if (settings.error) throw settings.error;

      return {
        user: { id: user.id, email: user.email },
        profile: profile.data,
        settings: settings.data,
        role: (role.data as { role?: string } | null)?.role ?? 'player',
      };
    },
  }),

  plainRoute({
    method: 'PATCH',
    path: '/me/profile',
    summary: 'Perbarui profil pemain (hanya kolom yang diizinkan)',
    tag: 'Profil',
    async handler(ctx) {
      const user = requireUser(ctx);
      const patch = pickAllowed(ctx.body, ALLOWED_PROFILE_FIELDS);

      const { data, error } = await ctx.db
        .from('profiles')
        .update(patch)
        .eq('id', user.id)
        .select('*')
        .single();

      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'PATCH',
    path: '/me/settings',
    summary: 'Perbarui pengaturan pemain',
    tag: 'Profil',
    async handler(ctx) {
      const user = requireUser(ctx);
      const patch = pickAllowed(ctx.body, ALLOWED_SETTINGS_FIELDS);

      const { data, error } = await ctx.db
        .from('user_settings')
        .update(patch)
        .eq('user_id', user.id)
        .select('*')
        .single();

      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'GET',
    path: '/me/username-available',
    summary: 'Periksa ketersediaan username',
    tag: 'Profil',
    params: [{ from: 'query', key: 'username', type: 'string', min: 3, max: 32 }],
    async handler(ctx, input) {
      const user = requireUser(ctx);

      const { data, error } = await ctx.db
        .from('profiles')
        .select('id')
        .eq('username', String(input.username))
        .neq('id', user.id)
        .maybeSingle();

      if (error) throw error;
      return { available: data === null };
    },
  }),

  rpcRoute({
    method: 'POST',
    path: '/me/onboarding',
    summary: 'Selesaikan onboarding secara atomik',
    tag: 'Profil',
    fn: 'complete_onboarding',
    status: 201,
    params: [
      { from: 'body', key: 'username', as: 'p_username', type: 'string', min: 3, max: 32 },
      { from: 'body', key: 'displayName', as: 'p_display_name', type: 'string', min: 1, max: 60 },
      { from: 'body', key: 'avatarKey', as: 'p_avatar_key', type: 'string', min: 1, max: 60 },
      { from: 'body', key: 'dailyGoal', as: 'p_daily_goal', type: 'integer', min: 5, max: 240 },
      { from: 'body', key: 'timezone', as: 'p_timezone', type: 'string', min: 1, max: 64 },
    ],
  }),

  plainRoute({
    method: 'GET',
    path: '/progress/courses',
    summary: 'Progres course milik pemain',
    tag: 'Progres',
    async handler(ctx) {
      const user = requireUser(ctx);
      const { data, error } = await ctx.db
        .from('user_course_progress')
        .select('*')
        .eq('user_id', user.id);
      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'GET',
    path: '/progress/nodes',
    summary: 'Progres node milik pemain',
    tag: 'Progres',
    async handler(ctx) {
      const user = requireUser(ctx);
      const { data, error } = await ctx.db
        .from('user_node_progress')
        .select('*')
        .eq('user_id', user.id);
      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'GET',
    path: '/progress/reward-claims',
    summary: 'Node hadiah yang sudah diklaim pemain',
    tag: 'Progres',
    async handler(ctx) {
      const user = requireUser(ctx);
      const { data, error } = await ctx.db
        .from('user_reward_claims')
        .select('*')
        .eq('user_id', user.id);
      if (error) throw error;
      return data;
    },
  }),
];
