-- Lentera · Multiplayer With Friends — Bot pengujian
-- Menambahkan satu akun bot yang bisa diundang dari akun fardhancles@gmail.com
-- dan otomatis menjadi lawan saat matchmaking random tidak menemukan pemain
-- nyata setelah 3 detik. Bot menjawab soal lewat fungsi internal (RPC biasa),
-- memakai paket 25 soal yang sama, dan dinilai oleh grade_question seperti
-- pemain lain.

-- ---------------------------------------------------------------------------
-- Penanda bot
-- ---------------------------------------------------------------------------
create table if not exists public.mp_bots (
  user_id uuid primary key references auth.users (id) on delete cascade,
  accuracy numeric(4, 3) not null default 0.700 check (accuracy >= 0 and accuracy <= 1),
  created_at timestamptz not null default now()
);

alter table public.mp_bots enable row level security;
revoke all on table public.mp_bots from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helper internal
-- ---------------------------------------------------------------------------
create or replace function public.mp_is_bot(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (select 1 from public.mp_bots b where b.user_id = p_user_id);
$$;

revoke all on function public.mp_is_bot(uuid) from public, anon, authenticated;

-- Jawaban benar untuk satu soal (bukan tipe combined).
create or replace function public.mp_bot_correct_answer(p_question_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_type public.question_type;
  v_option uuid;
  v_text text;
begin
  select type into v_type from public.questions where id = p_question_id;

  if v_type = 'matching_pairs' then
    return jsonb_build_object(
      'matches',
      coalesce((
        select jsonb_agg(
          jsonb_build_object('leftId', p.left_id, 'rightId', p.right_id)
          order by p.sort_order
        )
        from public.question_pairs p
        where p.question_id = p_question_id
      ), '[]'::jsonb)
    );
  end if;

  select o.id into v_option
  from public.question_options o
  where o.question_id = p_question_id and o.is_correct
  order by o.sort_order
  limit 1;
  if v_option is not null then
    return jsonb_build_object('optionId', v_option);
  end if;

  select a.answer into v_text
  from public.question_answers a
  where a.question_id = p_question_id
  order by a.id
  limit 1;
  if v_text is not null then
    return jsonb_build_object('text', v_text);
  end if;

  return '{}'::jsonb;
end;
$$;

revoke all on function public.mp_bot_correct_answer(uuid) from public, anon, authenticated;

-- Jawaban salah yang tetap berbentuk valid agar grade_question menilainya salah.
create or replace function public.mp_bot_wrong_answer(p_question_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_type public.question_type;
  v_option uuid;
begin
  select type into v_type from public.questions where id = p_question_id;
  if v_type = 'matching_pairs' then
    return '{}'::jsonb;
  end if;

  select o.id into v_option
  from public.question_options o
  where o.question_id = p_question_id and not o.is_correct
  order by random()
  limit 1;
  if v_option is not null then
    return jsonb_build_object('optionId', v_option);
  end if;

  return jsonb_build_object('text', 'jawaban bot');
end;
$$;

revoke all on function public.mp_bot_wrong_answer(uuid) from public, anon, authenticated;

-- Bot bermain mengikuti kecepatan pemain (jumlah jawaban pemain) atau minimal
-- satu soal setiap 2 detik sejak pertandingan aktif. Aman dipanggil berulang
-- dan bersamaan karena diserialisasi per match.
create or replace function public.mp_bot_play(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_match public.mp_matches;
  v_bot record;
  v_answered integer;
  v_user_progress integer;
  v_target integer;
  v_elapsed integer;
  v_pos integer;
  v_question_id uuid;
  v_question public.questions;
  v_answer jsonb;
  v_correct boolean;
  v_points integer;
begin
  perform public.mp_transition(p_match_id);
  select * into v_match from public.mp_matches where id = p_match_id;
  if v_match.id is null then
    return;
  end if;

  -- Bot selalu dianggap online saat masih berada di lobby/pertandingan.
  update public.mp_match_players mp
     set last_seen_at = now()
   where mp.match_id = p_match_id
     and exists (select 1 from public.mp_bots b where b.user_id = mp.user_id);

  if v_match.status <> 'active' then
    return;
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('lentera_mp_bot:' || p_match_id::text, 0)
  );

  select * into v_match from public.mp_matches where id = p_match_id;
  if v_match.status <> 'active' then
    return;
  end if;

  select coalesce(max(cnt), 0)::integer into v_user_progress
  from (
    select count(*)::integer as cnt
    from public.mp_match_answers a
    where a.match_id = p_match_id
      and not exists (select 1 from public.mp_bots b where b.user_id = a.user_id)
    group by a.user_id
  ) counts;

  v_elapsed := greatest(
    0,
    floor(extract(epoch from (now() - coalesce(v_match.started_at, now()))))::integer
  );
  v_target := least(25, greatest(v_user_progress, v_elapsed / 2));

  for v_bot in
    select b.user_id, b.accuracy
    from public.mp_match_players mp
    join public.mp_bots b on b.user_id = mp.user_id
    where mp.match_id = p_match_id
  loop
    select count(*)::integer into v_answered
    from public.mp_match_answers
    where match_id = p_match_id and user_id = v_bot.user_id;

    for v_pos in (v_answered + 1)..v_target loop
      select mq.question_id into v_question_id
      from public.mp_match_questions mq
      where mq.match_id = p_match_id and mq.position = v_pos;
      exit when v_question_id is null;

      if exists (
        select 1 from public.mp_match_answers
        where match_id = p_match_id
          and user_id = v_bot.user_id
          and position = v_pos
      ) then
        continue;
      end if;

      if random() < coalesce(v_bot.accuracy, 0.7) then
        v_answer := public.mp_bot_correct_answer(v_question_id);
      else
        v_answer := public.mp_bot_wrong_answer(v_question_id);
      end if;

      v_correct := public.grade_question(v_question_id, v_answer);
      select * into v_question from public.questions where id = v_question_id;
      v_points := case when v_correct then coalesce(v_question.points, 0) else 0 end;

      insert into public.mp_match_answers (
        match_id, user_id, position, question_id, answer, is_correct, points
      )
      values (
        p_match_id, v_bot.user_id, v_pos, v_question_id, v_answer, v_correct, v_points
      )
      on conflict (match_id, user_id, position) do nothing;

      update public.mp_match_players
         set score = score + v_points,
             correct_count = correct_count + case when v_correct then 1 else 0 end,
             current_level = greatest(current_level, least(25, v_pos + 1)),
             finished_at = case when v_pos >= 25 then coalesce(finished_at, now()) else finished_at end,
             last_seen_at = now()
       where match_id = p_match_id and user_id = v_bot.user_id;
    end loop;
  end loop;

  if (
    select count(*)::integer
    from public.mp_match_players
    where match_id = p_match_id and finished_at is not null
  ) >= 2 then
    update public.mp_matches
       set status = 'completed', completed_at = coalesce(completed_at, now()), updated_at = now()
     where id = p_match_id and status = 'active';
  end if;
end;
$$;

revoke all on function public.mp_bot_play(uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Undangan: bot langsung menerima undangan dan masuk lobby pemilik
-- ---------------------------------------------------------------------------
create or replace function public.mp_send_invite(
  p_to_user_id uuid,
  p_subject_id uuid,
  p_mode text,
  p_visibility text
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_last timestamptz;
  v_subject public.subjects;
  v_subject_count integer;
  v_match_id uuid;
  v_invite public.mp_invites;
  v_mode text := coalesce(nullif(btrim(p_mode), ''), 'Normal');
  v_vis text := case when p_visibility = 'public' then 'public' else 'private' end;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_to_user_id = v_user then
    raise exception 'invite_self' using errcode = '22023';
  end if;

  -- Harus berteman (friendship accepted) sebelum bisa mengundang.
  if not exists (
    select 1 from public.friendships f
    where f.status = 'accepted'
      and ((f.requester_id = v_user and f.addressee_id = p_to_user_id)
        or (f.requester_id = p_to_user_id and f.addressee_id = v_user))
  ) then
    raise exception 'invite_not_friend' using errcode = '42501';
  end if;

  -- Kunci per pengguna: cooldown 5 detik dicek dan ditulis secara atomik.
  insert into public.mp_invite_cooldowns (user_id, last_sent_at)
  values (v_user, 'epoch'::timestamptz)
  on conflict (user_id) do nothing;
  select last_sent_at into v_last
  from public.mp_invite_cooldowns where user_id = v_user for update;

  if v_last > now() - interval '5 seconds' then
    raise exception 'invite_cooldown' using errcode = 'P0001',
      detail = greatest(1, ceil(5 - extract(epoch from (now() - v_last))))::text;
  end if;

  if exists (
    select 1 from public.mp_invite_blocks b
    where b.blocker_id = p_to_user_id
      and b.blocked_id = v_user
      and b.blocked_until > now()
  ) then
    raise exception 'invite_blocked' using errcode = '42501';
  end if;

  perform public.mp_cleanup();

  -- Bot pengujian: lepaskan bot dan pengundangnya dari lobby/pertandingan lama
  -- agar bot selalu bisa diundang lagi tanpa dianggap sibuk.
  if public.mp_is_bot(p_to_user_id) then
    update public.mp_matches m
       set status = 'cancelled', updated_at = now()
     where m.status in ('waiting', 'countdown', 'active')
       and exists (
         select 1 from public.mp_match_players mp
         where mp.match_id = m.id and mp.user_id in (v_user, p_to_user_id)
       );
    update public.mp_invites
       set status = 'cancelled', responded_at = now()
     where status = 'pending'
       and (from_user_id = v_user or to_user_id = p_to_user_id);
  end if;

  if exists (
    select 1 from public.mp_invites i
    where i.from_user_id = v_user and i.to_user_id = p_to_user_id and i.status = 'pending'
  ) then
    raise exception 'invite_active' using errcode = '23505';
  end if;

  select * into v_subject from public.subjects
  where id = p_subject_id and status = 'active';
  if v_subject.id is null then
    raise exception 'subject_not_found' using errcode = 'P0002';
  end if;

  select count(*)::integer into v_subject_count
  from public.questions q
  join public.lessons l on l.id = q.lesson_id and l.is_published
  join public.units u on u.id = l.unit_id and u.is_published
  join public.course_levels cl on cl.id = u.course_level_id and cl.is_published
  join public.courses c on c.id = cl.course_id and c.is_published
  where c.subject_id = p_subject_id and q.is_active and q.type <> 'combined';
  if v_subject_count < 25 then
    raise exception 'not_enough_questions' using errcode = '22023';
  end if;

  -- Undangan baru membatalkan room publik/undangan tunggu milik pengirim.
  update public.mp_matches m
     set status = 'cancelled', updated_at = now()
   where m.owner_id = v_user and m.status = 'waiting'
     and not exists (
       select 1 from public.mp_match_players mp
       where mp.match_id = m.id and mp.slot = 2
     );
  update public.mp_invites set status = 'cancelled', responded_at = now()
  where from_user_id = v_user and status = 'pending';

  -- Pengirim yang sedang bertanding tidak bisa mengirim undangan baru.
  if exists (
    select 1 from public.mp_match_players mp
    join public.mp_matches m on m.id = mp.match_id
    where mp.user_id = v_user and m.status in ('countdown', 'active')
  ) then
    raise exception 'player_busy' using errcode = '22023';
  end if;

  -- Room publik kosong milik penerima ditutup; lobby yang sudah berisi dua
  -- pemain atau pertandingan berjalan tetap dianggap sibuk.
  update public.mp_matches m
     set status = 'cancelled', updated_at = now()
   where m.owner_id = p_to_user_id and m.status = 'waiting'
     and not exists (
       select 1 from public.mp_match_players mp
       where mp.match_id = m.id and mp.slot = 2
     );
  update public.mp_invites set status = 'cancelled', responded_at = now()
  where from_user_id = p_to_user_id and status = 'pending';

  if exists (
    select 1 from public.mp_match_players mp
    join public.mp_matches m on m.id = mp.match_id
    where mp.user_id = p_to_user_id and m.status in ('waiting', 'countdown', 'active')
  ) then
    raise exception 'player_busy' using errcode = '22023';
  end if;

  insert into public.mp_matches (code, owner_id, invitee_id, subject_id, subject_name, subject_slug, mode, visibility, kind, status)
  values (public.mp_ensure_code(), v_user, p_to_user_id, v_subject.id, v_subject.name, v_subject.slug, v_mode, v_vis, 'invite', 'waiting')
  returning id into v_match_id;

  insert into public.mp_match_players (match_id, user_id, slot)
  values (v_match_id, v_user, 1);

  if public.mp_is_bot(p_to_user_id) then
    -- Bot menerima undangan seketika dan langsung menempati slot lawan.
    insert into public.mp_match_players (match_id, user_id, slot)
    values (v_match_id, p_to_user_id, 2);

    insert into public.mp_invites (from_user_id, to_user_id, match_id, subject_id, subject_name, mode, visibility, status, expires_at, responded_at)
    values (v_user, p_to_user_id, v_match_id, v_subject.id, v_subject.name, v_mode, v_vis, 'accepted', now() + interval '10 seconds', now())
    returning * into v_invite;
  else
    insert into public.mp_invites (from_user_id, to_user_id, match_id, subject_id, subject_name, mode, visibility, status, expires_at)
    values (v_user, p_to_user_id, v_match_id, v_subject.id, v_subject.name, v_mode, v_vis, 'pending', now() + interval '10 seconds')
    returning * into v_invite;
  end if;

  update public.mp_invite_cooldowns set last_sent_at = now() where user_id = v_user;

  return jsonb_build_object(
    'inviteId', v_invite.id,
    'matchId', v_match_id,
    'expiresAt', v_invite.expires_at,
    'cooldownSeconds', 5,
    'bot', public.mp_is_bot(p_to_user_id)
  );
end;
$$;

revoke all on function public.mp_send_invite(uuid, uuid, text, text) from public, anon;
grant execute on function public.mp_send_invite(uuid, uuid, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Matchmaking random: lawan nyata dulu, bot setelah 3 detik tanpa lawan
-- ---------------------------------------------------------------------------
create or replace function public.mp_queue_tick(p_subject_id uuid, p_mode text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_other uuid;
  v_other_mode text;
  v_state_count integer;
  v_existing uuid;
  v_match_id uuid;
  v_mode text := coalesce(nullif(btrim(p_mode), ''), 'Normal');
  v_since timestamptz;
  v_bot uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  -- Serialisasi seluruh proses pencarian lawan agar satu pemain tidak
  -- dipasangkan ke dua pertandingan sekaligus.
  perform pg_advisory_xact_lock(hashtextextended('lentera_mp_queue', 0));

  perform public.mp_cleanup();

  select m.id into v_existing
  from public.mp_matches m
  join public.mp_match_players mp on mp.match_id = m.id and mp.user_id = v_user
  where m.status in ('countdown', 'active')
  order by m.created_at desc
  limit 1;
  if v_existing is not null then
    delete from public.mp_queue where user_id = v_user;
    return jsonb_build_object('status', 'matched', 'matchId', v_existing);
  end if;

  -- Lobby yang masih menunggu: room kosong milik sendiri ditutup; lobby berisi
  -- dua pemain dianggap sibuk agar pemain tidak masuk dua pertandingan.
  if exists (
    select 1 from public.mp_match_players mp
    join public.mp_matches m on m.id = mp.match_id
    where mp.user_id = v_user and m.status = 'waiting'
  ) then
    update public.mp_matches m
       set status = 'cancelled', updated_at = now()
     where m.owner_id = v_user and m.status = 'waiting'
       and not exists (
         select 1 from public.mp_match_players mp
         where mp.match_id = m.id and mp.slot = 2
       );
    update public.mp_invites set status = 'cancelled', responded_at = now()
    where from_user_id = v_user and status = 'pending';
    if exists (
      select 1 from public.mp_match_players mp
      join public.mp_matches m on m.id = mp.match_id
      where mp.user_id = v_user and m.status = 'waiting'
    ) then
      raise exception 'player_busy' using errcode = '22023';
    end if;
  end if;

  -- Cari lawan yang sedang online di antrean, utamakan mapel dan mode sama.
  select q.user_id, q.mode into v_other, v_other_mode
  from public.mp_queue q
  where q.user_id <> v_user
    and q.subject_id = p_subject_id
    and q.last_seen_at > now() - interval '12 seconds'
    and not exists (
      select 1 from public.mp_match_players mp
      join public.mp_matches m on m.id = mp.match_id
      where mp.user_id = q.user_id and m.status in ('countdown', 'active')
    )
  order by (q.mode = v_mode) desc, q.enqueued_at asc
  limit 1
  for update of q skip locked;

  if v_other is not null then
    delete from public.mp_queue where user_id in (v_user, v_other);

    insert into public.mp_matches (code, owner_id, invitee_id, subject_id, subject_name, subject_slug, mode, visibility, kind, status, countdown_ends_at)
    select public.mp_ensure_code(), v_other, v_user, s.id, s.name, s.slug, v_other_mode, 'private', 'random', 'countdown', now() + interval '3 seconds'
    from public.subjects s where s.id = p_subject_id and s.status = 'active'
    returning id into v_match_id;

    if v_match_id is null then
      raise exception 'subject_not_found' using errcode = 'P0002';
    end if;

    insert into public.mp_match_players (match_id, user_id, slot)
    values (v_match_id, v_other, 1), (v_match_id, v_user, 2);

    -- Pilih paket 25 soal satu kali untuk kedua pemain.
    perform public.mp_pick_questions(v_match_id, p_subject_id);

    return jsonb_build_object('status', 'matched', 'matchId', v_match_id);
  end if;

  -- Tidak ada lawan nyata: setelah menunggu 3 detik, pasangkan dengan bot uji.
  select q.enqueued_at into v_since
  from public.mp_queue q
  where q.user_id = v_user and q.subject_id = p_subject_id;

  if v_since is not null and now() - v_since >= interval '3 seconds' then
    select b.user_id into v_bot
    from public.mp_bots b
    order by b.created_at asc
    limit 1;

    if v_bot is not null then
      delete from public.mp_queue where user_id in (v_user, v_bot);

      update public.mp_matches m
         set status = 'cancelled', updated_at = now()
       where m.status in ('waiting', 'countdown')
         and exists (
           select 1 from public.mp_match_players mp
           where mp.match_id = m.id and mp.user_id = v_bot
         );

      insert into public.mp_matches (code, owner_id, invitee_id, subject_id, subject_name, subject_slug, mode, visibility, kind, status, countdown_ends_at)
      select public.mp_ensure_code(), v_user, v_bot, s.id, s.name, s.slug, v_mode, 'private', 'random', 'countdown', now() + interval '3 seconds'
      from public.subjects s where s.id = p_subject_id and s.status = 'active'
      returning id into v_match_id;

      if v_match_id is null then
        raise exception 'subject_not_found' using errcode = 'P0002';
      end if;

      insert into public.mp_match_players (match_id, user_id, slot)
      values (v_match_id, v_user, 1), (v_match_id, v_bot, 2);

      perform public.mp_pick_questions(v_match_id, p_subject_id);

      return jsonb_build_object('status', 'matched', 'matchId', v_match_id, 'vsBot', true);
    end if;
  end if;

  insert into public.mp_queue (user_id, subject_id, mode, enqueued_at, last_seen_at)
  values (v_user, p_subject_id, v_mode, now(), now())
  on conflict (user_id) do update set
    subject_id = excluded.subject_id,
    mode = excluded.mode,
    enqueued_at = case when public.mp_queue.subject_id = excluded.subject_id then public.mp_queue.enqueued_at else now() end,
    last_seen_at = now();

  select count(*)::integer into v_state_count from public.mp_queue where subject_id = p_subject_id;
  return jsonb_build_object('status', 'searching', 'waitingCount', v_state_count);
end;
$$;

revoke all on function public.mp_queue_tick(uuid, text) from public, anon;
grant execute on function public.mp_queue_tick(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Titik polling yang menjalankan giliran bot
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
    'total', 25,
    'questions', v_questions,
    'match', public.mp_match_json(p_match_id, v_user)
  );
end;
$$;

revoke all on function public.mp_match_questions(uuid) from public, anon;
grant execute on function public.mp_match_questions(uuid) to authenticated;

create or replace function public.mp_submit_answer(
  p_match_id uuid,
  p_position integer,
  p_answer jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_match public.mp_matches;
  v_question_id uuid;
  v_question public.questions;
  v_existing public.mp_match_answers;
  v_correct boolean;
  v_points integer := 0;
  v_explanation text;
  v_correct_answer text;
  v_player public.mp_match_players;
  v_finished_count integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_position is null or p_position < 1 or p_position > 25 then
    raise exception 'question_position_invalid' using errcode = '22023';
  end if;

  perform public.mp_transition(p_match_id);
  select * into v_match from public.mp_matches where id = p_match_id;
  if v_match.id is null then
    raise exception 'match_not_found' using errcode = 'P0002';
  end if;
  if v_match.status <> 'active' then
    raise exception 'match_not_active' using errcode = '22023';
  end if;

  select * into v_player
  from public.mp_match_players
  where match_id = p_match_id and user_id = v_user
  for update;
  if v_player.user_id is null then
    raise exception 'match_forbidden' using errcode = '42501';
  end if;

  select question_id into v_question_id
  from public.mp_match_questions where match_id = p_match_id and position = p_position;
  if v_question_id is null then
    raise exception 'question_not_in_match' using errcode = 'P0002';
  end if;

  select * into v_existing
  from public.mp_match_answers
  where match_id = p_match_id and user_id = v_user and position = p_position;

  if v_existing.position is null then
    select * into v_question from public.questions where id = v_question_id;
    v_correct := public.grade_question(v_question_id, coalesce(p_answer, '{}'::jsonb));
    v_points := case when v_correct then v_question.points else 0 end;

    insert into public.mp_match_answers (match_id, user_id, position, question_id, answer, is_correct, points)
    values (p_match_id, v_user, p_position, v_question_id, coalesce(p_answer, '{}'::jsonb), v_correct, v_points);

    update public.mp_match_players
       set score = score + v_points,
           correct_count = correct_count + case when v_correct then 1 else 0 end,
           current_level = greatest(current_level, least(25, p_position + 1)),
           finished_at = case when p_position >= 25 then coalesce(finished_at, now()) else finished_at end,
           last_seen_at = now()
     where match_id = p_match_id and user_id = v_user;
  else
    v_correct := v_existing.is_correct;
    v_points := v_existing.points;
  end if;

  select explanation into v_explanation from public.questions where id = v_question_id;
  v_correct_answer := coalesce(public.mp_correct_answer_text(v_question_id), '');

  -- Bot menjawab mengikuti progres pemain sebelum status selesai dihitung.
  perform public.mp_bot_play(p_match_id);

  select
    count(*) filter (where finished_at is not null)::integer
  into v_finished_count
  from public.mp_match_players where match_id = p_match_id;

  if v_finished_count >= 2 then
    update public.mp_matches set status = 'completed', completed_at = now(), updated_at = now()
    where id = p_match_id and status = 'active';
  end if;

  select * into v_player from public.mp_match_players where match_id = p_match_id and user_id = v_user;

  return jsonb_build_object(
    'position', p_position,
    'questionId', v_question_id,
    'isCorrect', v_correct,
    'pointsAwarded', v_points,
    'alreadyAnswered', v_existing.position is not null,
    'explanation', coalesce(v_explanation, ''),
    'correctAnswer', v_correct_answer,
    'score', v_player.score,
    'correctCount', v_player.correct_count,
    'currentLevel', v_player.current_level,
    'finished', v_player.finished_at is not null
  );
end;
$$;

revoke all on function public.mp_submit_answer(uuid, integer, jsonb) from public, anon;
grant execute on function public.mp_submit_answer(uuid, integer, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Seed akun bot dan pertemanan dengan fardhancles@gmail.com
-- ---------------------------------------------------------------------------
do $$
declare
  v_bot uuid := 'b0700000-0000-4000-8000-000000000001';
  v_user uuid;
begin
  insert into auth.users (id, email, raw_user_meta_data)
  values (
    v_bot,
    'bot-lentera@bots.lentera.invalid',
    jsonb_build_object('display_name', 'Bot Lentera')
  )
  on conflict (id) do nothing;

  insert into public.profiles (id, username, display_name, avatar_key, onboarding_completed)
  values (v_bot, 'bot_lentera', 'Bot Lentera', 'star', true)
  on conflict (id) do update set
    username = excluded.username,
    display_name = excluded.display_name,
    avatar_key = excluded.avatar_key,
    onboarding_completed = true;

  insert into public.user_settings (user_id)
  values (v_bot)
  on conflict (user_id) do nothing;

  insert into public.user_roles (user_id, role)
  values (v_bot, 'player')
  on conflict (user_id) do nothing;

  insert into public.mp_bots (user_id)
  values (v_bot)
  on conflict (user_id) do nothing;

  -- XP kecil minggu ini agar bot muncul di tab "Teman Aktif".
  if not exists (
    select 1 from public.user_xp_ledger where user_id = v_bot and reference_id = 'bot_seed'
  ) then
    insert into public.user_xp_ledger (user_id, amount, source, reference_id)
    values (v_bot, 160, 'lesson', 'bot_seed');
  end if;

  select id into v_user
  from auth.users
  where lower(email) = 'fardhancles@gmail.com'
  limit 1;

  if v_user is not null and v_user <> v_bot then
    insert into public.follows (follower_id, following_id)
    values (v_user, v_bot), (v_bot, v_user)
    on conflict do nothing;

    insert into public.friendships (requester_id, addressee_id, status, created_at, responded_at)
    select least(v_user, v_bot), greatest(v_user, v_bot), 'accepted', now(), now()
    where not exists (
      select 1 from public.friendships f
      where least(f.requester_id, f.addressee_id) = least(v_user, v_bot)
        and greatest(f.requester_id, f.addressee_id) = greatest(v_user, v_bot)
    );
  end if;
end $$;
