-- Lentera · Multiplayer keluar paksa (forfeit) + sembunyikan match yang ditinggalkan
--
-- Sebelumnya mp_leave_match pada pertandingan aktif hanya menandai pemain
-- offline. Akibatnya mp_state masih mengembalikan match aktif itu dan lobby
-- With Friends menarik pemain kembali ke halaman permainan ("tidak bisa keluar").
--
-- Sekarang:
-- 1) mp_match_players punya kolom left_at.
-- 2) mp_leave_match pada status countdown/active menandai pemain keluar:
--    left_at diisi, finished_at diisi (skor saat ini), dan match tetap
--    diselesaikan normal oleh mp_transition saat kedua pemain finished.
-- 3) mp_state tidak mengembalikan match yang sudah ditinggalkan pemain.
-- 4) Payload match membawa flag `left` per pemain agar lawan melihat status.

alter table public.mp_match_players
  add column if not exists left_at timestamptz;

-- ---------------------------------------------------------------------------
-- Keluar paksa pertandingan: pemain keluar (forfeit), lawan tetap bisa selesai
-- ---------------------------------------------------------------------------
create or replace function public.mp_leave_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_match public.mp_matches;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_match from public.mp_matches where id = p_match_id for update;
  if v_match.id is null then
    return jsonb_build_object('ok', true);
  end if;

  if v_match.status = 'waiting' then
    if v_match.owner_id = v_user then
      -- Pemilik lobby keluar sebelum mulai: batalkan room dan undangan.
      update public.mp_matches set status = 'cancelled', updated_at = now() where id = p_match_id;
      update public.mp_invites set status = 'cancelled', responded_at = now()
      where match_id = p_match_id and status = 'pending';
    else
      -- Penerima undangan keluar dari lobby: lobby dibatalkan dan pemilik
      -- mendapat status batal, bukan lobby yang menunggu tanpa akhir.
      delete from public.mp_match_players where match_id = p_match_id and user_id = v_user;
      update public.mp_invites set status = 'cancelled', responded_at = now()
      where match_id = p_match_id and status in ('pending', 'accepted');
      update public.mp_matches set invitee_id = null, status = 'cancelled', updated_at = now()
      where id = p_match_id;
    end if;
  elsif v_match.status in ('countdown', 'active') then
    -- Pertandingan berjalan: pemain keluar (forfeit). Skor saat ini dibekukan
    -- sebagai hasil akhirnya; lawan tetap menyelesaikan 25 soalnya lalu
    -- pertandingan selesai dan skor menang/kalah muncul.
    update public.mp_match_players
       set left_at = coalesce(left_at, now()),
           finished_at = coalesce(finished_at, now()),
           current_level = 25,
           last_seen_at = now() - interval '1 hour'
     where match_id = p_match_id and user_id = v_user;
    update public.mp_matches set updated_at = now() where id = p_match_id;
    perform public.mp_transition(p_match_id);
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.mp_leave_match(uuid) from public, anon;
grant execute on function public.mp_leave_match(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- State polling: jangan tawarkan match yang sudah ditinggalkan pemain
-- ---------------------------------------------------------------------------
create or replace function public.mp_state()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_invite jsonb;
  v_match jsonb;
  v_in_queue boolean;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform public.mp_bot_tick();

  select jsonb_build_object(
    'id', i.id,
    'fromUser', public.mp_profile(i.from_user_id),
    'subjectId', i.subject_id,
    'subjectName', i.subject_name,
    'mode', i.mode,
    'visibility', i.visibility,
    'matchId', i.match_id,
    'createdAt', i.created_at,
    'expiresAt', i.expires_at
  ) into v_invite
  from public.mp_invites i
  where i.to_user_id = v_user
    and i.status = 'pending'
    and i.expires_at > now()
  order by i.created_at desc
  limit 1;

  select jsonb_build_object(
    'id', m.id,
    'code', m.code,
    'status', m.status,
    'kind', m.kind,
    'subjectName', m.subject_name,
    'ownerId', m.owner_id,
    'isOwner', m.owner_id = v_user,
    'countdownEndsAt', m.countdown_ends_at,
    'playerCount', (select count(*)::integer from public.mp_match_players mp where mp.match_id = m.id)
  ) into v_match
  from public.mp_matches m
  join public.mp_match_players mp on mp.match_id = m.id and mp.user_id = v_user
  where m.status in ('waiting', 'countdown', 'active')
    and mp.left_at is null
  order by m.created_at desc
  limit 1;

  select exists (select 1 from public.mp_queue q where q.user_id = v_user) into v_in_queue;

  return jsonb_build_object(
    'invite', v_invite,
    'match', v_match,
    'inQueue', v_in_queue,
    'serverNow', now(),
    'inviteCooldownSeconds', coalesce((
      select greatest(0, ceil(5 - extract(epoch from (now() - c.last_sent_at))))::integer
      from public.mp_invite_cooldowns c where c.user_id = v_user
    ), 0)
  );
end;
$$;

revoke all on function public.mp_state() from public, anon;
grant execute on function public.mp_state() to authenticated;

-- ---------------------------------------------------------------------------
-- Payload pertandingan: sertakan serverNow dan flag left per pemain
-- ---------------------------------------------------------------------------
create or replace function public.mp_match_json(p_match_id uuid, p_user_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_json jsonb;
begin
  perform public.mp_transition(p_match_id);
  perform public.mp_bot_play(p_match_id);

  select jsonb_build_object(
    'id', m.id,
    'code', m.code,
    'subjectId', m.subject_id,
    'subjectName', m.subject_name,
    'subjectSlug', m.subject_slug,
    'mode', m.mode,
    'visibility', m.visibility,
    'kind', m.kind,
    'status', m.status,
    'ownerId', m.owner_id,
    'inviteeId', m.invitee_id,
    'isOwner', m.owner_id = p_user_id,
    'countdownEndsAt', m.countdown_ends_at,
    'startedAt', m.started_at,
    'completedAt', m.completed_at,
    'serverNow', now(),
    'questionCount', (select count(*)::integer from public.mp_match_questions q where q.match_id = m.id),
    'players', coalesce((
      select jsonb_agg(
        public.mp_profile(mp.user_id) || jsonb_build_object(
          'slot', mp.slot,
          'score', mp.score,
          'correctCount', mp.correct_count,
          'currentLevel', mp.current_level,
          'finished', mp.finished_at is not null,
          'left', mp.left_at is not null,
          'online', mp.last_seen_at > now() - interval '15 seconds'
        ) order by mp.slot
      )
      from public.mp_match_players mp
      where mp.match_id = m.id
    ), '[]'::jsonb)
  ) into v_json
  from public.mp_matches m
  where m.id = p_match_id;

  return v_json;
end;
$$;

revoke all on function public.mp_match_json(uuid, uuid) from public, anon, authenticated;
