-- Profil pemain dapat dibaca tanpa harus berteman.
--
-- Sebelumnya `get_friend_profile` hanya membuka level/XP/statistik ketika
-- pengunjung berteman dengan pemilik profil. Akibatnya pengunjung melihat
-- "Lv —", "— / — XP", dan statistik kosong hanya karena belum berteman.
-- Status pertemanan bukan syarat untuk data akun publik: level, XP, streak,
-- tanggal bergabung, ID akun, dan hitungan prestasi dibaca oleh pengunjung
-- terautentikasi berdasarkan `profiles.id` pemilik profil.
--
-- Prestasi tetap mengikuti pengaturan privasi pemilik akun:
--   * public  -> semua pengunjung boleh melihat daftar prestasi
--   * friends -> hanya pemilik dan temannya yang melihat daftar prestasi
--   * private -> statistik dan prestasi tidak ditampilkan
-- Hitungan prestasi adalah bagian Statistik Akun, jadi tetap dibaca selama
-- statistik terlihat; hanya daftar kartu prestasi yang mengikuti privasi.
-- `achievementsVisible` membedakan "disembunyikan pemilik" dari "gagal dimuat".
create or replace function public.get_friend_profile(p_username text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_profile public.profiles;
  v_visibility text;
  v_following_privacy text;
  v_is_friend boolean := false;
  v_is_following boolean := false;
  v_follows_you boolean := false;
  v_stats_visible boolean := false;
  v_achievements_visible boolean := false;
  v_week date := public.league_week_start(now());
  v_total_xp integer;
  v_streak public.user_streaks;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_profile
  from public.profiles
  where username = btrim(coalesce(p_username, ''));

  if v_profile.id is null then
    raise exception 'player_not_found' using errcode = 'P0002';
  end if;

  v_is_friend := public.are_friends(v_user, v_profile.id);
  v_is_following := exists (
    select 1 from public.follows
    where follower_id = v_user and following_id = v_profile.id
  );
  v_follows_you := exists (
    select 1 from public.follows
    where follower_id = v_profile.id and following_id = v_user
  );

  select
    coalesce(profile_visibility, 'friends'),
    coalesce(following_privacy, 'public')
  into v_visibility, v_following_privacy
  from public.user_settings where user_id = v_profile.id;

  v_visibility := coalesce(v_visibility, 'friends');
  v_following_privacy := coalesce(v_following_privacy, 'public');

  -- Hanya profil privat yang menyembunyikan data akun. Relasi teman tidak
  -- lagi menjadi syarat untuk membaca level, XP, dan statistik akun.
  v_stats_visible := v_visibility <> 'private';
  v_achievements_visible := v_stats_visible
    and (
      v_visibility = 'public'
      or v_user = v_profile.id
      or v_is_friend
    );

  v_total_xp := (
    select coalesce(sum(amount), 0)::integer
    from public.user_xp_ledger where user_id = v_profile.id
  );
  select * into v_streak from public.user_streaks where user_id = v_profile.id;

  return jsonb_build_object(
    'userId', v_profile.id,
    'username', v_profile.username,
    'displayName', coalesce(nullif(v_profile.display_name, ''), v_profile.username),
    'avatarKey', v_profile.avatar_key,
    'avatarUrl', v_profile.avatar_url,
    'bio', case when v_achievements_visible then coalesce(v_profile.bio, '') else '' end,
    'isSelf', v_user = v_profile.id,
    'isFriend', v_is_friend,
    'isFollowing', v_is_following,
    'followsYou', v_follows_you,
    'followersCount', (
      select count(*)::integer from public.follows where following_id = v_profile.id
    ),
    'followingCount', (
      select count(*)::integer from public.follows where follower_id = v_profile.id
    ),
    'followingPrivate', v_following_privacy = 'private',
    'statsVisible', v_stats_visible,
    'achievementsVisible', v_achievements_visible,
    'relation', case
      when v_is_friend then 'friend'
      when v_is_following then 'outgoing'
      when v_follows_you then 'incoming'
      else 'none'
    end,
    'requestId', null,
    'createdAt', v_profile.created_at,
    'accountNumber', v_profile.account_number,
    'totalXp', case when v_stats_visible then v_total_xp else null end,
    'weeklyXp', case when v_stats_visible then public.weekly_xp_for(v_profile.id, v_week) else null end,
    'level', case when v_stats_visible
      then (public.player_level_for_xp(v_total_xp))->>'level' else null end,
    'levelTitle', case when v_stats_visible
      then (public.player_level_for_xp(v_total_xp))->>'title' else null end,
    'currentStreak', case when v_stats_visible then coalesce(v_streak.current_streak, 0) else null end,
    'longestStreak', case when v_stats_visible then coalesce(v_streak.longest_streak, 0) else null end,
    'completedLessons', case when v_stats_visible then (
      select count(*)::integer from public.user_node_progress
      where user_id = v_profile.id and status = 'completed'
    ) else null end,
    'achievements', case when v_stats_visible then (
      select count(*)::integer from public.user_achievements where user_id = v_profile.id
    ) else null end,
    'achievementsTotal', case when v_stats_visible then (
      select count(*)::integer from public.achievement_definitions where is_active
    ) else null end,
    'achievementList', case when v_achievements_visible then (
      select coalesce(jsonb_agg(jsonb_build_object(
        'title', d.title,
        'description', d.description,
        'unlockedAt', ua.awarded_at
      ) order by d.sort_order), '[]'::jsonb)
      from public.achievement_definitions d
      join public.user_achievements ua
        on ua.achievement_id = d.id and ua.user_id = v_profile.id
      where d.is_active
    ) else '[]'::jsonb end,
    'visibility', v_visibility
  );
end;
$$;

revoke all on function public.get_friend_profile(text) from public, anon;
grant execute on function public.get_friend_profile(text) to authenticated;
