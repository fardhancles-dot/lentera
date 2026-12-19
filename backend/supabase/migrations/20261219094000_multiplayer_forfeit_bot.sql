-- Lentera · Multiplayer keluar paksa saat lawan bot
--
-- Jika pemain keluar dari pertandingan yang lawannya bot, bot langsung
-- menyelesaikan sisa 25 soal agar pertandingan selesai dan pemain bisa
-- diundang bot lagi (tidak tertahan di match aktif yang menggantung).

-- ---------------------------------------------------------------------------
-- Bot menyelesaikan 25 soal saat lawannya sudah keluar (left_at terisi)
-- ---------------------------------------------------------------------------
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

  -- Lawan sudah keluar (forfeit): bot menyelesaikan seluruh sisa soal.
  if exists (
    select 1 from public.mp_match_players mp
    where mp.match_id = p_match_id
      and mp.left_at is not null
  ) then
    v_target := 25;
  end if;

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
-- Keluar paksa: setelah menandai keluar, jalankan giliran bot (jika ada)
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
      update public.mp_matches set status = 'cancelled', updated_at = now() where id = p_match_id;
      update public.mp_invites set status = 'cancelled', responded_at = now()
      where match_id = p_match_id and status = 'pending';
    else
      delete from public.mp_match_players where match_id = p_match_id and user_id = v_user;
      update public.mp_invites set status = 'cancelled', responded_at = now()
      where match_id = p_match_id and status in ('pending', 'accepted');
      update public.mp_matches set invitee_id = null, status = 'cancelled', updated_at = now()
      where id = p_match_id;
    end if;
  elsif v_match.status in ('countdown', 'active') then
    update public.mp_match_players
       set left_at = coalesce(left_at, now()),
           finished_at = coalesce(finished_at, now()),
           current_level = 25,
           last_seen_at = now() - interval '1 hour'
     where match_id = p_match_id and user_id = v_user;
    update public.mp_matches set updated_at = now() where id = p_match_id;
    perform public.mp_transition(p_match_id);
    perform public.mp_bot_play(p_match_id);
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.mp_leave_match(uuid) from public, anon;
grant execute on function public.mp_leave_match(uuid) to authenticated;
