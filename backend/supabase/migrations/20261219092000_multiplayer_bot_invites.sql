-- Lentera · Multiplayer bot mengundang pemain + auto-start + serverNow
--
-- 1) Bot mengirim undangan ke temannya secara berkala: satu undangan setiap
--    60 detik. Undangan kedaluwarsa 10 detik seperti undangan biasa.
-- 2) Setelah pemain menerima undangan bot, bot (sebagai pemilik lobby)
--    memulai pertandingan otomatis setelah 2 detik.
-- 3) Payload pertandingan/undangan membawa `serverNow` agar hitung mundur di
--    browser tidak bergantung pada jam perangkat (tidak macet di angka 0).

-- ---------------------------------------------------------------------------
-- Helper internal: jadwalkan undangan bot dan mulai otomatis lobby bot
-- ---------------------------------------------------------------------------
create or replace function public.mp_bot_tick()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_bot uuid;
  v_target record;
  v_match record;
  v_subject record;
  v_match_id uuid;
  v_last timestamptz;
begin
  select b.user_id into v_bot
  from public.mp_bots b
  order by b.created_at asc
  limit 1;
  if v_bot is null then
    return;
  end if;

  perform pg_advisory_xact_lock(hashtextextended('lentera_mp_bot', 0));
  perform public.mp_cleanup();

  -- 1) Mulai otomatis undangan bot yang sudah diterima pemain.
  for v_match in
    select m.id, m.subject_id
    from public.mp_matches m
    join public.mp_invites i on i.match_id = m.id and i.status = 'accepted'
    where m.owner_id = v_bot
      and m.status = 'waiting'
      and m.kind = 'invite'
      and i.responded_at is not null
      and i.responded_at <= now() - interval '2 seconds'
      and (select count(*) from public.mp_match_players mp where mp.match_id = m.id) >= 2
  loop
    begin
      perform public.mp_pick_questions(v_match.id, v_match.subject_id);
      update public.mp_matches
         set status = 'countdown',
             countdown_ends_at = now() + interval '3 seconds',
             updated_at = now()
       where id = v_match.id and status = 'waiting';
    exception when others then
      -- Bank soal tidak cukup: batalkan agar lobby tidak menggantung.
      update public.mp_matches
         set status = 'cancelled', updated_at = now()
       where id = v_match.id and status = 'waiting';
    end;
  end loop;

  -- 2) Kirim undangan baru ke teman bot setiap 60 detik.
  for v_target in
    select f1.following_id as user_id
    from public.follows f1
    join public.follows f2
      on f2.follower_id = f1.following_id and f2.following_id = f1.follower_id
    join public.profiles p on p.id = f1.following_id
    where f1.follower_id = v_bot
      and f1.following_id <> v_bot
      and p.onboarding_completed
  loop
    -- Jangan ganggu pemain yang sedang di lobby atau pertandingan.
    if exists (
      select 1
      from public.mp_match_players mp
      join public.mp_matches m on m.id = mp.match_id
      where mp.user_id = v_target.user_id
        and m.status in ('waiting', 'countdown', 'active')
    ) then
      continue;
    end if;

    -- Masih ada undangan bot yang menunggu jawaban.
    if exists (
      select 1 from public.mp_invites i
      where i.from_user_id = v_bot
        and i.to_user_id = v_target.user_id
        and i.status = 'pending'
        and i.expires_at > now()
    ) then
      continue;
    end if;

    -- Hormati blokir undangan dari pemain.
    if exists (
      select 1 from public.mp_invite_blocks b
      where b.blocker_id = v_target.user_id
        and b.blocked_id = v_bot
        and b.blocked_until > now()
    ) then
      continue;
    end if;

    select max(i.created_at) into v_last
    from public.mp_invites i
    where i.from_user_id = v_bot and i.to_user_id = v_target.user_id;
    if v_last is not null and now() - v_last < interval '60 seconds' then
      continue;
    end if;

    -- Pilih mapel acak yang bank soalnya minimal 25 soal.
    select s.id, s.name, s.slug into v_subject
    from public.subjects s
    where s.status = 'active'
      and (
        select count(*)
        from public.questions q
        join public.lessons l on l.id = q.lesson_id and l.is_published
        join public.units un on un.id = l.unit_id and un.is_published
        join public.course_levels cl on cl.id = un.course_level_id and cl.is_published
        join public.courses c on c.id = cl.course_id and c.is_published
        where c.subject_id = s.id and q.is_active and q.type <> 'combined'
      ) >= 25
    order by random()
    limit 1;
    if v_subject.id is null then
      continue;
    end if;

    insert into public.mp_matches (
      code, owner_id, subject_id, subject_name, subject_slug,
      mode, visibility, kind, status
    )
    values (
      public.mp_ensure_code(), v_bot, v_subject.id, v_subject.name, v_subject.slug,
      'Normal', 'private', 'invite', 'waiting'
    )
    returning id into v_match_id;

    insert into public.mp_match_players (match_id, user_id, slot)
    values (v_match_id, v_bot, 1);

    insert into public.mp_invites (
      from_user_id, to_user_id, match_id, subject_id, subject_name,
      mode, visibility, status, expires_at
    )
    values (
      v_bot, v_target.user_id, v_match_id, v_subject.id, v_subject.name,
      'Normal', 'private', 'pending', now() + interval '10 seconds'
    );
  end loop;
end;
$$;

revoke all on function public.mp_bot_tick() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- State polling: jalankan giliran bot + kirim serverNow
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
-- Lobby: jalankan giliran bot agar lobby undangan bot otomatis dimulai
-- ---------------------------------------------------------------------------
create or replace function public.mp_lobby_state(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.mp_match_players where match_id = p_match_id and user_id = v_user
  ) and not exists (
    select 1 from public.mp_matches where id = p_match_id and owner_id = v_user
  ) then
    raise exception 'match_forbidden' using errcode = '42501';
  end if;

  -- Heartbeat: pemain yang sedang di lobby dianggap online.
  update public.mp_match_players set last_seen_at = now()
  where match_id = p_match_id and user_id = v_user;

  perform public.mp_bot_tick();
  return public.mp_match_json(p_match_id, v_user);
end;
$$;

revoke all on function public.mp_lobby_state(uuid) from public, anon;
grant execute on function public.mp_lobby_state(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Payload pertandingan: sertakan serverNow untuk hitung mundur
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

create or replace function public.mp_match_questions(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_match public.mp_matches;
  v_questions jsonb;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.mp_match_players where match_id = p_match_id and user_id = v_user
  ) then
    raise exception 'match_forbidden' using errcode = '42501';
  end if;

  update public.mp_match_players set last_seen_at = now()
  where match_id = p_match_id and user_id = v_user;

  perform public.mp_transition(p_match_id);
  perform public.mp_bot_play(p_match_id);
  select * into v_match from public.mp_matches where id = p_match_id;

  -- Soal dan urutan pilihan jawaban dibaca dari paket pertandingan yang sama
  -- untuk kedua pemain (tidak ada pengacakan ulang per perangkat).
  select coalesce(jsonb_agg(jsonb_build_object(
    'position', mq.position,
    'id', q.id,
    'type', q.type,
    'topic', q.topic,
    'difficulty', q.difficulty,
    'instruction', q.instruction,
    'prompt', q.prompt,
    'hint', q.hint,
    'points', q.points,
    'options', coalesce((
      select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label) order by o.sort_order)
      from public.question_options o where o.question_id = q.id
    ), '[]'::jsonb),
    'leftItems', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.left_id, 'label', p.left_label) order by p.sort_order)
      from public.question_pairs p where p.question_id = q.id
    ), '[]'::jsonb),
    'rightItems', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.right_id, 'label', p.right_label) order by md5(p.right_id::text))
      from public.question_pairs p where p.question_id = q.id
    ), '[]'::jsonb),
    'media', coalesce((
      select jsonb_agg(jsonb_build_object('kind', m.media_kind, 'url', m.url, 'alt', m.alt_text) order by m.sort_order)
      from public.question_media m where m.question_id = q.id
    ), '[]'::jsonb),
    'scene', coalesce(q.scene, '{}'::jsonb)
  ) order by mq.position), '[]'::jsonb) into v_questions
  from public.mp_match_questions mq
  join public.questions q on q.id = mq.question_id
  where mq.match_id = p_match_id;

  return jsonb_build_object(
    'id', v_match.id,
    'code', v_match.code,
    'subjectName', v_match.subject_name,
    'mode', v_match.mode,
    'status', v_match.status,
    'countdownEndsAt', v_match.countdown_ends_at,
    'serverNow', now(),
    'total', 25,
    'questions', v_questions,
    'match', public.mp_match_json(p_match_id, v_user)
  );
end;
$$;

revoke all on function public.mp_match_questions(uuid) from public, anon;
grant execute on function public.mp_match_questions(uuid) to authenticated;
