-- Lentera · Central item system
-- One catalog (`shop_items`) feeds the shop, the bag, quick slots, event
-- rewards, and the admin Item & Bantuan center. Existing heart potion and
-- streak freeze rows keep working through the same catalog.

-- ---------------------------------------------------------------------------
-- Catalog fields
-- ---------------------------------------------------------------------------
alter table public.shop_items
  add column if not exists category text not null default 'support',
  add column if not exists effect_type text,
  add column if not exists currency text not null default 'coins',
  add column if not exists price_diamonds integer not null default 0,
  add column if not exists is_shop_visible boolean not null default true,
  add column if not exists is_event_reward boolean not null default false,
  add column if not exists event_reward_quantity integer not null default 1,
  add column if not exists uses_per_item integer not null default 1,
  add column if not exists is_usable_in_gameplay boolean not null default true,
  add column if not exists is_consumable boolean not null default true,
  add column if not exists archived_at timestamptz;

alter table public.shop_items drop constraint if exists shop_items_kind_check;
alter table public.shop_items
  add constraint shop_items_kind_check
  check (kind in ('heart_potion', 'streak_freeze', 'hint_reveal'));

alter table public.shop_items drop constraint if exists shop_items_currency_check;
alter table public.shop_items
  add constraint shop_items_currency_check
  check (currency in ('coins', 'diamonds'));

alter table public.shop_items drop constraint if exists shop_items_price_diamonds_check;
alter table public.shop_items
  add constraint shop_items_price_diamonds_check check (price_diamonds >= 0);

alter table public.shop_items drop constraint if exists shop_items_event_reward_quantity_check;
alter table public.shop_items
  add constraint shop_items_event_reward_quantity_check
  check (event_reward_quantity between 1 and 99);

alter table public.shop_items drop constraint if exists shop_items_uses_per_item_check;
alter table public.shop_items
  add constraint shop_items_uses_per_item_check check (uses_per_item between 1 and 99);

update public.shop_items
set category = case when kind in ('heart_potion', 'streak_freeze') then 'support' else category end,
    is_shop_visible = is_active
where archived_at is null;

-- The single Lampu Petunjuk row used by shop, inventory, slots and events.
insert into public.shop_items (
  slug, name, description, kind, category, effect_type, price_coins, currency,
  price_diamonds, max_stack, icon, sort_order, is_active, is_shop_visible,
  is_event_reward, event_reward_quantity, uses_per_item,
  is_usable_in_gameplay, is_consumable, rarity
) values (
  'lampu-petunjuk',
  'Lampu Petunjuk',
  'Membantu menemukan jawaban benar dari satu soal yang sedang kamu kerjakan.',
  'hint_reveal',
  'support',
  'hint_reveal_answer',
  250,
  'coins',
  0,
  20,
  'bulb',
  10,
  true,
  true,
  true,
  3,
  1,
  true,
  true,
  'rare'
)
on conflict (slug) do update set
  name = excluded.name,
  description = excluded.description,
  kind = excluded.kind,
  category = excluded.category,
  effect_type = excluded.effect_type,
  icon = excluded.icon,
  max_stack = excluded.max_stack,
  is_shop_visible = true,
  is_event_reward = true;

-- ---------------------------------------------------------------------------
-- Quick slots (4 per player) and item usage history
-- ---------------------------------------------------------------------------
create table if not exists public.user_quick_items (
  user_id uuid not null references auth.users (id) on delete cascade,
  slot smallint not null check (slot between 1 and 4),
  item_id uuid not null references public.shop_items (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, slot),
  unique (user_id, item_id)
);

create table if not exists public.item_usage_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  item_id uuid not null references public.shop_items (id) on delete cascade,
  context_type text not null check (context_type in ('lesson', 'practice')),
  context_id uuid not null,
  question_id uuid not null references public.questions (id) on delete cascade,
  answer_text text not null default '',
  created_at timestamptz not null default now(),
  unique (user_id, item_id, context_type, context_id, question_id)
);

create index if not exists item_usage_log_user_idx
  on public.item_usage_log (user_id, created_at desc);

alter table public.user_quick_items enable row level security;
alter table public.item_usage_log enable row level security;

drop policy if exists "user_quick_items_select_own" on public.user_quick_items;
create policy "user_quick_items_select_own"
  on public.user_quick_items for select to authenticated
  using (user_id = auth.uid());

drop policy if exists "item_usage_log_select_own" on public.item_usage_log;
create policy "item_usage_log_select_own"
  on public.item_usage_log for select to authenticated
  using (user_id = auth.uid());

revoke all on public.user_quick_items from anon, authenticated;
revoke all on public.item_usage_log from anon, authenticated;
grant select on public.user_quick_items to authenticated;
grant select on public.item_usage_log to authenticated;

-- ---------------------------------------------------------------------------
-- Event rewards point at the same catalog row
-- ---------------------------------------------------------------------------
alter table public.game_events
  add column if not exists reward_item_id uuid references public.shop_items (id) on delete set null,
  add column if not exists reward_item_quantity integer not null default 1
    check (reward_item_quantity between 1 and 99);

alter table public.shop_purchases
  add column if not exists currency text not null default 'coins',
  add column if not exists price_diamonds integer not null default 0;

-- ---------------------------------------------------------------------------
-- Reads
-- ---------------------------------------------------------------------------
create or replace function public.get_shop_catalog()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_coins integer;
  v_diamonds integer;
  v_items jsonb;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform public.ensure_player_progress(v_user);
  select coins, diamonds into v_coins, v_diamonds
  from public.user_wallets where user_id = v_user;
  v_coins := coalesce(v_coins, 0);
  v_diamonds := coalesce(v_diamonds, 0);

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.id,
    'slug', i.slug,
    'name', i.name,
    'description', i.description,
    'kind', i.kind,
    'category', i.category,
    'effectType', i.effect_type,
    'priceCoins', i.price_coins,
    'priceDiamonds', i.price_diamonds,
    'currency', i.currency,
    'maxStack', i.max_stack,
    'owned', coalesce(inv.quantity, 0),
    'canBuy', case
      when i.currency = 'diamonds' then v_diamonds >= i.price_diamonds
      else v_coins >= i.price_coins
    end and coalesce(inv.quantity, 0) < i.max_stack,
    'icon', i.icon,
    'rarity', i.rarity,
    'imageUrl', i.image_url
  ) order by i.sort_order, i.name), '[]'::jsonb)
  into v_items
  from public.shop_items i
  left join public.user_inventory inv
    on inv.item_id = i.id and inv.user_id = v_user
  where i.is_active
    and i.is_shop_visible
    and i.archived_at is null;

  return jsonb_build_object(
    'coins', v_coins,
    'diamonds', v_diamonds,
    'items', coalesce(v_items, '[]'::jsonb)
  );
end;
$$;

create or replace function public.get_my_inventory()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_coins integer;
  v_diamonds integer;
  v_freezes integer;
  v_items jsonb;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  perform public.ensure_player_progress(v_user);

  select coins, diamonds into v_coins, v_diamonds
  from public.user_wallets where user_id = v_user;
  select freezes into v_freezes from public.user_streaks where user_id = v_user;

  select coalesce(jsonb_agg(jsonb_build_object(
    'id', i.id,
    'slug', i.slug,
    'name', i.name,
    'description', i.description,
    'kind', i.kind,
    'category', i.category,
    'effectType', i.effect_type,
    'quantity', inv.quantity,
    'maxStack', i.max_stack,
    'icon', i.icon,
    'rarity', i.rarity,
    'imageUrl', i.image_url,
    'slot', qi.slot
  ) order by i.sort_order, i.name), '[]'::jsonb)
  into v_items
  from public.user_inventory inv
  join public.shop_items i on i.id = inv.item_id
  left join public.user_quick_items qi
    on qi.item_id = inv.item_id and qi.user_id = inv.user_id
  where inv.user_id = v_user and inv.quantity > 0;

  return jsonb_build_object(
    'coins', coalesce(v_coins, 0),
    'diamonds', coalesce(v_diamonds, 0),
    'streakFreezes', coalesce(v_freezes, 0),
    'items', coalesce(v_items, '[]'::jsonb)
  );
end;
$$;

create or replace function public.get_quick_items()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_slots jsonb;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select coalesce(jsonb_agg(slot_row order by slot_number), '[]'::jsonb)
  into v_slots
  from (
    select n.slot_number,
      case
        when i.id is null or i.archived_at is not null or not i.is_active or coalesce(inv.quantity, 0) <= 0
          then jsonb_build_object('slot', n.slot_number, 'item', null)
        else jsonb_build_object(
          'slot', n.slot_number,
          'item', jsonb_build_object(
            'id', i.id,
            'slug', i.slug,
            'name', i.name,
            'description', i.description,
            'kind', i.kind,
            'effectType', i.effect_type,
            'icon', i.icon,
            'rarity', i.rarity,
            'imageUrl', i.image_url,
            'quantity', inv.quantity
          )
        )
      end as slot_row
    from generate_series(1, 4) as n(slot_number)
    left join public.user_quick_items qi
      on qi.user_id = v_user and qi.slot = n.slot_number
    left join public.shop_items i on i.id = qi.item_id
    left join public.user_inventory inv
      on inv.user_id = v_user and inv.item_id = qi.item_id
  ) rows;

  return jsonb_build_object('slots', v_slots);
end;
$$;

create or replace function public.set_quick_item(p_slot integer, p_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_quantity integer;
  v_item public.shop_items;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if p_slot is null or p_slot < 1 or p_slot > 4 then
    raise exception 'quick_slot_invalid' using errcode = '22023';
  end if;

  select * into v_item from public.shop_items
  where id = p_item_id and is_active and archived_at is null;
  if v_item.id is null then
    raise exception 'item_not_found' using errcode = 'P0002';
  end if;

  select quantity into v_quantity
  from public.user_inventory
  where user_id = v_user and item_id = p_item_id
  for update;

  if coalesce(v_quantity, 0) <= 0 then
    raise exception 'inventory_item_not_owned' using errcode = '22023';
  end if;

  delete from public.user_quick_items
  where user_id = v_user and item_id = p_item_id and slot <> p_slot;

  insert into public.user_quick_items (user_id, slot, item_id)
  values (v_user, p_slot, p_item_id)
  on conflict (user_id, slot) do update set
    item_id = excluded.item_id,
    updated_at = now();

  return public.get_quick_items();
end;
$$;

create or replace function public.clear_quick_item(p_slot integer)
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
  if p_slot is null or p_slot < 1 or p_slot > 4 then
    raise exception 'quick_slot_invalid' using errcode = '22023';
  end if;

  delete from public.user_quick_items
  where user_id = v_user and slot = p_slot;

  return public.get_quick_items();
end;
$$;

-- ---------------------------------------------------------------------------
-- Hint item use. One row in item_usage_log per question blocks double spend.
-- The item is only decremented after the official answer was found.
-- ---------------------------------------------------------------------------
create or replace function public.use_hint_item(
  p_item_id uuid,
  p_context_type text,
  p_context_id uuid,
  p_question_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_item public.shop_items;
  v_kind text := lower(btrim(coalesce(p_context_type, '')));
  v_question public.questions;
  v_answer_text text;
  v_option_id uuid;
  v_pairs jsonb;
  v_quantity integer := 0;
  v_already boolean := false;
  v_slot integer;
  v_type text;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  if v_kind not in ('lesson', 'practice') then
    raise exception 'hint_context_invalid' using errcode = '22023';
  end if;
  if p_context_id is null or p_question_id is null then
    raise exception 'hint_context_invalid' using errcode = '22023';
  end if;

  select * into v_item from public.shop_items
  where id = p_item_id and is_active and archived_at is null;
  if v_item.id is null then
    raise exception 'item_not_found' using errcode = 'P0002';
  end if;
  if coalesce(v_item.effect_type, '') <> 'hint_reveal_answer'
    or not v_item.is_usable_in_gameplay
    or not v_item.is_consumable then
    raise exception 'inventory_item_unsupported' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.user_quick_items
    where user_id = v_user and item_id = p_item_id
  ) then
    raise exception 'quick_item_not_equipped' using errcode = '22023';
  end if;

  if v_kind = 'lesson' then
    if not exists (
      select 1
      from public.lesson_attempts a
      join public.questions q on q.lesson_id = a.lesson_id
      where a.id = p_context_id
        and a.user_id = v_user
        and a.status = 'in_progress'
        and q.id = p_question_id
        and q.is_active
    ) then
      raise exception 'hint_context_invalid' using errcode = '22023';
    end if;
  else
    if not exists (
      select 1
      from public.practice_sessions s
      join public.practice_session_questions sq on sq.session_id = s.id
      where s.id = p_context_id
        and s.user_id = v_user
        and s.status = 'in_progress'
        and sq.question_id = p_question_id
    ) then
      raise exception 'hint_context_invalid' using errcode = '22023';
    end if;
  end if;

  select * into v_question from public.questions
  where id = p_question_id and is_active;
  if v_question.id is null then
    raise exception 'hint_unavailable' using errcode = '22023';
  end if;

  v_type := v_question.type;
  if v_type = 'combined' and coalesce(v_question.scene->'answer'->>'mode', '') <> '' then
    v_type := v_question.scene->'answer'->>'mode';
  end if;

  v_answer_text := coalesce(public.correct_answer_text(p_question_id), '');

  if v_type in ('multiple_choice', 'listening', 'picture_choice', 'conversation', 'story', 'combined_choice') then
    select o.id into v_option_id
    from public.question_options o
    where o.question_id = p_question_id and o.is_correct
    order by o.sort_order
    limit 1;
  elsif v_type = 'matching' then
    select coalesce(jsonb_agg(jsonb_build_object(
      'leftId', p.left_id, 'left', p.left_label,
      'rightId', p.right_id, 'right', p.right_label
    ) order by p.sort_order), '[]'::jsonb)
    into v_pairs
    from public.question_pairs p
    where p.question_id = p_question_id;

    if coalesce(jsonb_array_length(v_pairs), 0) = 0 then
      v_pairs := null;
    end if;
  end if;

  if btrim(v_answer_text) = '' and v_option_id is null and v_pairs is null then
    raise exception 'hint_unavailable' using errcode = '22023';
  end if;

  insert into public.item_usage_log (
    user_id, item_id, context_type, context_id, question_id, answer_text
  ) values (
    v_user, p_item_id, v_kind, p_context_id, p_question_id, v_answer_text
  )
  on conflict (user_id, item_id, context_type, context_id, question_id) do nothing;

  if found then
    select quantity into v_quantity
    from public.user_inventory
    where user_id = v_user and item_id = p_item_id
    for update;

    if coalesce(v_quantity, 0) <= 0 then
      raise exception 'inventory_item_not_owned' using errcode = '22023';
    end if;

    update public.user_inventory
    set quantity = quantity - 1, updated_at = now()
    where user_id = v_user and item_id = p_item_id
    returning quantity into v_quantity;

    delete from public.user_quick_items
    where user_id = v_user and item_id = p_item_id and v_quantity <= 0;
  else
    v_already := true;
    select quantity into v_quantity
    from public.user_inventory
    where user_id = v_user and item_id = p_item_id;
  end if;

  select slot into v_slot from public.user_quick_items
  where user_id = v_user and item_id = p_item_id;

  if v_already then
    update public.item_usage_log
    set answer_text = v_answer_text
    where user_id = v_user and item_id = p_item_id
      and context_type = v_kind and context_id = p_context_id
      and question_id = p_question_id;
  end if;

  return jsonb_build_object(
    'itemId', p_item_id,
    'quantity', coalesce(v_quantity, 0),
    'slot', v_slot,
    'alreadyRevealed', v_already,
    'answerText', v_answer_text,
    'optionId', v_option_id,
    'pairs', coalesce(v_pairs, '[]'::jsonb),
    'questionType', v_question.type
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Shop purchase supports both existing currencies without trusting frontend.
-- ---------------------------------------------------------------------------
create or replace function public.purchase_shop_item(p_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_item public.shop_items;
  v_coins integer;
  v_diamonds integer;
  v_owned integer;
  v_purchase_id uuid;
  v_quantity integer;
  v_price integer;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_item
  from public.shop_items
  where id = p_item_id and is_active and is_shop_visible and archived_at is null;

  if v_item.id is null then
    raise exception 'shop_item_not_found' using errcode = 'P0002';
  end if;

  insert into public.user_wallets (user_id, coins)
  values (v_user, 0)
  on conflict (user_id) do nothing;

  select coins, diamonds into v_coins, v_diamonds
  from public.user_wallets
  where user_id = v_user
  for update;

  select quantity into v_owned
  from public.user_inventory
  where user_id = v_user and item_id = p_item_id
  for update;

  v_owned := coalesce(v_owned, 0);

  if v_owned >= v_item.max_stack then
    raise exception 'inventory_full' using errcode = '22023';
  end if;

  v_price := case when v_item.currency = 'diamonds'
    then v_item.price_diamonds else v_item.price_coins end;

  if v_item.currency = 'diamonds' then
    if coalesce(v_diamonds, 0) < v_price then
      raise exception 'not_enough_diamonds' using errcode = '22023';
    end if;
  else
    if coalesce(v_coins, 0) < v_price then
      raise exception 'not_enough_coins' using errcode = '22023';
    end if;
  end if;

  insert into public.shop_purchases (user_id, item_id, price_coins, currency, price_diamonds)
  values (v_user, p_item_id, case when v_item.currency = 'coins' then v_price else 0 end,
    v_item.currency, case when v_item.currency = 'diamonds' then v_price else 0 end)
  returning id into v_purchase_id;

  if v_item.currency = 'diamonds' then
    update public.user_wallets
    set diamonds = diamonds - v_price, updated_at = now()
    where user_id = v_user
    returning diamonds into v_diamonds;

    insert into public.diamond_transactions (user_id, amount, source, reference_id)
    values (v_user, -v_price, 'shop_purchase', 'shop:' || v_purchase_id)
    on conflict do nothing;
  else
    update public.user_wallets
    set coins = coins - v_price, updated_at = now()
    where user_id = v_user
    returning coins into v_coins;

    insert into public.coin_transactions (user_id, amount, source, reference_id)
    values (v_user, -v_price, 'shop_purchase', 'shop:' || v_purchase_id)
    on conflict do nothing;
  end if;

  insert into public.user_inventory (user_id, item_id, quantity)
  values (v_user, p_item_id, 1)
  on conflict (user_id, item_id) do update
  set quantity = public.user_inventory.quantity + 1,
      updated_at = now()
  returning quantity into v_quantity;

  return jsonb_build_object(
    'itemId', p_item_id,
    'slug', v_item.slug,
    'quantity', v_quantity,
    'priceCoins', case when v_item.currency = 'coins' then v_price else 0 end,
    'priceDiamonds', case when v_item.currency = 'diamonds' then v_price else 0 end,
    'currency', v_item.currency,
    'coinBalance', coalesce(v_coins, 0),
    'diamondBalance', coalesce(v_diamonds, 0)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Event claim grants the linked catalog item exactly once
-- ---------------------------------------------------------------------------
create or replace function public.get_active_event()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_week date := public.league_week_start(now());
  v_event public.game_events;
  v_item public.shop_items;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  v_event := public.ensure_week_event(v_week);

  if v_event.reward_item_id is not null then
    select * into v_item from public.shop_items where id = v_event.reward_item_id;
  end if;

  return jsonb_build_object(
    'id', v_event.id,
    'title', v_event.title,
    'description', v_event.description,
    'targetXp', v_event.target_xp,
    'rewardCoins', v_event.reward_coins,
    'rewardItemId', v_event.reward_item_id,
    'rewardItemName', coalesce(v_item.name, ''),
    'rewardItemQuantity', case when v_event.reward_item_id is null then 0 else v_event.reward_item_quantity end,
    'rewardItemIcon', coalesce(v_item.icon, ''),
    'startsAt', v_event.starts_at,
    'endsAt', v_event.ends_at,
    'progress', least(v_event.target_xp, public.weekly_xp_for(v_user, v_week)),
    'weeklyXp', public.weekly_xp_for(v_user, v_week),
    'claimed', exists (
      select 1 from public.user_event_claims
      where user_id = v_user and event_id = v_event.id
    ),
    'canClaim', public.weekly_xp_for(v_user, v_week) >= v_event.target_xp
      and not exists (
        select 1 from public.user_event_claims
        where user_id = v_user and event_id = v_event.id
      )
  );
end;
$$;

create or replace function public.claim_event_reward()
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_week date := public.league_week_start(now());
  v_event public.game_events;
  v_claimed boolean;
  v_item public.shop_items;
  v_item_quantity integer := 0;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  v_event := public.ensure_week_event(v_week);

  if public.weekly_xp_for(v_user, v_week) < v_event.target_xp then
    raise exception 'event_not_complete' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended('event:' || v_user::text || ':' || v_event.id::text, 0)
  );

  select exists (
    select 1 from public.user_event_claims
    where user_id = v_user and event_id = v_event.id
  ) into v_claimed;

  if v_claimed then
    return jsonb_build_object(
      'alreadyClaimed', true,
      'coinsAwarded', 0
    );
  end if;

  insert into public.user_event_claims (user_id, event_id, coins, xp)
  values (v_user, v_event.id, v_event.reward_coins, v_event.reward_xp);

  if v_event.reward_coins > 0 then
    insert into public.user_wallets (user_id, coins)
    values (v_user, v_event.reward_coins)
    on conflict (user_id) do update set
      coins = public.user_wallets.coins + v_event.reward_coins,
      updated_at = now();

    insert into public.coin_transactions (
      user_id, amount, source, reference_id
    )
    values (v_user, v_event.reward_coins, 'event_reward', v_event.id::text)
    on conflict (user_id, source, reference_id) where reference_id is not null
    do nothing;
  end if;

  if v_event.reward_xp > 0 then
    insert into public.user_xp_ledger (
      user_id, amount, source, reference_id
    )
    values (v_user, v_event.reward_xp, 'event_reward', v_event.id::text)
    on conflict (user_id, source, reference_id) where reference_id is not null
    do nothing;
  end if;

  if v_event.reward_item_id is not null and v_event.reward_item_quantity > 0 then
    select * into v_item from public.shop_items where id = v_event.reward_item_id;
    if v_item.id is not null then
      insert into public.user_inventory (user_id, item_id, quantity)
      values (v_user, v_event.reward_item_id, v_event.reward_item_quantity)
      on conflict (user_id, item_id) do update set
        quantity = least(
          (select max_stack from public.shop_items where id = v_event.reward_item_id),
          public.user_inventory.quantity + v_event.reward_item_quantity
        ),
        updated_at = now()
      returning quantity into v_item_quantity;

      insert into public.notifications (user_id, kind, title, body, link)
      values (
        v_user,
        'event',
        'Hadiah event diterima',
        v_item.name || ' ×' || v_event.reward_item_quantity || ' masuk ke tasmu.',
        '/inventory'
      );
    end if;
  end if;

  return jsonb_build_object(
    'alreadyClaimed', false,
    'coinsAwarded', v_event.reward_coins,
    'xpAwarded', v_event.reward_xp,
    'itemAwarded', case when v_event.reward_item_id is null then null else jsonb_build_object(
      'id', v_event.reward_item_id,
      'name', coalesce(v_item.name, ''),
      'quantity', v_event.reward_item_quantity,
      'owned', v_item_quantity
    ) end
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin: one catalog read plus focused write RPCs
-- ---------------------------------------------------------------------------
create or replace function public.admin_get_items()
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
begin
  perform public.admin_require_permission('gamification.manage');

  return jsonb_build_object(
    'items', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', i.id,
        'slug', i.slug,
        'name', i.name,
        'description', i.description,
        'kind', i.kind,
        'category', i.category,
        'effectType', i.effect_type,
        'priceCoins', i.price_coins,
        'currency', i.currency,
        'priceDiamonds', i.price_diamonds,
        'maxStack', i.max_stack,
        'icon', i.icon,
        'sortOrder', i.sort_order,
        'isActive', i.is_active,
        'isShopVisible', i.is_shop_visible,
        'isEventReward', i.is_event_reward,
        'eventRewardQuantity', i.event_reward_quantity,
        'usesPerItem', i.uses_per_item,
        'isUsableInGameplay', i.is_usable_in_gameplay,
        'isConsumable', i.is_consumable,
        'rarity', i.rarity,
        'imageUrl', i.image_url,
        'imagePath', i.image_path,
        'archivedAt', i.archived_at,
        'ownedBy', coalesce((
          select count(*) from public.user_inventory inv
          where inv.item_id = i.id and inv.quantity > 0
        ), 0)
      ) order by i.sort_order, i.name), '[]'::jsonb)
      from public.shop_items i
    ),
    'events', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id', e.id,
        'title', e.title,
        'rewardItemId', e.reward_item_id,
        'rewardItemName', i.name,
        'rewardItemQuantity', e.reward_item_quantity
      ) order by e.starts_at desc), '[]'::jsonb)
      from public.game_events e
      left join public.shop_items i on i.id = e.reward_item_id
    )
  );
end;
$$;

create or replace function public.admin_save_item(
  p_payload jsonb,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_kind text := lower(btrim(coalesce(p_payload->>'kind', '')));
  v_effect text := nullif(btrim(coalesce(p_payload->>'effectType', '')), '');
  v_slug text := lower(btrim(coalesce(p_payload->>'slug', '')));
  v_currency text := lower(btrim(coalesce(p_payload->>'currency', 'coins')));
  v_before jsonb := '{}'::jsonb;
  v_after jsonb;
begin
  perform public.admin_require_permission('gamification.manage');

  if v_kind not in ('heart_potion', 'streak_freeze', 'hint_reveal') then
    raise exception 'item_kind_invalid' using errcode = '22023';
  end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{2,60}$' then
    raise exception 'slug_invalid' using errcode = '22023';
  end if;
  if v_currency not in ('coins', 'diamonds') then
    raise exception 'currency_invalid' using errcode = '22023';
  end if;
  if v_kind = 'hint_reveal' and coalesce(v_effect, '') <> 'hint_reveal_answer' then
    raise exception 'effect_type_invalid' using errcode = '22023';
  end if;
  if v_effect is not null and v_effect <> 'hint_reveal_answer' then
    raise exception 'effect_type_unsupported' using errcode = '22023';
  end if;

  if v_id is not null then
    select to_jsonb(i) into v_before from public.shop_items i where i.id = v_id;
    if v_before = '{}'::jsonb then
      raise exception 'item_not_found' using errcode = 'P0002';
    end if;
  end if;

  insert into public.shop_items (
    id, slug, name, description, kind, category, effect_type, price_coins,
    currency, price_diamonds, max_stack, icon, sort_order, is_active,
    is_shop_visible, is_event_reward, event_reward_quantity, uses_per_item,
    is_usable_in_gameplay, is_consumable,
    rarity, image_url, image_path, archived_at
  ) values (
    coalesce(v_id, gen_random_uuid()),
    v_slug,
    btrim(coalesce(p_payload->>'name', '')),
    coalesce(p_payload->>'description', ''),
    v_kind,
    coalesce(nullif(btrim(coalesce(p_payload->>'category', '')), ''), 'support'),
    v_effect,
    greatest(0, coalesce((p_payload->>'priceCoins')::integer, 0)),
    v_currency,
    greatest(0, coalesce((p_payload->>'priceDiamonds')::integer, 0)),
    greatest(1, least(20, coalesce((p_payload->>'maxStack')::integer, 1))),
    coalesce(nullif(btrim(coalesce(p_payload->>'icon', '')), ''), 'bag'),
    greatest(0, coalesce((p_payload->>'sortOrder')::integer, 0)),
    coalesce((p_payload->>'isActive')::boolean, true),
    coalesce((p_payload->>'isShopVisible')::boolean, true),
    coalesce((p_payload->>'isEventReward')::boolean, false),
    greatest(1, least(99, coalesce((p_payload->>'eventRewardQuantity')::integer, 1))),
    greatest(1, least(99, coalesce((p_payload->>'usesPerItem')::integer, 1))),
    coalesce((p_payload->>'isUsableInGameplay')::boolean, true),
    coalesce((p_payload->>'isConsumable')::boolean, true),
    coalesce(nullif(btrim(coalesce(p_payload->>'rarity', '')), ''), 'common'),
    nullif(p_payload->>'imageUrl', ''),
    nullif(p_payload->>'imagePath', ''),
    case when coalesce((p_payload->>'isActive')::boolean, true) then null else now() end
  )
  on conflict (id) do update set
    slug = excluded.slug,
    name = excluded.name,
    description = excluded.description,
    kind = excluded.kind,
    category = excluded.category,
    effect_type = excluded.effect_type,
    price_coins = excluded.price_coins,
    currency = excluded.currency,
    price_diamonds = excluded.price_diamonds,
    max_stack = excluded.max_stack,
    icon = excluded.icon,
    sort_order = excluded.sort_order,
    is_active = excluded.is_active,
    is_shop_visible = excluded.is_shop_visible,
    is_event_reward = excluded.is_event_reward,
    event_reward_quantity = excluded.event_reward_quantity,
    uses_per_item = excluded.uses_per_item,
    is_usable_in_gameplay = excluded.is_usable_in_gameplay,
    is_consumable = excluded.is_consumable,
    rarity = excluded.rarity,
    image_url = excluded.image_url,
    image_path = excluded.image_path,
    archived_at = case
      when excluded.is_active then null
      else coalesce(public.shop_items.archived_at, now())
    end
  returning to_jsonb(shop_items.*) into v_after;

  perform public.admin_audit(
    'item_save', 'shop_item', v_after->>'id', p_reason, v_before, v_after
  );
  return v_after;
end;
$$;

create or replace function public.admin_set_event_reward(
  p_event_id uuid,
  p_item_id uuid,
  p_quantity integer,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_before jsonb;
  v_after jsonb;
begin
  perform public.admin_require_permission('gamification.manage');

  select to_jsonb(e) into v_before from public.game_events e where e.id = p_event_id;
  if v_before = '{}'::jsonb then
    raise exception 'event_not_found' using errcode = 'P0002';
  end if;

  if p_item_id is not null and not exists (
    select 1 from public.shop_items where id = p_item_id
  ) then
    raise exception 'item_not_found' using errcode = 'P0002';
  end if;

  update public.game_events set
    reward_item_id = p_item_id,
    reward_item_quantity = greatest(1, least(99, coalesce(p_quantity, 1)))
  where id = p_event_id
  returning to_jsonb(game_events.*) into v_after;

  perform public.admin_audit(
    'event_reward_save', 'event', p_event_id::text, p_reason, v_before, v_after
  );
  return v_after;
end;
$$;

create or replace function public.admin_distribute_item(
  p_username text,
  p_item_id uuid,
  p_delta integer,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_target uuid;
  v_quantity integer;
  v_item public.shop_items;
begin
  perform public.admin_require_permission('gamification.manage');

  if coalesce(p_delta, 0) = 0 then
    raise exception 'quantity_invalid' using errcode = '22023';
  end if;

  select id into v_target from public.profiles
  where lower(username) = lower(btrim(coalesce(p_username, '')));
  if v_target is null then
    raise exception 'player_not_found' using errcode = 'P0002';
  end if;

  select * into v_item from public.shop_items where id = p_item_id;
  if v_item.id is null then
    raise exception 'item_not_found' using errcode = 'P0002';
  end if;

  if p_delta > 0 then
    insert into public.user_inventory (user_id, item_id, quantity)
    values (v_target, p_item_id, p_delta)
    on conflict (user_id, item_id) do update set
      quantity = least(v_item.max_stack, public.user_inventory.quantity + p_delta),
      updated_at = now()
    returning quantity into v_quantity;
  else
    update public.user_inventory
    set quantity = greatest(0, quantity + p_delta), updated_at = now()
    where user_id = v_target and item_id = p_item_id
    returning quantity into v_quantity;

    v_quantity := coalesce(v_quantity, 0);
    if v_quantity <= 0 then
      delete from public.user_quick_items
      where user_id = v_target and item_id = p_item_id;
      delete from public.user_inventory
      where user_id = v_target and item_id = p_item_id and quantity <= 0;
    end if;
  end if;

  perform public.admin_audit(
    'item_distribute', 'inventory', v_target::text, p_reason,
    jsonb_build_object('itemId', p_item_id),
    jsonb_build_object('itemId', p_item_id, 'delta', p_delta, 'quantity', coalesce(v_quantity, 0))
  );

  return jsonb_build_object(
    'username', p_username,
    'itemId', p_item_id,
    'quantity', coalesce(v_quantity, 0)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function public.get_quick_items() from public, anon;
revoke all on function public.set_quick_item(integer, uuid) from public, anon;
revoke all on function public.clear_quick_item(integer) from public, anon;
revoke all on function public.use_hint_item(uuid, text, uuid, uuid) from public, anon;
revoke all on function public.admin_get_items() from public, anon;
revoke all on function public.admin_save_item(jsonb, text) from public, anon;
revoke all on function public.admin_set_event_reward(uuid, uuid, integer, text) from public, anon;
revoke all on function public.admin_distribute_item(text, uuid, integer, text) from public, anon;

grant execute on function public.get_quick_items() to authenticated;
grant execute on function public.set_quick_item(integer, uuid) to authenticated;
grant execute on function public.clear_quick_item(integer) to authenticated;
grant execute on function public.use_hint_item(uuid, text, uuid, uuid) to authenticated;
grant execute on function public.admin_get_items() to authenticated;
grant execute on function public.admin_save_item(jsonb, text) to authenticated;
grant execute on function public.admin_set_event_reward(uuid, uuid, integer, text) to authenticated;
grant execute on function public.admin_distribute_item(text, uuid, integer, text) to authenticated;
