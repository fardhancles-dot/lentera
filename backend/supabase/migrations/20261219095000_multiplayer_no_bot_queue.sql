-- Lentera · Hapus fallback bot setelah 3 detik pada pencarian lawan acak
--
-- Pencarian lawan (mp_queue_tick) kini hanya memasangkan pemain manusia yang
-- sedang online di antrean. Bila belum ada lawan nyata, pemain tetap menunggu
-- di antrean (status 'searching') dan tidak lagi dipasangkan dengan bot.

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

  -- Cari lawan nyata yang sedang online di antrean, utamakan mapel dan mode sama.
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

    perform public.mp_pick_questions(v_match_id, p_subject_id);

    return jsonb_build_object('status', 'matched', 'matchId', v_match_id);
  end if;

  -- Tidak ada lawan nyata: tetap menunggu di antrean (tanpa fallback bot).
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
