-- Lentera · Heart Shield
-- One manually activated shield protects one wrong lesson answer. Activation
-- never consumes the item: the item is spent atomically only when a wrong
-- answer is actually protected. The existing Hearts trigger stays the single
-- source of Heart loss; it skips only an answer explicitly marked as shielded.

-- ---------------------------------------------------------------------------
-- Catalog + answer metadata
-- ---------------------------------------------------------------------------
alter table public.shop_items drop constraint if exists shop_items_kind_check;
alter table public.shop_items
  add constraint shop_items_kind_check
  check (kind in ('heart_potion', 'streak_freeze', 'hint_reveal', 'heart_shield'));

alter table public.answer_attempts
  add column if not exists shield_protected boolean not null default false,
  add column if not exists shield_retry_allowed boolean not null default false;

insert into public.shop_items (
  slug, name, description, kind, category, effect_type, price_coins, currency,
  price_diamonds, max_stack, icon, sort_order, is_active, is_shop_visible,
  is_event_reward, event_reward_quantity, uses_per_item,
  is_usable_in_gameplay, is_consumable, rarity
) values (
  'heart-shield',
  'Heart Shield',
  'Aktifkan saat bermain untuk melindungi satu jawaban salah. Hearts tidak berkurang dan kamu bisa menjawab ulang soal yang sama.',
  'heart_shield',
  'support',
  'shield_wrong_answer',
  300,
  'coins',
  0,
  20,
  'shield',
  11,
  true,
  true,
  true,
  2,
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
  price_coins = excluded.price_coins,
  currency = excluded.currency,
  price_diamonds = excluded.price_diamonds,
  max_stack = excluded.max_stack,
  icon = excluded.icon,
  is_active = true,
  is_shop_visible = true,
  is_event_reward = true,
  is_usable_in_gameplay = true,
  is_consumable = true,
  rarity = excluded.rarity;

-- ---------------------------------------------------------------------------
-- Activation state (one active shield per lesson attempt)
-- ---------------------------------------------------------------------------
create table if not exists public.heart_shield_activations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  attempt_id uuid not null references public.lesson_attempts (id) on delete cascade,
  item_id uuid not null references public.shop_items (id) on delete cascade,
  activated_for_question_id uuid references public.questions (id) on delete set null,
  status text not null default 'active'
    check (status in ('active', 'used', 'cancelled')),
  activated_at timestamptz not null default now(),
  used_at timestamptz,
  cancelled_at timestamptz
);

create unique index if not exists heart_shield_one_active_idx
  on public.heart_shield_activations (user_id, attempt_id)
  where status = 'active';

create index if not exists heart_shield_history_idx
  on public.heart_shield_activations (user_id, activated_at desc);

alter table public.heart_shield_activations enable row level security;

drop policy if exists "heart_shield_select_own" on public.heart_shield_activations;
create policy "heart_shield_select_own"
  on public.heart_shield_activations for select to authenticated
  using (user_id = auth.uid());

revoke all on public.heart_shield_activations from anon, authenticated;
grant select on public.heart_shield_activations to authenticated;

-- An unused shield ends with its attempt and never consumes the item.
create or replace function public.cancel_heart_shields_on_attempt_end()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if old.status = 'in_progress' and new.status <> 'in_progress' then
    update public.heart_shield_activations
    set status = 'cancelled', cancelled_at = now()
    where attempt_id = new.id and status = 'active';
  end if;
  return new;
end;
$$;

drop trigger if exists lesson_attempts_cancel_heart_shields on public.lesson_attempts;
create trigger lesson_attempts_cancel_heart_shields
  after update of status on public.lesson_attempts
  for each row execute function public.cancel_heart_shields_on_attempt_end();

revoke all on function public.cancel_heart_shields_on_attempt_end()
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- One Heart-loss helper shared by the insert trigger and protected retries.
-- ---------------------------------------------------------------------------
create or replace function public.apply_wrong_answer_heart_loss(
  p_user uuid,
  p_attempt_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_enabled boolean;
  v_rows integer := 0;
begin
  select l.hearts_enabled into v_enabled
  from public.lesson_attempts a
  join public.lessons l on l.id = a.lesson_id
  where a.id = p_attempt_id and a.user_id = p_user;

  if not coalesce(v_enabled, false) then
    return false;
  end if;

  perform public.ensure_player_progress(p_user);
  perform public.refresh_hearts(p_user);

  update public.user_hearts
  set current_hearts = greatest(0, current_hearts - 1),
      last_refill_at = case
        when current_hearts >= max_hearts then now()
        else last_refill_at
      end,
      updated_at = now()
  where user_id = p_user and current_hearts > 0;

  get diagnostics v_rows = row_count;
  return v_rows > 0;
end;
$$;

revoke all on function public.apply_wrong_answer_heart_loss(uuid, uuid)
  from public, anon, authenticated;

create or replace function public.spend_heart_for_wrong_answer()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if new.is_correct or new.shield_protected then
    return new;
  end if;

  perform public.apply_wrong_answer_heart_loss(new.user_id, new.attempt_id);
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Activation, status, cancellation, and atomic consumption
-- ---------------------------------------------------------------------------
create or replace function public.activate_heart_shield(
  p_item_id uuid,
  p_attempt_id uuid,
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
  v_attempt public.lesson_attempts;
  v_question public.questions;
  v_quantity integer;
  v_slot integer;
  v_existing public.heart_shield_activations;
  v_activation_id uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_attempt
  from public.lesson_attempts
  where id = p_attempt_id and user_id = v_user
  for update;

  if v_attempt.id is null then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;
  if v_attempt.status <> 'in_progress' then
    raise exception 'attempt_not_active' using errcode = '22023';
  end if;

  select * into v_question
  from public.questions
  where id = p_question_id and lesson_id = v_attempt.lesson_id and is_active;

  if v_question.id is null then
    raise exception 'question_not_in_lesson' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.lessons
    where id = v_attempt.lesson_id and hearts_enabled
  ) then
    raise exception 'heart_shield_unavailable' using errcode = '22023';
  end if;

  select * into v_item
  from public.shop_items
  where id = p_item_id and is_active and archived_at is null;

  if v_item.id is null then
    raise exception 'item_not_found' using errcode = 'P0002';
  end if;
  if v_item.kind <> 'heart_shield'
    or coalesce(v_item.effect_type, '') <> 'shield_wrong_answer'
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

  select quantity, slot into v_quantity, v_slot
  from public.user_inventory inv
  left join public.user_quick_items qi
    on qi.user_id = inv.user_id and qi.item_id = inv.item_id
  where inv.user_id = v_user and inv.item_id = p_item_id
  for update of inv;

  if coalesce(v_quantity, 0) <= 0 then
    raise exception 'inventory_item_not_owned' using errcode = '22023';
  end if;

  select * into v_existing
  from public.heart_shield_activations
  where user_id = v_user and attempt_id = p_attempt_id and status = 'active'
  for update;

  if v_existing.id is not null then
    return jsonb_build_object(
      'activationId', v_existing.id,
      'itemId', v_existing.item_id,
      'itemName', v_item.name,
      'quantity', v_quantity,
      'slot', v_slot,
      'alreadyActive', true
    );
  end if;

  insert into public.heart_shield_activations (
    user_id, attempt_id, item_id, activated_for_question_id
  ) values (
    v_user, p_attempt_id, p_item_id, p_question_id
  )
  returning id into v_activation_id;

  return jsonb_build_object(
    'activationId', v_activation_id,
    'itemId', p_item_id,
    'itemName', v_item.name,
    'quantity', v_quantity,
    'slot', v_slot,
    'alreadyActive', false
  );
end;
$$;

create or replace function public.get_heart_shield_status(p_attempt_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_row record;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select a.id, a.item_id, i.name, coalesce(inv.quantity, 0) as quantity,
         qi.slot
  into v_row
  from public.heart_shield_activations a
  join public.lesson_attempts at on at.id = a.attempt_id
  join public.shop_items i on i.id = a.item_id
  left join public.user_inventory inv
    on inv.user_id = a.user_id and inv.item_id = a.item_id
  left join public.user_quick_items qi
    on qi.user_id = a.user_id and qi.item_id = a.item_id
  where a.user_id = v_user
    and a.attempt_id = p_attempt_id
    and a.status = 'active'
    and at.status = 'in_progress'
  limit 1;

  if v_row.id is null then
    return jsonb_build_object('active', false);
  end if;

  return jsonb_build_object(
    'active', true,
    'activationId', v_row.id,
    'itemId', v_row.item_id,
    'itemName', v_row.name,
    'quantity', v_row.quantity,
    'slot', v_row.slot
  );
end;
$$;

create or replace function public.cancel_heart_shield(p_activation_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_rows integer := 0;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  update public.heart_shield_activations
  set status = 'cancelled', cancelled_at = now()
  where id = p_activation_id and user_id = v_user and status = 'active';

  get diagnostics v_rows = row_count;
  return jsonb_build_object('cancelled', v_rows > 0);
end;
$$;

-- Internal only. Called inside the answer transaction so the decrement, the
-- activation status, and the stored answer commit or roll back together.
create or replace function public.consume_heart_shield(
  p_user uuid,
  p_attempt_id uuid,
  p_question_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_activation public.heart_shield_activations;
  v_item public.shop_items;
  v_quantity integer;
begin
  select * into v_activation
  from public.heart_shield_activations
  where user_id = p_user and attempt_id = p_attempt_id and status = 'active'
  order by activated_at desc
  limit 1
  for update;

  if v_activation.id is null then
    return jsonb_build_object('used', false);
  end if;

  select * into v_item from public.shop_items where id = v_activation.item_id;

  select quantity into v_quantity
  from public.user_inventory
  where user_id = p_user and item_id = v_activation.item_id
  for update;

  if coalesce(v_quantity, 0) <= 0 then
    update public.heart_shield_activations
    set status = 'cancelled', cancelled_at = now()
    where id = v_activation.id;
    raise exception 'inventory_item_not_owned' using errcode = '22023';
  end if;

  update public.user_inventory
  set quantity = quantity - 1, updated_at = now()
  where user_id = p_user and item_id = v_activation.item_id
  returning quantity into v_quantity;

  update public.heart_shield_activations
  set status = 'used', used_at = now()
  where id = v_activation.id;

  delete from public.user_quick_items
  where user_id = p_user and item_id = v_activation.item_id and v_quantity <= 0;

  insert into public.item_usage_log (
    user_id, item_id, context_type, context_id, question_id, answer_text
  ) values (
    p_user, v_activation.item_id, 'lesson', p_attempt_id, p_question_id,
    'heart_shield'
  )
  on conflict (user_id, item_id, context_type, context_id, question_id)
  do nothing;

  return jsonb_build_object(
    'used', true,
    'activationId', v_activation.id,
    'itemId', v_activation.item_id,
    'itemName', coalesce(v_item.name, 'Heart Shield'),
    'quantity', v_quantity
  );
end;
$$;

revoke all on function public.consume_heart_shield(uuid, uuid, uuid)
  from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Lesson answer RPC: protect before the trigger, then allow one answer retry.
-- ---------------------------------------------------------------------------
create or replace function public.submit_attempt_answer(
  p_attempt_id uuid,
  p_question_id uuid,
  p_answer jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_attempt public.lesson_attempts;
  v_question public.questions;
  v_existing public.answer_attempts;
  v_fraction numeric;
  v_correct boolean;
  v_points integer := 0;
  v_old_points integer := 0;
  v_explanation text;
  v_correct_answer text;
  v_answered integer;
  v_shield jsonb := '{}'::jsonb;
  v_shield_used boolean := false;
  v_can_retry boolean := false;
  v_heart_lost boolean := false;
  v_is_retry boolean := false;
  v_shield_quantity integer := 0;
  v_shield_name text := '';
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  select * into v_attempt
  from public.lesson_attempts
  where id = p_attempt_id and user_id = v_user
  for update;

  if v_attempt.id is null then
    raise exception 'attempt_not_found' using errcode = 'P0002';
  end if;

  if v_attempt.status <> 'in_progress' then
    raise exception 'attempt_not_active' using errcode = '22023';
  end if;

  select * into v_question
  from public.questions
  where id = p_question_id and lesson_id = v_attempt.lesson_id and is_active;

  if v_question.id is null then
    raise exception 'question_not_in_lesson' using errcode = '22023';
  end if;

  select * into v_existing
  from public.answer_attempts
  where attempt_id = p_attempt_id and question_id = p_question_id;

  if v_existing.id is not null
    and (v_existing.is_correct or not coalesce(v_existing.shield_retry_allowed, false)) then
    v_correct := v_existing.is_correct;
    v_points := v_existing.points_awarded;
  else
    v_is_retry := v_existing.id is not null;
    v_fraction := public.grade_question_fraction(p_question_id, p_answer);
    v_correct := v_fraction >= 1;
    v_points := case
      when v_correct then v_question.points
      when v_question.type = 'combined'
        and coalesce(v_question.scene->'answer'->>'grading', 'all') = 'weighted'
        then round(v_question.points * v_fraction)::integer
      else 0
    end;

    if not v_correct then
      v_shield := public.consume_heart_shield(v_user, p_attempt_id, p_question_id);
      v_shield_used := coalesce((v_shield->>'used')::boolean, false);
      v_can_retry := v_shield_used;
      if v_shield_used then
        v_shield_quantity := coalesce((v_shield->>'quantity')::integer, 0);
        v_shield_name := coalesce(v_shield->>'itemName', '');
      end if;
    end if;

    if v_is_retry then
      v_old_points := v_existing.points_awarded;

      update public.answer_attempts
      set answer = coalesce(p_answer, '{}'::jsonb),
          is_correct = v_correct,
          points_awarded = v_points,
          shield_protected = v_shield_used,
          shield_retry_allowed = v_can_retry
      where id = v_existing.id;

      update public.lesson_attempts
      set correct_count = correct_count
            + case when v_correct and not v_existing.is_correct then 1 else 0 end,
          score = greatest(0, score - v_old_points + v_points)
      where id = p_attempt_id;

      if not v_correct and not v_shield_used then
        v_heart_lost := public.apply_wrong_answer_heart_loss(v_user, p_attempt_id);
      end if;
    else
      insert into public.answer_attempts (
        attempt_id, user_id, question_id, answer, is_correct, points_awarded,
        shield_protected, shield_retry_allowed
      ) values (
        p_attempt_id, v_user, p_question_id, coalesce(p_answer, '{}'::jsonb),
        v_correct, v_points, v_shield_used, v_can_retry
      );

      update public.lesson_attempts
      set correct_count = correct_count + case when v_correct then 1 else 0 end,
          score = score + v_points
      where id = p_attempt_id;

      v_heart_lost := not v_correct and not v_shield_used;
    end if;
  end if;

  select explanation into v_explanation
  from public.questions where id = p_question_id;

  v_correct_answer := public.correct_answer_text(p_question_id);

  select count(*)::integer into v_answered
  from public.answer_attempts
  where attempt_id = p_attempt_id;

  return jsonb_build_object(
    'questionId', p_question_id,
    'isCorrect', v_correct,
    'pointsAwarded', v_points,
    'explanation', coalesce(v_explanation, ''),
    'correctAnswer', coalesce(v_correct_answer, ''),
    'hint', v_question.hint,
    'answeredCount', v_answered,
    'totalCount', v_attempt.total_count,
    'alreadyAnswered', v_existing.id is not null,
    'retry', v_is_retry,
    'heartShieldUsed', v_shield_used,
    'heartLost', v_heart_lost,
    'canRetry', v_can_retry,
    'shieldQuantity', v_shield_quantity,
    'shieldItemName', v_shield_name
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Admin catalog accepts the new kind and effect
-- ---------------------------------------------------------------------------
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

  if v_kind not in ('heart_potion', 'streak_freeze', 'hint_reveal', 'heart_shield') then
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
  if v_kind = 'heart_shield' and coalesce(v_effect, '') <> 'shield_wrong_answer' then
    raise exception 'effect_type_invalid' using errcode = '22023';
  end if;
  if v_effect is not null
    and v_effect not in ('hint_reveal_answer', 'shield_wrong_answer') then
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

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------
revoke all on function public.activate_heart_shield(uuid, uuid, uuid)
  from public, anon;
revoke all on function public.get_heart_shield_status(uuid) from public, anon;
revoke all on function public.cancel_heart_shield(uuid) from public, anon;

grant execute on function public.activate_heart_shield(uuid, uuid, uuid) to authenticated;
grant execute on function public.get_heart_shield_status(uuid) to authenticated;
grant execute on function public.cancel_heart_shield(uuid) to authenticated;
