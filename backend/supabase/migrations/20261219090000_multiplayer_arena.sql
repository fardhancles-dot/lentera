-- Lentera · Multiplayer With Friends
-- Mabar undangan, matchmaking random, dan Masuk Cepat (quick join).
-- Semua aturan bisnis ada di RPC security definer; browser tidak pernah
-- membaca tabel langsung. Paket 25 soal per pertandingan disimpan sekali di
-- mp_match_questions sehingga kedua pemain selalu menerima soal dan urutan
-- jawaban yang sama.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------
create table if not exists public.mp_matches (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  owner_id uuid not null references auth.users (id) on delete cascade,
  invitee_id uuid references auth.users (id) on delete set null,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  subject_name text not null default '',
  subject_slug text not null default '',
  mode text not null default 'Normal',
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  kind text not null default 'invite' check (kind in ('invite', 'random', 'quickjoin', 'room')),
  status text not null default 'waiting'
    check (status in ('waiting', 'countdown', 'active', 'completed', 'cancelled')),
  countdown_ends_at timestamptz,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists mp_matches_status_idx on public.mp_matches (status, kind, visibility);
create index if not exists mp_matches_owner_idx on public.mp_matches (owner_id, status);

create table if not exists public.mp_match_players (
  match_id uuid not null references public.mp_matches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  slot integer not null check (slot in (1, 2)),
  score integer not null default 0 check (score >= 0),
  correct_count integer not null default 0 check (correct_count >= 0),
  current_level integer not null default 1 check (current_level >= 1),
  finished_at timestamptz,
  last_seen_at timestamptz not null default now(),
  joined_at timestamptz not null default now(),
  primary key (match_id, user_id),
  unique (match_id, slot)
);

create index if not exists mp_match_players_user_idx on public.mp_match_players (user_id);

create table if not exists public.mp_match_questions (
  match_id uuid not null references public.mp_matches (id) on delete cascade,
  position integer not null check (position between 1 and 25),
  question_id uuid not null references public.questions (id) on delete cascade,
  primary key (match_id, position),
  unique (match_id, question_id)
);

create table if not exists public.mp_match_answers (
  match_id uuid not null references public.mp_matches (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  position integer not null check (position between 1 and 25),
  question_id uuid not null references public.questions (id) on delete cascade,
  answer jsonb not null default '{}'::jsonb,
  is_correct boolean not null default false,
  points integer not null default 0,
  answered_at timestamptz not null default now(),
  primary key (match_id, user_id, position)
);

create table if not exists public.mp_invites (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references auth.users (id) on delete cascade,
  to_user_id uuid not null references auth.users (id) on delete cascade,
  match_id uuid references public.mp_matches (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  subject_name text not null default '',
  mode text not null default 'Normal',
  visibility text not null default 'private' check (visibility in ('private', 'public')),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'blocked', 'expired', 'cancelled')),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  responded_at timestamptz
);

create index if not exists mp_invites_to_idx on public.mp_invites (to_user_id, status);
create index if not exists mp_invites_from_idx on public.mp_invites (from_user_id, status);

-- Satu undangan aktif per pasangan arah pengirim -> penerima.
create unique index if not exists mp_invites_pending_pair_idx
  on public.mp_invites (from_user_id, to_user_id)
  where status = 'pending';

-- Pembatasan "Blokir Undangan" 5 menit per hubungan dua pengguna.
create table if not exists public.mp_invite_blocks (
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  blocked_until timestamptz not null,
  primary key (blocker_id, blocked_id)
);

-- Cooldown kirim undangan 5 detik per pengguna (dicek di backend/database).
create table if not exists public.mp_invite_cooldowns (
  user_id uuid primary key references auth.users (id) on delete cascade,
  last_sent_at timestamptz not null default now()
);

-- Antrean matchmaking random.
create table if not exists public.mp_queue (
  user_id uuid primary key references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  mode text not null default 'Normal',
  enqueued_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create index if not exists mp_queue_subject_idx on public.mp_queue (subject_id, last_seen_at);

-- ---------------------------------------------------------------------------
-- RLS: tidak ada akses tabel langsung untuk client; semua lewat RPC.
-- ---------------------------------------------------------------------------
alter table public.mp_matches enable row level security;
alter table public.mp_match_players enable row level security;
alter table public.mp_match_questions enable row level security;
alter table public.mp_match_answers enable row level security;
alter table public.mp_invites enable row level security;
alter table public.mp_invite_blocks enable row level security;
alter table public.mp_invite_cooldowns enable row level security;
alter table public.mp_queue enable row level security;

revoke all on table public.mp_matches from anon, authenticated;
revoke all on table public.mp_match_players from anon, authenticated;
revoke all on table public.mp_match_questions from anon, authenticated;
revoke all on table public.mp_match_answers from anon, authenticated;
revoke all on table public.mp_invites from anon, authenticated;
revoke all on table public.mp_invite_blocks from anon, authenticated;
revoke all on table public.mp_invite_cooldowns from anon, authenticated;
revoke all on table public.mp_queue from anon, authenticated;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.mp_profile(p_user_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'userId', p.id,
    'username', p.username,
    'displayName', coalesce(nullif(p.display_name, ''), p.username),
    'avatarKey', coalesce(p.avatar_key, 'sprout'),
    'avatarUrl', p.avatar_url,
    'level', coalesce((
      select max(pl.level)
      from public.player_levels pl
      where pl.xp_required <= coalesce((
        select sum(x.amount)::integer from public.user_xp_ledger x where x.user_id = p.id
      ), 0)
    ), 1)
  )
  from public.profiles p
  where p.id = p_user_id;
$$;

revoke all on function public.mp_profile(uuid) from public, anon, authenticated;

-- Membersihkan undangan kedaluwarsa, antrean mati, dan room publik lama.
create or replace function public.mp_cleanup()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.mp_invites
     set status = 'expired', responded_at = now()
   where status = 'pending' and expires_at <= now();

  -- Undangan yang sudah diterima tetap mempertahankan lobby sampai pemilik
  -- menekan Mulai Pertandingan; hanya undangan tanpa status aktif yang dibatalkan.
  update public.mp_matches m
     set status = 'cancelled', updated_at = now()
   where m.status = 'waiting'
     and m.kind = 'invite'
     and not exists (
       select 1 from public.mp_invites i
       where i.match_id = m.id and i.status in ('pending', 'accepted')
     );

  update public.mp_matches m
     set status = 'cancelled', updated_at = now()
   where m.status = 'waiting'
     and m.kind = 'invite'
     and (select count(*) from public.mp_match_players mp where mp.match_id = m.id) < 2
     and not exists (
       select 1 from public.mp_invites i
       where i.match_id = m.id and i.status = 'pending'
     );

  delete from public.mp_queue
   where last_seen_at < now() - interval '15 seconds';

  update public.mp_matches
     set status = 'cancelled', updated_at = now()
   where kind = 'room' and status = 'waiting'
     and created_at < now() - interval '30 minutes';
end;
$$;

revoke all on function public.mp_cleanup() from public, anon, authenticated;

create or replace function public.mp_ensure_code()
returns text
language sql
volatile
as $$
  select 'MATCH-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8));
$$;

revoke all on function public.mp_ensure_code() from public, anon, authenticated;

-- Mengubah status countdown -> active saat waktunya habis, dan menyelesaikan
-- pertandingan jika kedua pemain sudah menjawab 25 soal.
create or replace function public.mp_transition(p_match_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_status text;
  v_done integer;
begin
  update public.mp_matches
     set status = 'active', started_at = coalesce(started_at, now()), updated_at = now()
   where id = p_match_id and status = 'countdown' and countdown_ends_at <= now();

  select status into v_status from public.mp_matches where id = p_match_id;
  if v_status = 'active' then
    select count(*)::integer into v_done
    from public.mp_match_players
    where match_id = p_match_id and finished_at is not null;

    if v_done >= 2 then
      update public.mp_matches
         set status = 'completed', completed_at = now(), updated_at = now()
       where id = p_match_id;
    end if;
  end if;
end;
$$;

revoke all on function public.mp_transition(uuid) from public, anon, authenticated;

-- Bentuk JSON lobby/pertandingan dari sudut pandang pemain.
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

-- Jenis soal yang jawabannya teks; dipakai untuk mengambil kunci tampilan.
create or replace function public.mp_correct_answer_text(p_question_id uuid)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select case
    when q.type in ('multiple_choice', 'picture_identification') then (
      select o.label from public.question_options o
      where o.question_id = q.id and o.is_correct order by o.sort_order limit 1
    )
    when q.type = 'matching_pairs' then (
      select string_agg(p.left_label || ' = ' || p.right_label, '; ' order by p.sort_order)
      from public.question_pairs p where p.question_id = q.id
    )
    else (
      select a.answer from public.question_answers a
      where a.question_id = q.id order by a.id limit 1
    )
  end
  from public.questions q
  where q.id = p_question_id;
$$;

revoke all on function public.mp_correct_answer_text(uuid) from public, anon, authenticated;

-- Memilih 25 soal acak dari bank soal mata pelajaran dan menyimpannya sebagai
-- satu paket pertandingan. Gagal jika soal aktif yang memenuhi syarat < 25.
create or replace function public.mp_pick_questions(p_match_id uuid, p_subject_id uuid)
returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if exists (select 1 from public.mp_match_questions where match_id = p_match_id) then
    select count(*)::integer into v_count
    from public.mp_match_questions where match_id = p_match_id;
    return v_count;
  end if;

  insert into public.mp_match_questions (match_id, position, question_id)
  select p_match_id, row_number() over (order by picked.rnd), picked.id
  from (
    select q.id, random() as rnd
    from public.questions q
    join public.lessons l on l.id = q.lesson_id and l.is_published
    join public.units u on u.id = l.unit_id and u.is_published
    join public.course_levels cl on cl.id = u.course_level_id and cl.is_published
    join public.courses c on c.id = cl.course_id and c.is_published
    where c.subject_id = p_subject_id
      and q.is_active
      and q.type <> 'combined'
    order by random()
    limit 25
  ) picked;

  select count(*)::integer into v_count
  from public.mp_match_questions where match_id = p_match_id;

  if v_count < 25 then
    raise exception 'not_enough_questions'
      using errcode = '22023',
            detail = 'Bank soal mata pelajaran ini belum memiliki minimal 25 soal aktif.';
  end if;

  return v_count;
end;
$$;

revoke all on function public.mp_pick_questions(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- State polling: undangan masuk, pertandingan aktif, dan antrean.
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

  perform public.mp_cleanup();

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
-- Undangan (mabar dengan teman)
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

  insert into public.mp_invites (from_user_id, to_user_id, match_id, subject_id, subject_name, mode, visibility, status, expires_at)
  values (v_user, p_to_user_id, v_match_id, v_subject.id, v_subject.name, v_mode, v_vis, 'pending', now() + interval '10 seconds')
  returning * into v_invite;

  update public.mp_invite_cooldowns set last_sent_at = now() where user_id = v_user;

  return jsonb_build_object(
    'inviteId', v_invite.id,
    'matchId', v_match_id,
    'expiresAt', v_invite.expires_at,
    'cooldownSeconds', 5
  );
end;
$$;

revoke all on function public.mp_send_invite(uuid, uuid, text, text) from public, anon;
grant execute on function public.mp_send_invite(uuid, uuid, text, text) to authenticated;

create or replace function public.mp_respond_invite(p_invite_id uuid, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_invite public.mp_invites;
  v_match public.mp_matches;
  v_has_slot boolean;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_invite from public.mp_invites where id = p_invite_id for update;
  if v_invite.id is null then
    raise exception 'invite_not_found' using errcode = 'P0002';
  end if;
  if v_invite.to_user_id <> v_user then
    raise exception 'invite_forbidden' using errcode = '42501';
  end if;
  if v_invite.status <> 'pending' then
    raise exception 'invite_closed' using errcode = '22023';
  end if;
  if v_invite.expires_at <= now() then
    update public.mp_invites set status = 'expired', responded_at = now() where id = v_invite.id;
    update public.mp_matches set status = 'cancelled', updated_at = now() where id = v_invite.match_id and status = 'waiting';
    raise exception 'invite_expired' using errcode = '22023';
  end if;

  if p_action in ('decline', 'reject') then
    update public.mp_invites set status = 'declined', responded_at = now() where id = v_invite.id;
    update public.mp_matches set status = 'cancelled', updated_at = now() where id = v_invite.match_id and status = 'waiting';
    return jsonb_build_object('status', 'declined', 'matchId', v_invite.match_id);
  end if;

  if p_action = 'block' then
    update public.mp_invites set status = 'blocked', responded_at = now() where id = v_invite.id;
    update public.mp_matches set status = 'cancelled', updated_at = now() where id = v_invite.match_id and status = 'waiting';
    insert into public.mp_invite_blocks (blocker_id, blocked_id, blocked_until)
    values (v_user, v_invite.from_user_id, now() + interval '5 minutes')
    on conflict (blocker_id, blocked_id) do update set blocked_until = excluded.blocked_until;
    return jsonb_build_object('status', 'blocked', 'blockedUntil', now() + interval '5 minutes');
  end if;

  if p_action <> 'accept' then
    raise exception 'invite_action_invalid' using errcode = '22023';
  end if;

  select * into v_match from public.mp_matches where id = v_invite.match_id for update;
  if v_match.id is null or v_match.status <> 'waiting' then
    update public.mp_invites set status = 'expired', responded_at = now() where id = v_invite.id;
    raise exception 'invite_expired' using errcode = '22023';
  end if;

  -- Room tunggu kosong milik penerima undangan ditutup agar tidak punya dua lobby.
  update public.mp_matches m
     set status = 'cancelled', updated_at = now()
   where m.owner_id = v_user and m.status = 'waiting'
     and m.id <> v_match.id
     and not exists (
       select 1 from public.mp_match_players mp
       where mp.match_id = m.id and mp.slot = 2
     );
  update public.mp_invites set status = 'cancelled', responded_at = now()
  where from_user_id = v_user and status = 'pending' and match_id <> v_match.id;

  if exists (
    select 1 from public.mp_match_players mp
    join public.mp_matches m on m.id = mp.match_id
    where mp.user_id = v_user
      and m.id <> v_match.id
      and m.status in ('waiting', 'countdown', 'active')
  ) then
    raise exception 'player_busy' using errcode = '22023';
  end if;

  select exists (
    select 1 from public.mp_match_players where match_id = v_match.id and slot = 2
  ) into v_has_slot;

  if not v_has_slot then
    insert into public.mp_match_players (match_id, user_id, slot)
    values (v_match.id, v_user, 2);
  end if;

  update public.mp_matches set invitee_id = v_user, updated_at = now() where id = v_match.id;
  update public.mp_invites set status = 'accepted', responded_at = now() where id = v_invite.id;

  return jsonb_build_object('status', 'accepted', 'matchId', v_match.id);
end;
$$;

revoke all on function public.mp_respond_invite(uuid, text) from public, anon;
grant execute on function public.mp_respond_invite(uuid, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Room publik (untuk Masuk Cepat) dan Masuk Cepat
-- ---------------------------------------------------------------------------
create or replace function public.mp_open_room(p_subject_id uuid, p_mode text, p_visibility text)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_match public.mp_matches;
  v_room_id uuid;
  v_subject public.subjects;
  v_count integer;
  v_mode text := coalesce(nullif(btrim(p_mode), ''), 'Normal');
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform public.mp_cleanup();

  select * into v_match
  from public.mp_matches m
  join public.mp_match_players mp on mp.match_id = m.id and mp.user_id = v_user
  where m.status in ('waiting', 'countdown', 'active')
  order by m.created_at desc
  limit 1;

  if v_match.id is not null then
    -- Sudah di pertandingan/room lain: room publik hanya boleh diubah saat masih menunggu.
    if v_match.owner_id = v_user and v_match.status = 'waiting' and v_match.kind = 'room' then
      if p_visibility <> 'public' then
        update public.mp_matches set status = 'cancelled', updated_at = now()
        where id = v_match.id
          and not exists (select 1 from public.mp_match_players where match_id = v_match.id and slot = 2);
        return jsonb_build_object('matchId', null);
      end if;
      update public.mp_matches
         set subject_id = p_subject_id, subject_name = (select name from public.subjects where id = p_subject_id),
             subject_slug = (select slug from public.subjects where id = p_subject_id),
             mode = v_mode, visibility = 'public', updated_at = now()
       where id = v_match.id;
      return jsonb_build_object('matchId', v_match.id);
    end if;
    return jsonb_build_object('matchId', v_match.id);
  end if;

  if p_visibility <> 'public' then
    return jsonb_build_object('matchId', null);
  end if;

  select * into v_subject from public.subjects where id = p_subject_id and status = 'active';
  if v_subject.id is null then
    raise exception 'subject_not_found' using errcode = 'P0002';
  end if;

  select count(*)::integer into v_count
  from public.questions q
  join public.lessons l on l.id = q.lesson_id and l.is_published
  join public.units u on u.id = l.unit_id and u.is_published
  join public.course_levels cl on cl.id = u.course_level_id and cl.is_published
  join public.courses c on c.id = cl.course_id and c.is_published
  where c.subject_id = p_subject_id and q.is_active and q.type <> 'combined';
  if v_count < 25 then
    raise exception 'not_enough_questions' using errcode = '22023';
  end if;

  insert into public.mp_matches (code, owner_id, subject_id, subject_name, subject_slug, mode, visibility, kind, status)
  values (public.mp_ensure_code(), v_user, v_subject.id, v_subject.name, v_subject.slug, v_mode, 'public', 'room', 'waiting')
  returning id into v_room_id;

  insert into public.mp_match_players (match_id, user_id, slot) values (v_room_id, v_user, 1);
  return jsonb_build_object('matchId', v_room_id);
end;
$$;

revoke all on function public.mp_open_room(uuid, text, text) from public, anon;
grant execute on function public.mp_open_room(uuid, text, text) to authenticated;

create or replace function public.mp_quick_join()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_match_id uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform public.mp_cleanup();

  -- Pemain yang sudah berada di lobby/pertandingan tidak boleh bergabung lagi.
  if exists (
    select 1 from public.mp_match_players mp
    join public.mp_matches m on m.id = mp.match_id
    where mp.user_id = v_user and m.status in ('waiting', 'countdown', 'active')
  ) then
    return jsonb_build_object('found', false);
  end if;

  -- Hanya room publik milik pemain lain yang belum penuh, belum mulai, dan
  -- pemiliknya masih aktif di lobby.
  select m.id into v_match_id
  from public.mp_matches m
  join public.mp_match_players owner_mp on owner_mp.match_id = m.id and owner_mp.slot = 1
  where m.kind = 'room'
    and m.visibility = 'public'
    and m.status = 'waiting'
    and m.owner_id <> v_user
    and m.created_at > now() - interval '30 minutes'
    and owner_mp.last_seen_at > now() - interval '20 seconds'
    and not exists (
      select 1 from public.mp_match_players mp where mp.match_id = m.id and mp.slot = 2
    )
    and not exists (
      select 1 from public.mp_match_players mp where mp.match_id = m.id and mp.user_id = v_user
    )
  order by m.created_at asc
  limit 1
  for update of m skip locked;

  if v_match_id is null then
    return jsonb_build_object('found', false);
  end if;

  insert into public.mp_match_players (match_id, user_id, slot)
  values (v_match_id, v_user, 2)
  on conflict (match_id, user_id) do nothing;

  update public.mp_matches set invitee_id = v_user, updated_at = now() where id = v_match_id;

  return jsonb_build_object('found', true, 'matchId', v_match_id);
end;
$$;

revoke all on function public.mp_quick_join() from public, anon;
grant execute on function public.mp_quick_join() to authenticated;

-- ---------------------------------------------------------------------------
-- Matchmaking random (antrean aman terhadap permintaan bersamaan)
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

create or replace function public.mp_queue_leave()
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
  delete from public.mp_queue where user_id = v_user;

  -- Jika pemain sudah terpasang saat membatalkan, batalkan pertandingan yang belum mulai.
  update public.mp_matches m
     set status = 'cancelled', updated_at = now()
   where m.status = 'countdown'
     and m.kind = 'random'
     and exists (
       select 1 from public.mp_match_players mp
       where mp.match_id = m.id and mp.user_id = v_user
     );
  return jsonb_build_object('status', 'cancelled');
end;
$$;

revoke all on function public.mp_queue_leave() from public, anon;
grant execute on function public.mp_queue_leave() to authenticated;

-- ---------------------------------------------------------------------------
-- Lobby, mulai pertandingan, soal, jawaban, heartbeat, keluar
-- ---------------------------------------------------------------------------
create or replace function public.mp_start_match(p_match_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_match public.mp_matches;
  v_players integer;
  v_questions integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_match from public.mp_matches where id = p_match_id for update;
  if v_match.id is null then
    raise exception 'match_not_found' using errcode = 'P0002';
  end if;
  if v_match.owner_id <> v_user then
    raise exception 'not_match_owner' using errcode = '42501';
  end if;
  if v_match.status <> 'waiting' then
    if v_match.status in ('countdown', 'active') then
      return public.mp_match_json(p_match_id, v_user);
    end if;
    raise exception 'match_not_waiting' using errcode = '22023';
  end if;

  select count(*)::integer into v_players from public.mp_match_players where match_id = p_match_id;
  if v_players < 2 then
    raise exception 'need_opponent' using errcode = '22023';
  end if;

  v_questions := public.mp_pick_questions(p_match_id, v_match.subject_id);
  if v_questions < 25 then
    raise exception 'not_enough_questions' using errcode = '22023';
  end if;

  update public.mp_matches
     set status = 'countdown', countdown_ends_at = now() + interval '3 seconds', updated_at = now()
   where id = p_match_id;

  return public.mp_match_json(p_match_id, v_user);
end;
$$;

revoke all on function public.mp_start_match(uuid) from public, anon;
grant execute on function public.mp_start_match(uuid) to authenticated;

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

  perform public.mp_cleanup();
  return public.mp_match_json(p_match_id, v_user);
end;
$$;

revoke all on function public.mp_lobby_state(uuid) from public, anon;
grant execute on function public.mp_lobby_state(uuid) to authenticated;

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
  v_both_done integer;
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

create or replace function public.mp_heartbeat(p_match_id uuid)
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
  if p_match_id is not null then
    update public.mp_match_players set last_seen_at = now()
    where match_id = p_match_id and user_id = v_user;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.mp_heartbeat(uuid) from public, anon;
grant execute on function public.mp_heartbeat(uuid) to authenticated;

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
    -- Pertandingan berjalan: pemain ditandai offline, sesi tetap bisa dilanjutkan.
    update public.mp_match_players set last_seen_at = now() - interval '1 hour'
    where match_id = p_match_id and user_id = v_user;
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.mp_leave_match(uuid) from public, anon;
grant execute on function public.mp_leave_match(uuid) to authenticated;
