-- Lentera · Mata pelajaran Pendidikan Agama Islam (PAI) di halaman Belajar.
-- Additive only: menambah tab `agama` beserta konten PAI, tanpa memindahkan
-- mapel, soal, level, atau progres yang sudah ada.

alter table public.subjects
  drop constraint if exists subjects_learn_category_valid;

alter table public.subjects
  add constraint subjects_learn_category_valid
  check (learn_category in ('umum', 'agama', 'bahasa-daerah', 'bahasa-asing', 'kejuruan'));

comment on column public.subjects.learn_category is
  'Kategori navigasi halaman Belajar: umum, agama, bahasa-daerah, bahasa-asing, atau kejuruan. Label bahasa-asing adalah Kursus Bahasa dan agama adalah Pendidikan Agama.';

-- Keep the existing one-column write path; only the accepted values grow.
create or replace function public.admin_set_subject_category(
  p_subject_id uuid,
  p_category text,
  p_reason text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_category text := lower(btrim(coalesce(p_category, '')));
  v_before jsonb := '{}'::jsonb;
begin
  perform public.admin_require_permission('curriculum.edit');

  if v_category not in ('umum', 'agama', 'bahasa-daerah', 'bahasa-asing', 'kejuruan') then
    raise exception 'subject_category_invalid' using errcode = '22023';
  end if;

  select to_jsonb(s) into v_before from public.subjects s where s.id = p_subject_id;
  if v_before = '{}'::jsonb then
    raise exception 'subject_not_found' using errcode = 'P0002';
  end if;

  update public.subjects
  set learn_category = v_category, updated_at = now()
  where id = p_subject_id;

  perform public.admin_audit(
    'subject_category_set', 'subject', p_subject_id::text, p_reason, v_before,
    jsonb_build_object('learnCategory', v_category)
  );

  return jsonb_build_object('id', p_subject_id, 'learnCategory', v_category);
end;
$$;

-- Form save also accepts Kejuruan. Omitted categories still keep the current
-- value so editing a subject never resets its tab.
create or replace function public.admin_save_subject(p_payload jsonb, p_reason text default '')
returns jsonb
language plpgsql
security definer
set search_path = public, auth, pg_temp
as $$
declare
  v_id uuid := nullif(p_payload->>'id', '')::uuid;
  v_before jsonb := '{}'::jsonb;
  v_slug text := lower(btrim(coalesce(p_payload->>'slug', '')));
  v_name text := btrim(coalesce(p_payload->>'name', ''));
  v_status public.subject_status := coalesce(nullif(p_payload->>'status', ''), 'active')::public.subject_status;
  v_category text := nullif(btrim(coalesce(p_payload->>'learnCategory', '')), '');
begin
  perform public.admin_require_permission('curriculum.edit');
  if v_status = 'active' and not public.admin_has_permission('curriculum.publish') then
    raise exception 'admin_permission_denied' using errcode = '42501';
  end if;
  if v_slug !~ '^[a-z0-9][a-z0-9-]{1,60}$' then
    raise exception 'slug_invalid' using errcode = '22023';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'name_invalid' using errcode = '22023';
  end if;
  if v_category is not null and v_category not in ('umum', 'agama', 'bahasa-daerah', 'bahasa-asing', 'kejuruan') then
    raise exception 'subject_category_invalid' using errcode = '22023';
  end if;

  if v_id is not null then
    select to_jsonb(s) into v_before from public.subjects s where s.id = v_id;
    update public.subjects set
      slug = v_slug,
      name = v_name,
      short_name = nullif(btrim(coalesce(p_payload->>'shortName', '')), ''),
      description = coalesce(p_payload->>'description', ''),
      category = coalesce(nullif(btrim(p_payload->>'category'), ''), 'umum'),
      -- Omitted categories keep the current one instead of resetting to Umum.
      learn_category = coalesce(v_category, learn_category),
      icon_key = coalesce(nullif(btrim(p_payload->>'iconKey'), ''), 'book'),
      icon_url = coalesce(nullif(btrim(coalesce(p_payload->>'iconUrl', '')), ''), icon_url),
      accent_color = coalesce(nullif(btrim(p_payload->>'accentColor'), ''), '#58CC02'),
      status = v_status,
      is_primary = coalesce((p_payload->>'isPrimary')::boolean, false),
      sort_order = coalesce((p_payload->>'sortOrder')::integer, 0)
    where id = v_id;
    if not found then
      raise exception 'subject_not_found' using errcode = 'P0002';
    end if;
  else
    insert into public.subjects (
      slug, name, short_name, description, category, learn_category, icon_key,
      icon_url, accent_color, status, is_primary, sort_order
    ) values (
      v_slug, v_name,
      nullif(btrim(coalesce(p_payload->>'shortName', '')), ''),
      coalesce(p_payload->>'description', ''),
      coalesce(nullif(btrim(p_payload->>'category'), ''), 'umum'),
      coalesce(v_category, 'umum'),
      coalesce(nullif(btrim(p_payload->>'iconKey'), ''), 'book'),
      nullif(btrim(coalesce(p_payload->>'iconUrl', '')), ''),
      coalesce(nullif(btrim(p_payload->>'accentColor'), ''), '#58CC02'),
      v_status,
      coalesce((p_payload->>'isPrimary')::boolean, false),
      coalesce((p_payload->>'sortOrder')::integer, 0)
    ) returning id into v_id;
  end if;

  perform public.admin_audit(
    'curriculum_subject_save', 'subject', v_id::text, p_reason, v_before,
    (select to_jsonb(s) from public.subjects s where s.id = v_id)
  );
  return (select to_jsonb(s) from public.subjects s where s.id = v_id);
end;
$$;

revoke all on function public.admin_set_subject_category(uuid, text, text) from public, anon;
revoke all on function public.admin_save_subject(jsonb, text) from public, anon;

grant execute on function public.admin_set_subject_category(uuid, text, text) to authenticated;
grant execute on function public.admin_save_subject(jsonb, text) to authenticated;

-- Konten PAI (generated dari backend/supabase/seed/content/subjects/agama.ts).
-- subjects: pendidikan-agama-islam
insert into public.subjects (id, slug, name, short_name, description, category, icon_key, accent_color, status, is_primary, sort_order)
values ('49398a82-6b4e-4b8d-87fb-8c00c3814254', 'pendidikan-agama-islam', 'Pendidikan Agama Islam', 'PAI', 'Memahami rukun iman dan rukun Islam, ibadah sehari-hari, serta akhlak dan sejarah Islam.', 'agama', 'book', '#3E9E63', 'active'::public.subject_status, true, 8)
on conflict (id) do update set
  slug = excluded.slug,
  name = excluded.name,
  short_name = excluded.short_name,
  description = excluded.description,
  category = excluded.category,
  icon_key = excluded.icon_key,
  accent_color = excluded.accent_color,
  status = excluded.status,
  is_primary = excluded.is_primary,
  sort_order = excluded.sort_order;

-- courses: pendidikan-agama-islam
insert into public.courses (id, subject_id, slug, title, description, category, icon_key, sort_order, is_published)
values ('61f75c7f-7b9c-4ba3-8bb8-43652c3c1dd2', '49398a82-6b4e-4b8d-87fb-8c00c3814254', 'pendidikan-agama-islam', 'Pendidikan Agama Islam', 'Memahami rukun iman dan rukun Islam, ibadah sehari-hari, serta akhlak dan sejarah Islam.', 'agama', 'book', 8, true)
on conflict (id) do update set
  subject_id = excluded.subject_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  category = excluded.category,
  icon_key = excluded.icon_key,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- course_levels: pendidikan-agama-islam/beginner
insert into public.course_levels (id, course_id, slug, title, description, difficulty, sort_order, is_published)
values ('2ea83216-83ed-48ef-871a-ae5d4a26926a', '61f75c7f-7b9c-4ba3-8bb8-43652c3c1dd2', 'beginner', 'Level 1 · Iman dan Islam', 'Mengenal rukun iman, rukun Islam, dan kitab suci.', 'beginner'::public.difficulty_band, 0, true)
on conflict (id) do update set
  course_id = excluded.course_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  difficulty = excluded.difficulty,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- units: pendidikan-agama-islam/rukun-iman-islam
insert into public.units (id, course_level_id, slug, title, description, objectives, sort_order, is_published)
values ('34265591-c19c-41d0-868b-cf4718f1d3ec', '2ea83216-83ed-48ef-871a-ae5d4a26926a', 'rukun-iman-islam', 'Rukun Iman dan Rukun Islam', 'Rukun iman dan rukun Islam adalah fondasi keyakinan serta ibadah seorang muslim.', array['Menyebutkan enam rukun iman', 'Mengurutkan lima rukun Islam', 'Mengenali Al-Qur''an sebagai kitab suci umat Islam']::text[], 0, true)
on conflict (id) do update set
  course_level_id = excluded.course_level_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  objectives = excluded.objectives,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- lessons: pendidikan-agama-islam/rukun-iman-islam
insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values ('2d1806ba-7ff1-478e-8492-ee13a9db1ea1', '34265591-c19c-41d0-868b-cf4718f1d3ec', 'rukun-iman-islam', 'Rukun Iman dan Rukun Islam', 'Fondasi keyakinan dan ibadah dalam Islam.', 'lesson'::public.lesson_kind, 7, 10, 2, 0, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  estimated_minutes = excluded.estimated_minutes,
  xp_reward = excluded.xp_reward,
  coin_reward = excluded.coin_reward,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- learning_nodes: pendidikan-agama-islam/rukun-iman-islam
insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active)
values ('e1ce9946-91b3-4315-8ff8-d96335edc691', '34265591-c19c-41d0-868b-cf4718f1d3ec', 'lesson-rukun-iman-islam', 'Rukun Iman dan Rukun Islam', 'Fondasi keyakinan dan ibadah dalam Islam.', 'lesson'::public.node_kind, '2d1806ba-7ff1-478e-8492-ee13a9db1ea1', 0, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- questions: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-jumlah
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('08ef568c-6abb-4524-85ff-fbbefa965c8b', '2d1806ba-7ff1-478e-8492-ee13a9db1ea1', 'pai-rukun-iman-jumlah', 'multiple_choice'::public.question_type, 'Rukun Iman', 'beginner'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Jumlah rukun iman dalam Islam ada…', 'Rukun iman ada enam: iman kepada Allah, malaikat, kitab, rasul, hari akhir, serta qada dan qadar.', null, 10, '{}'::jsonb, 0, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-jumlah/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('7ef4317c-4eb5-4be1-8a97-c916047db91a', '08ef568c-6abb-4524-85ff-fbbefa965c8b', 'Enam', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-jumlah/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('17c355b2-9180-4646-8644-c977114dc5cb', '08ef568c-6abb-4524-85ff-fbbefa965c8b', 'Lima', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-jumlah/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('50b99c99-3390-4db9-8530-d78ab16beca5', '08ef568c-6abb-4524-85ff-fbbefa965c8b', 'Empat', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-jumlah/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('31b07b89-7ee7-45f1-831e-93c0b4286739', '08ef568c-6abb-4524-85ff-fbbefa965c8b', 'Tujuh', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-islam-pertama
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('d21993d4-8a4c-4704-8857-8a8e52034361', '2d1806ba-7ff1-478e-8492-ee13a9db1ea1', 'pai-rukun-islam-pertama', 'multiple_choice'::public.question_type, 'Rukun Islam', 'beginner'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Rukun Islam yang pertama adalah…', 'Rukun Islam dimulai dengan syahadat, yaitu mengucapkan dua kalimat syahadat.', null, 10, '{}'::jsonb, 1, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-islam-pertama/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('677b02b7-19af-4852-84a9-1940761bd57d', 'd21993d4-8a4c-4704-8857-8a8e52034361', 'Mengerjakan salat', false, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-islam-pertama/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('a7662bc7-536e-4417-86d9-6b6c3bb47912', 'd21993d4-8a4c-4704-8857-8a8e52034361', 'Mengucapkan dua kalimat syahadat', true, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-islam-pertama/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('3f646269-1627-4ec5-84a8-3160b950c27d', 'd21993d4-8a4c-4704-8857-8a8e52034361', 'Berpuasa Ramadan', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-islam-pertama/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('951745e6-33fb-44b0-8d2e-6898f8f8ec11', 'd21993d4-8a4c-4704-8857-8a8e52034361', 'Menunaikan zakat', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-makna
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('d742803b-7e79-4f52-8313-ab3c59b8b54a', '2d1806ba-7ff1-478e-8492-ee13a9db1ea1', 'pai-rukun-iman-makna', 'matching_pairs'::public.question_type, 'Rukun Iman', 'beginner'::public.difficulty_band, 'Cocokkan setiap item di kolom kiri dengan pasangannya di kolom kanan.', 'Cocokkan rukun iman dengan maknanya.', 'Setiap rukun iman menuntut keyakinan terhadap hal yang disebutkan, bukan sekadar hafal urutannya.', null, 20, '{}'::jsonb, 2, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_pairs: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-makna/pair-0
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('c7a5b4e2-3c63-434e-8ca8-a46fde591a2d', 'd742803b-7e79-4f52-8313-ab3c59b8b54a', 'ca34e67e-0f46-4e67-88a0-bbdcad8e4886', '2edc9a1c-dd83-4870-8bc1-0b147dc2738e', 'Iman kepada Allah', 'Meyakini Allah satu-satunya Tuhan', 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-makna/pair-1
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('8ab42de3-1edd-45f6-88ef-f468246b1811', 'd742803b-7e79-4f52-8313-ab3c59b8b54a', '0e6c29b6-9c61-4e34-8fc8-a4bf7f473de9', '4e5bfa71-8be8-4664-8466-38bca612655e', 'Iman kepada malaikat', 'Meyakini malaikat sebagai makhluk cahaya', 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-makna/pair-2
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('b8c1e551-58f2-4829-8ffc-8f05d5261988', 'd742803b-7e79-4f52-8313-ab3c59b8b54a', '0c6a934a-d3fa-413a-846f-9ba0c349ae8c', '24ec1dc4-25db-4d26-8620-a3083d6c431e', 'Iman kepada kitab', 'Meyakini kitab suci sebagai wahyu Allah', 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-iman-makna/pair-3
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('17005305-1f47-4cf3-8d6b-5776b705423c', 'd742803b-7e79-4f52-8313-ab3c59b8b54a', '6807e3d4-6966-4432-802b-a1f821521f95', '2e0108fd-5632-4ecc-8b6a-b901509e5264', 'Iman kepada rasul', 'Meyakini rasul sebagai utusan Allah', 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-islam-kelima
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('f7f17cdd-979a-46b5-8957-e4a3fa3d95ff', '2d1806ba-7ff1-478e-8492-ee13a9db1ea1', 'pai-rukun-islam-kelima', 'fill_blank'::public.question_type, 'Rukun Islam', 'beginner'::public.difficulty_band, 'Lengkapi bagian rumpang dengan jawaban yang tepat.', 'Rukun Islam yang kelima adalah menunaikan ___ bagi yang mampu.', 'Haji adalah rukun Islam kelima dan wajib bagi muslim yang mampu secara fisik, ilmu, dan biaya.', null, 10, '{}'::jsonb, 3, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_answers: pendidikan-agama-islam/rukun-iman-islam/pai-rukun-islam-kelima/0
insert into public.question_answers (id, question_id, answer, is_case_sensitive)
values ('bd5cff28-9147-41f1-8eb0-329c6cc74a7d', 'f7f17cdd-979a-46b5-8957-e4a3fa3d95ff', 'haji', false)
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;

-- questions: pendidikan-agama-islam/rukun-iman-islam/pai-kitab-alquran
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('ac798117-f747-477b-8411-3d2f28e11933', '2d1806ba-7ff1-478e-8492-ee13a9db1ea1', 'pai-kitab-alquran', 'multiple_choice'::public.question_type, 'Kitab Suci', 'beginner'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Kitab suci yang diturunkan kepada Nabi Muhammad adalah…', 'Al-Qur''an diturunkan kepada Nabi Muhammad dan menjadi kitab suci terakhir. Injil, Taurat, dan Zabur diturunkan sebelum Al-Qur''an.', null, 10, '{}'::jsonb, 4, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-kitab-alquran/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('cc3a183d-11ee-411b-8519-0ad034107d5b', 'ac798117-f747-477b-8411-3d2f28e11933', 'Al-Qur''an', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-kitab-alquran/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('069c47bf-e040-4c8a-84cf-2bac32efd3a4', 'ac798117-f747-477b-8411-3d2f28e11933', 'Injil', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-kitab-alquran/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('b90b56dd-9126-4814-8862-b433da119726', 'ac798117-f747-477b-8411-3d2f28e11933', 'Taurat', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/rukun-iman-islam/pai-kitab-alquran/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('a3be4f12-4e1e-4ea4-8c26-c2711b397150', 'ac798117-f747-477b-8411-3d2f28e11933', 'Zabur', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- lessons: pendidikan-agama-islam/pai-review
insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values ('db9d1cc5-7e4a-43ee-8faf-7e0dc4920cf0', '34265591-c19c-41d0-868b-cf4718f1d3ec', 'pai-review', 'Review PAI', 'Ulangi rukun iman, rukun Islam, dan nama malaikat.', 'review'::public.lesson_kind, 5, 10, 2, 1, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  estimated_minutes = excluded.estimated_minutes,
  xp_reward = excluded.xp_reward,
  coin_reward = excluded.coin_reward,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- learning_nodes: pendidikan-agama-islam/pai-review
insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active)
values ('21901ae2-9ff6-4ec2-8fc8-d63b8fc21614', '34265591-c19c-41d0-868b-cf4718f1d3ec', 'lesson-pai-review', 'Review PAI', 'Ulangi rukun iman, rukun Islam, dan nama malaikat.', 'review'::public.node_kind, 'db9d1cc5-7e4a-43ee-8faf-7e0dc4920cf0', 10, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- questions: pendidikan-agama-islam/pai-review/review-pai-rukun-islam
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('ae0a38a5-b396-4f15-8142-859b2969bdf6', 'db9d1cc5-7e4a-43ee-8faf-7e0dc4920cf0', 'review-pai-rukun-islam', 'multiple_choice'::public.question_type, 'Rukun Islam', 'beginner'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Jumlah rukun Islam ada…', 'Rukun Islam ada lima: syahadat, salat, zakat, puasa Ramadan, dan haji.', null, 10, '{}'::jsonb, 0, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/pai-review/review-pai-rukun-islam/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('5243acdf-033d-4085-841c-047984406327', 'ae0a38a5-b396-4f15-8142-859b2969bdf6', 'Lima', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-review/review-pai-rukun-islam/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('22f22464-2c2c-4522-8a9d-889ccf641282', 'ae0a38a5-b396-4f15-8142-859b2969bdf6', 'Enam', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-review/review-pai-rukun-islam/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('958c8c71-a9c7-4f0a-8bea-891d1925e92f', 'ae0a38a5-b396-4f15-8142-859b2969bdf6', 'Empat', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-review/review-pai-rukun-islam/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('f3b9479f-e2d7-4cd0-8a9b-cfa50c992df5', 'ae0a38a5-b396-4f15-8142-859b2969bdf6', 'Tiga', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/pai-review/review-pai-malaikat-jibril
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('75933dd8-9da3-4165-8f11-da531d1e33a2', 'db9d1cc5-7e4a-43ee-8faf-7e0dc4920cf0', 'review-pai-malaikat-jibril', 'multiple_choice'::public.question_type, 'Rukun Iman', 'beginner'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Malaikat yang menyampaikan wahyu kepada para nabi adalah…', 'Jibril menyampaikan wahyu. Mikail membagi rezeki, Israfil meniup sangkakala, dan Izrail mencabut nyawa.', null, 10, '{}'::jsonb, 1, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/pai-review/review-pai-malaikat-jibril/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('5667f969-df8c-4e14-888c-dcccaa014f5e', '75933dd8-9da3-4165-8f11-da531d1e33a2', 'Jibril', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-review/review-pai-malaikat-jibril/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('b9549077-8085-4c76-8603-7d876d86a703', '75933dd8-9da3-4165-8f11-da531d1e33a2', 'Mikail', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-review/review-pai-malaikat-jibril/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('b4f09996-963d-4a75-865c-82414cdc7b4b', '75933dd8-9da3-4165-8f11-da531d1e33a2', 'Israfil', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-review/review-pai-malaikat-jibril/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('f9f5c193-1063-42a6-8218-ae452a5e16cd', '75933dd8-9da3-4165-8f11-da531d1e33a2', 'Izrail', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/pai-review/review-pai-syahadat
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('7901958a-913a-4a1f-8f62-0ba810035d50', 'db9d1cc5-7e4a-43ee-8faf-7e0dc4920cf0', 'review-pai-syahadat', 'typing'::public.question_type, 'Rukun Islam', 'beginner'::public.difficulty_band, 'Tulis jawaban pada kolom yang tersedia.', 'Tulis nama rukun Islam yang pertama.', 'Rukun Islam pertama adalah syahadat, yaitu mengucapkan dua kalimat syahadat.', null, 15, '{}'::jsonb, 2, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_answers: pendidikan-agama-islam/pai-review/review-pai-syahadat/0
insert into public.question_answers (id, question_id, answer, is_case_sensitive)
values ('75295206-e6e7-455f-82ad-c6be1548a07c', '7901958a-913a-4a1f-8f62-0ba810035d50', 'syahadat', false)
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;

-- lessons: pendidikan-agama-islam/pai-challenge
insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values ('f31b80d2-d8d5-4328-8f22-ef79fdfab799', '34265591-c19c-41d0-868b-cf4718f1d3ec', 'pai-challenge', 'Tantangan PAI', 'Latihan lanjutan tentang qada dan qadar serta ibadah.', 'challenge'::public.lesson_kind, 6, 10, 2, 2, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  estimated_minutes = excluded.estimated_minutes,
  xp_reward = excluded.xp_reward,
  coin_reward = excluded.coin_reward,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- learning_nodes: pendidikan-agama-islam/pai-challenge
insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active)
values ('c7f0ee39-68f0-438d-8f34-44d73e0fba76', '34265591-c19c-41d0-868b-cf4718f1d3ec', 'lesson-pai-challenge', 'Tantangan PAI', 'Latihan lanjutan tentang qada dan qadar serta ibadah.', 'challenge'::public.node_kind, 'f31b80d2-d8d5-4328-8f22-ef79fdfab799', 20, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- questions: pendidikan-agama-islam/pai-challenge/challenge-pai-qada
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('6b086286-5500-4447-8ab3-a08d39251f06', 'f31b80d2-d8d5-4328-8f22-ef79fdfab799', 'challenge-pai-qada', 'multiple_choice'::public.question_type, 'Rukun Iman', 'beginner'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Meyakini bahwa segala sesuatu terjadi atas kehendak Allah termasuk iman kepada…', 'Iman kepada qada dan qadar berarti meyakini takdir Allah, baik yang telah terjadi maupun yang akan terjadi.', null, 10, '{}'::jsonb, 0, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/pai-challenge/challenge-pai-qada/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('9463b53a-a8b3-4f47-82a9-283ec6e54b21', '6b086286-5500-4447-8ab3-a08d39251f06', 'Qada dan qadar', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-challenge/challenge-pai-qada/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('d48652e0-ae3c-4ef7-8483-22220e61cbc1', '6b086286-5500-4447-8ab3-a08d39251f06', 'Hari akhir', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-challenge/challenge-pai-qada/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('872022ff-2675-4fa3-822a-fd99703c6483', '6b086286-5500-4447-8ab3-a08d39251f06', 'Malaikat', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-challenge/challenge-pai-qada/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('c6202e42-a95e-4029-855f-45a7dacb5a50', '6b086286-5500-4447-8ab3-a08d39251f06', 'Kitab', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/pai-challenge/challenge-pai-zakat-fitrah
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('c14731d9-1b23-4973-8040-276d7cce743c', 'f31b80d2-d8d5-4328-8f22-ef79fdfab799', 'challenge-pai-zakat-fitrah', 'multiple_choice'::public.question_type, 'Rukun Islam', 'beginner'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Zakat fitrah dibayarkan sebelum…', 'Zakat fitrah ditunaikan sebelum salat Idul Fitri agar menjadi penyempurna puasa Ramadan.', null, 10, '{}'::jsonb, 1, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/pai-challenge/challenge-pai-zakat-fitrah/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('43a1a62d-10f9-4c64-89df-555c2b3161dc', 'c14731d9-1b23-4973-8040-276d7cce743c', 'Salat Idul Fitri', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-challenge/challenge-pai-zakat-fitrah/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('0b160fa3-7f97-4963-8c84-58ec28c9bb53', 'c14731d9-1b23-4973-8040-276d7cce743c', 'Salat Magrib', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-challenge/challenge-pai-zakat-fitrah/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('cd0cc436-561f-446a-8f15-ad83fd0ec5da', 'c14731d9-1b23-4973-8040-276d7cce743c', 'Bulan Ramadan', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/pai-challenge/challenge-pai-zakat-fitrah/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('32675ca2-9427-48a3-8b08-5527e7bafb3b', 'c14731d9-1b23-4973-8040-276d7cce743c', 'Hari raya haji', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/pai-challenge/challenge-pai-puasa
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('a6796321-c231-4a24-8c25-33516b789b21', 'f31b80d2-d8d5-4328-8f22-ef79fdfab799', 'challenge-pai-puasa', 'fill_blank'::public.question_type, 'Rukun Islam', 'beginner'::public.difficulty_band, 'Lengkapi bagian rumpang dengan jawaban yang tepat.', 'Puasa Ramadan dilaksanakan dari terbit fajar sampai ___ matahari.', 'Puasa dimulai saat terbit fajar dan berakhir saat matahari terbenam.', null, 10, '{}'::jsonb, 2, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_answers: pendidikan-agama-islam/pai-challenge/challenge-pai-puasa/0
insert into public.question_answers (id, question_id, answer, is_case_sensitive)
values ('5ee62b72-895e-4007-8131-321254cb90df', 'a6796321-c231-4a24-8c25-33516b789b21', 'terbenam', false)
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;

-- course_levels: pendidikan-agama-islam/elementary
insert into public.course_levels (id, course_id, slug, title, description, difficulty, sort_order, is_published)
values ('fa12acb0-ec5e-4560-86e7-d7b9b5642847', '61f75c7f-7b9c-4ba3-8bb8-43652c3c1dd2', 'elementary', 'Level 2 · Thaharah dan Salat', 'Bersuci dan melaksanakan salat dengan tata cara yang benar.', 'elementary'::public.difficulty_band, 1, true)
on conflict (id) do update set
  course_id = excluded.course_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  difficulty = excluded.difficulty,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- units: pendidikan-agama-islam/thaharah-salat
insert into public.units (id, course_level_id, slug, title, description, objectives, sort_order, is_published)
values ('29c7efd9-77ca-4992-8c00-5cf3f670adb0', 'fa12acb0-ec5e-4560-86e7-d7b9b5642847', 'thaharah-salat', 'Bersuci dan Salat', 'Salat hanya sah jika tubuh, pakaian, dan tempat bersih dari hadas dan najis.', array['Menjelaskan makna thaharah', 'Menyebutkan rukun wudu dan rukun salat', 'Mengenali waktu salat wajib']::text[], 0, true)
on conflict (id) do update set
  course_level_id = excluded.course_level_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  objectives = excluded.objectives,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- lessons: pendidikan-agama-islam/thaharah-salat
insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values ('dd71006e-0906-4ed8-823c-684ea4b6fd95', '29c7efd9-77ca-4992-8c00-5cf3f670adb0', 'thaharah-salat', 'Thaharah dan Salat', 'Bersuci, wudu, dan waktu salat wajib.', 'lesson'::public.lesson_kind, 7, 10, 2, 0, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  estimated_minutes = excluded.estimated_minutes,
  xp_reward = excluded.xp_reward,
  coin_reward = excluded.coin_reward,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- learning_nodes: pendidikan-agama-islam/thaharah-salat
insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active)
values ('9e294936-9349-41ba-80a7-5a4656fa0f1e', '29c7efd9-77ca-4992-8c00-5cf3f670adb0', 'lesson-thaharah-salat', 'Thaharah dan Salat', 'Bersuci, wudu, dan waktu salat wajib.', 'lesson'::public.node_kind, 'dd71006e-0906-4ed8-823c-684ea4b6fd95', 0, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- questions: pendidikan-agama-islam/thaharah-salat/pai-thaharah
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('c163a1ee-9270-4aec-80f4-0e4aba159d41', 'dd71006e-0906-4ed8-823c-684ea4b6fd95', 'pai-thaharah', 'multiple_choice'::public.question_type, 'Thaharah', 'elementary'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Bersuci dari hadas dan najis dalam Islam disebut…', 'Thaharah adalah bersuci dari hadas dan najis. Wudu dan tayamum adalah cara untuk mencapai thaharah.', null, 10, '{}'::jsonb, 0, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-thaharah/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('641b7f50-d90f-4d66-81e2-40b1bb0fa695', 'c163a1ee-9270-4aec-80f4-0e4aba159d41', 'thaharah', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-thaharah/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('a9aaf154-2edf-4eb5-8abc-3851d52749d0', 'c163a1ee-9270-4aec-80f4-0e4aba159d41', 'tayamum', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-thaharah/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('d6e96e61-7577-40d3-8808-1d2489f854fe', 'c163a1ee-9270-4aec-80f4-0e4aba159d41', 'istinja', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-thaharah/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('383a83b9-9d61-4e53-8ac4-c6759ae7a880', 'c163a1ee-9270-4aec-80f4-0e4aba159d41', 'wudu', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/thaharah-salat/pai-wudu-niat
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('038394d3-30ba-4a57-8915-7938023a0692', 'dd71006e-0906-4ed8-823c-684ea4b6fd95', 'pai-wudu-niat', 'multiple_choice'::public.question_type, 'Wudu', 'elementary'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Rukun pertama wudu adalah…', 'Wudu diawali dengan niat, lalu membasuh wajah, membasuh kedua tangan, mengusap kepala, dan membasuh kedua kaki secara tertib.', null, 10, '{}'::jsonb, 1, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-wudu-niat/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('189d58c8-33fe-41b3-87f2-a506ef396ec4', '038394d3-30ba-4a57-8915-7938023a0692', 'Membasuh wajah', false, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-wudu-niat/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('6652c551-4718-4b3f-808f-15f2ff49cd3a', '038394d3-30ba-4a57-8915-7938023a0692', 'Mengusap kepala', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-wudu-niat/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('a82a5cfc-2313-4550-84d5-81ecf62dce42', '038394d3-30ba-4a57-8915-7938023a0692', 'Niat', true, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-wudu-niat/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('9bce3320-e50c-4918-8cf1-2df07c588cdd', '038394d3-30ba-4a57-8915-7938023a0692', 'Membasuh kedua kaki', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/thaharah-salat/pai-salat-waktu
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('0295ded7-a918-4a32-85d7-3d65cd7400f5', 'dd71006e-0906-4ed8-823c-684ea4b6fd95', 'pai-salat-waktu', 'fill_blank'::public.question_type, 'Salat', 'elementary'::public.difficulty_band, 'Lengkapi bagian rumpang dengan jawaban yang tepat.', 'Salat wajib dalam sehari dikerjakan ___ waktu.', 'Salat wajib lima waktu: Subuh, Zuhur, Asar, Magrib, dan Isya.', null, 10, '{}'::jsonb, 2, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_answers: pendidikan-agama-islam/thaharah-salat/pai-salat-waktu/0
insert into public.question_answers (id, question_id, answer, is_case_sensitive)
values ('a2060ffb-940b-48ee-85e4-efdfc8ca07db', '0295ded7-a918-4a32-85d7-3d65cd7400f5', 'lima', false)
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;

-- questions: pendidikan-agama-islam/thaharah-salat/pai-gerakan-salat
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('0caf1c4c-bea9-4bab-86da-ad673efdbfbd', 'dd71006e-0906-4ed8-823c-684ea4b6fd95', 'pai-gerakan-salat', 'matching_pairs'::public.question_type, 'Salat', 'elementary'::public.difficulty_band, 'Cocokkan setiap item di kolom kiri dengan pasangannya di kolom kanan.', 'Cocokkan gerakan salat dengan bacaan yang sesuai.', 'Setiap gerakan salat memiliki bacaan yang berbeda. Rukuk memakai azimi, sedangkan sujud memakai a''la.', null, 20, '{}'::jsonb, 3, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_pairs: pendidikan-agama-islam/thaharah-salat/pai-gerakan-salat/pair-0
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('4491de34-74c1-41f9-8840-6739c048b3ab', '0caf1c4c-bea9-4bab-86da-ad673efdbfbd', 'c2cf18b0-29c1-458c-8b03-30708db51f23', 'ba56822f-4c65-400a-8bd7-60ead34fcf13', 'Takbiratul ihram', 'Allahu akbar', 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/thaharah-salat/pai-gerakan-salat/pair-1
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('ee568c8a-f7a3-4649-8470-9d54462e9462', '0caf1c4c-bea9-4bab-86da-ad673efdbfbd', 'f5dc8010-0b82-471d-8dcc-27f1e2a64ca1', '64c5d5a2-c6e1-43c7-89c1-4cf7d11a4f01', 'Rukuk', 'Subhana rabbiyal azimi wa bihamdih', 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/thaharah-salat/pai-gerakan-salat/pair-2
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('bad15885-ecee-412a-8d76-02fdee167d7d', '0caf1c4c-bea9-4bab-86da-ad673efdbfbd', 'ea15f1b6-7dd5-4451-8adb-4ca9a27e4c16', 'e306e76a-1608-41f7-8f25-4202d7e21973', 'Sujud', 'Subhana rabbiyal a''la wa bihamdih', 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/thaharah-salat/pai-gerakan-salat/pair-3
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('bb5a2a5f-3c13-420c-8745-fa1506cba930', '0caf1c4c-bea9-4bab-86da-ad673efdbfbd', '4114342d-626a-4fff-88b2-c5e3debdd2c1', '18855bd8-353a-4d0b-8b96-e351d6460021', 'Duduk antara dua sujud', 'Rabbighfir li', 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/thaharah-salat/pai-magrib-waktu
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('0364b345-a3d1-409b-811b-d3c49b604f8b', 'dd71006e-0906-4ed8-823c-684ea4b6fd95', 'pai-magrib-waktu', 'multiple_choice'::public.question_type, 'Waktu Salat', 'elementary'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Salat Magrib dikerjakan setelah…', 'Magrib dikerjakan setelah matahari terbenam. Subuh dikerjakan saat terbit fajar.', null, 10, '{}'::jsonb, 4, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-magrib-waktu/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('91192c5e-0a61-4f20-81d7-38316107a4d7', '0364b345-a3d1-409b-811b-d3c49b604f8b', 'Matahari terbenam', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-magrib-waktu/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('f6c88352-73da-4cbb-83f1-aa2c52052dac', '0364b345-a3d1-409b-811b-d3c49b604f8b', 'Matahari terbit', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-magrib-waktu/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('8a9b5efc-b0fc-44e4-8946-374d5b003134', '0364b345-a3d1-409b-811b-d3c49b604f8b', 'Terbit fajar', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/thaharah-salat/pai-magrib-waktu/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('f4a19fbd-e908-4c15-88b4-bcdc6523d428', '0364b345-a3d1-409b-811b-d3c49b604f8b', 'Tengah malam', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- lessons: pendidikan-agama-islam/latihan-ibadah
insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values ('4ad37ca2-59b4-403b-80e5-bbe1082a811d', '29c7efd9-77ca-4992-8c00-5cf3f670adb0', 'latihan-ibadah', 'Latihan Ibadah', 'Latihan tayamum, sunah wudu, dan waktu salat.', 'practice'::public.lesson_kind, 6, 10, 2, 1, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  estimated_minutes = excluded.estimated_minutes,
  xp_reward = excluded.xp_reward,
  coin_reward = excluded.coin_reward,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- learning_nodes: pendidikan-agama-islam/latihan-ibadah
insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active)
values ('046e4275-4842-4d51-873e-14dacbdd9953', '29c7efd9-77ca-4992-8c00-5cf3f670adb0', 'lesson-latihan-ibadah', 'Latihan Ibadah', 'Latihan tayamum, sunah wudu, dan waktu salat.', 'practice'::public.node_kind, '4ad37ca2-59b4-403b-80e5-bbe1082a811d', 10, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- questions: pendidikan-agama-islam/latihan-ibadah/practice-pai-tayamum
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('4659ba24-af42-49cc-8fd5-af2306864899', '4ad37ca2-59b4-403b-80e5-bbe1082a811d', 'practice-pai-tayamum', 'multiple_choice'::public.question_type, 'Thaharah', 'elementary'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Tayamum dilakukan menggunakan…', 'Tayamum memakai debu yang suci sebagai pengganti air ketika air tidak tersedia atau tidak boleh dipakai.', null, 10, '{}'::jsonb, 0, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/latihan-ibadah/practice-pai-tayamum/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('85c0efd0-5931-483e-880a-2d8d4c275d4f', '4659ba24-af42-49cc-8fd5-af2306864899', 'Debu yang suci', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/latihan-ibadah/practice-pai-tayamum/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('62382b34-0639-44d3-8155-e40e1fa5d949', '4659ba24-af42-49cc-8fd5-af2306864899', 'Air hujan', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/latihan-ibadah/practice-pai-tayamum/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('fc3d3d00-8958-45b9-8df0-1b12445c0403', '4659ba24-af42-49cc-8fd5-af2306864899', 'Air laut', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/latihan-ibadah/practice-pai-tayamum/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('f6ec3afa-c7c9-418a-8493-63ef8fb88844', '4659ba24-af42-49cc-8fd5-af2306864899', 'Pasir basah', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/latihan-ibadah/practice-pai-wudu-sunnah
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('0b4c0cb8-b8d0-4cb7-8c2d-72ae17f1558e', '4ad37ca2-59b4-403b-80e5-bbe1082a811d', 'practice-pai-wudu-sunnah', 'multiple_choice'::public.question_type, 'Wudu', 'elementary'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Berikut yang termasuk sunah wudu adalah…', 'Membaca basmalah termasuk sunah wudu. Membasuh wajah, mengusap kepala, dan membasuh kedua kaki adalah rukun wudu.', null, 10, '{}'::jsonb, 1, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/latihan-ibadah/practice-pai-wudu-sunnah/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('df0bbe6d-31ed-44cb-8b0d-ef99430e6f83', '0b4c0cb8-b8d0-4cb7-8c2d-72ae17f1558e', 'Membaca basmalah', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/latihan-ibadah/practice-pai-wudu-sunnah/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('d0a48df2-85e5-4bbe-84de-f90b6df2bd63', '0b4c0cb8-b8d0-4cb7-8c2d-72ae17f1558e', 'Membasuh wajah', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/latihan-ibadah/practice-pai-wudu-sunnah/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('b6ff7fc0-db22-4902-8a76-c4c33ae1f4c3', '0b4c0cb8-b8d0-4cb7-8c2d-72ae17f1558e', 'Mengusap kepala', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/latihan-ibadah/practice-pai-wudu-sunnah/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('9ec3f4e5-a8f4-45a4-8890-69a3b2a4aa97', '0b4c0cb8-b8d0-4cb7-8c2d-72ae17f1558e', 'Membasuh kedua kaki', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/latihan-ibadah/practice-pai-subuh
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('22369b36-535d-4805-80fc-abef1125a5ea', '4ad37ca2-59b4-403b-80e5-bbe1082a811d', 'practice-pai-subuh', 'fill_blank'::public.question_type, 'Salat', 'elementary'::public.difficulty_band, 'Lengkapi bagian rumpang dengan jawaban yang tepat.', 'Salat wajib yang dikerjakan saat terbit fajar adalah salat ___.', 'Salat Subuh dikerjakan saat terbit fajar hingga sebelum matahari terbit.', null, 10, '{}'::jsonb, 2, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_answers: pendidikan-agama-islam/latihan-ibadah/practice-pai-subuh/0
insert into public.question_answers (id, question_id, answer, is_case_sensitive)
values ('d3063201-5440-41b1-8639-3b10cbe40374', '22369b36-535d-4805-80fc-abef1125a5ea', 'subuh', false)
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;

-- lessons: pendidikan-agama-islam/checkpoint-ibadah
insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values ('9bc55224-85db-4950-88b9-704898c5dd37', '29c7efd9-77ca-4992-8c00-5cf3f670adb0', 'checkpoint-ibadah', 'Checkpoint Ibadah', 'Pastikan pemahaman najis, rukun salat, dan waktu salat.', 'review'::public.lesson_kind, 8, 10, 2, 2, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  estimated_minutes = excluded.estimated_minutes,
  xp_reward = excluded.xp_reward,
  coin_reward = excluded.coin_reward,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- learning_nodes: pendidikan-agama-islam/checkpoint-ibadah
insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active)
values ('e92b7da4-a1f8-4e5b-8e36-027f4b8b1a41', '29c7efd9-77ca-4992-8c00-5cf3f670adb0', 'lesson-checkpoint-ibadah', 'Checkpoint Ibadah', 'Pastikan pemahaman najis, rukun salat, dan waktu salat.', 'checkpoint'::public.node_kind, '9bc55224-85db-4950-88b9-704898c5dd37', 20, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- questions: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-najis
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('b552da87-ad08-4847-89a3-3f2113c12838', '9bc55224-85db-4950-88b9-704898c5dd37', 'checkpoint-pai-najis', 'multiple_choice'::public.question_type, 'Thaharah', 'elementary'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Air yang terkena najis sehingga berubah warna, bau, atau rasanya hukumnya…', 'Air yang berubah warna, bau, atau rasa karena najis menjadi najis dan tidak sah dipakai untuk bersuci.', null, 10, '{}'::jsonb, 0, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-najis/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('157de599-ec07-4a01-8f99-57f315c40956', 'b552da87-ad08-4847-89a3-3f2113c12838', 'Najis dan tidak sah untuk bersuci', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-najis/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('543a171d-be1c-4f84-8850-c9aac89a018c', 'b552da87-ad08-4847-89a3-3f2113c12838', 'Suci dan boleh dipakai', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-najis/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('912ecf0d-a899-48d5-8aa2-51922bb78dd2', 'b552da87-ad08-4847-89a3-3f2113c12838', 'Makruh tetapi sah', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-najis/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('328543d7-b09f-4826-8baa-531d1eb46925', 'b552da87-ad08-4847-89a3-3f2113c12838', 'Halal untuk diminum', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-rukun-salat
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('66e48d6c-403b-44a3-834b-d47576395234', '9bc55224-85db-4950-88b9-704898c5dd37', 'checkpoint-pai-rukun-salat', 'multiple_choice'::public.question_type, 'Salat', 'elementary'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Berikut yang termasuk rukun salat adalah…', 'Takbiratul ihram termasuk rukun salat. Doa iftitah dan surah tambahan setelah Fatihah adalah sunah.', null, 10, '{}'::jsonb, 1, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-rukun-salat/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('23f8352e-c00c-4334-8104-537dd89e5955', '66e48d6c-403b-44a3-834b-d47576395234', 'Takbiratul ihram', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-rukun-salat/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('cf5b031e-07f7-4ae6-83a0-8322a01a24fc', '66e48d6c-403b-44a3-834b-d47576395234', 'Membaca doa iftitah', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-rukun-salat/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('e3b39fa3-0705-4195-8f43-8d358252961a', '66e48d6c-403b-44a3-834b-d47576395234', 'Membaca surah setelah Fatihah', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-rukun-salat/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('3dc086fb-25b2-4b1d-8083-68171072fbec', '66e48d6c-403b-44a3-834b-d47576395234', 'Mengusap wajah', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-isya
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('6dbb0584-b162-4ba8-8f82-f06f7127c0d4', '9bc55224-85db-4950-88b9-704898c5dd37', 'checkpoint-pai-isya', 'fill_blank'::public.question_type, 'Waktu Salat', 'elementary'::public.difficulty_band, 'Lengkapi bagian rumpang dengan jawaban yang tepat.', 'Salat wajib terakhir dalam sehari adalah salat ___.', 'Salat Isya adalah salat wajib terakhir dan dikerjakan setelah hilangnya cahaya merah di ufuk barat.', null, 10, '{}'::jsonb, 2, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_answers: pendidikan-agama-islam/checkpoint-ibadah/checkpoint-pai-isya/0
insert into public.question_answers (id, question_id, answer, is_case_sensitive)
values ('2745c926-42a9-44f3-82ff-011303b8054d', '6dbb0584-b162-4ba8-8f82-f06f7127c0d4', 'isya', false)
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;

-- course_levels: pendidikan-agama-islam/intermediate
insert into public.course_levels (id, course_id, slug, title, description, difficulty, sort_order, is_published)
values ('7bf45b40-a5fb-433a-87f6-50d0891c327f', '61f75c7f-7b9c-4ba3-8bb8-43652c3c1dd2', 'intermediate', 'Level 3 · Akhlak dan Sejarah Islam', 'Menerapkan akhlak terpuji dan memahami jejak sejarah Islam.', 'intermediate'::public.difficulty_band, 2, true)
on conflict (id) do update set
  course_id = excluded.course_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  difficulty = excluded.difficulty,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- units: pendidikan-agama-islam/akhlak-sejarah-islam
insert into public.units (id, course_level_id, slug, title, description, objectives, sort_order, is_published)
values ('a1c0485a-f70d-4be2-86bb-9cfdbc057c9c', '7bf45b40-a5fb-433a-87f6-50d0891c327f', 'akhlak-sejarah-islam', 'Akhlak dan Sejarah Islam', 'Akhlak yang baik lahir dari pemahaman agama dan keteladanan sejarah Islam.', array['Membedakan akhlak mahmudah dan mazmumah', 'Menceritakan peristiwa hijrah Nabi Muhammad', 'Mengenali khalifah pertama setelah Nabi Muhammad']::text[], 0, true)
on conflict (id) do update set
  course_level_id = excluded.course_level_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  objectives = excluded.objectives,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- lessons: pendidikan-agama-islam/akhlak-sejarah-islam
insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values ('c1fc14e9-c122-4e27-8dec-f40afc6d4829', 'a1c0485a-f70d-4be2-86bb-9cfdbc057c9c', 'akhlak-sejarah-islam', 'Akhlak dan Sejarah Islam', 'Akhlak terpuji dan peristiwa penting dalam sejarah Islam.', 'lesson'::public.lesson_kind, 7, 10, 2, 0, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  estimated_minutes = excluded.estimated_minutes,
  xp_reward = excluded.xp_reward,
  coin_reward = excluded.coin_reward,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- learning_nodes: pendidikan-agama-islam/akhlak-sejarah-islam
insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active)
values ('1d75d523-73fe-4392-8e2a-cd27bad89393', 'a1c0485a-f70d-4be2-86bb-9cfdbc057c9c', 'lesson-akhlak-sejarah-islam', 'Akhlak dan Sejarah Islam', 'Akhlak terpuji dan peristiwa penting dalam sejarah Islam.', 'lesson'::public.node_kind, 'c1fc14e9-c122-4e27-8dec-f40afc6d4829', 0, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- questions: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-mahmudah
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('c55e5be2-266f-41aa-895c-23080b4f9679', 'c1fc14e9-c122-4e27-8dec-f40afc6d4829', 'pai-akhlak-mahmudah', 'multiple_choice'::public.question_type, 'Akhlak', 'intermediate'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Sikap jujur dan amanah termasuk akhlak…', 'Akhlak mahmudah adalah akhlak terpuji seperti jujur, amanah, sabar, dan toleransi. Mazmumah adalah akhlak tercela.', null, 10, '{}'::jsonb, 0, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-mahmudah/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('c2730b16-3a01-4137-8268-316731464504', 'c55e5be2-266f-41aa-895c-23080b4f9679', 'Mahmudah', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-mahmudah/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('dd0abbc4-12c5-41f1-81ee-5cccd9d7ec98', 'c55e5be2-266f-41aa-895c-23080b4f9679', 'Mazmumah', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-mahmudah/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('ac82b942-7700-4656-893a-0b6759569381', 'c55e5be2-266f-41aa-895c-23080b4f9679', 'Tercela', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-mahmudah/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('767bdc9b-24d3-48f3-8801-1cea498dc6ed', 'c55e5be2-266f-41aa-895c-23080b4f9679', 'Munafik', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/akhlak-sejarah-islam/pai-hijrah
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('df4bbc62-472b-4dc8-8fe6-482c3be41610', 'c1fc14e9-c122-4e27-8dec-f40afc6d4829', 'pai-hijrah', 'multiple_choice'::public.question_type, 'Sejarah', 'intermediate'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Peristiwa hijrah memindahkan Nabi Muhammad dari Mekah ke…', 'Nabi Muhammad berhijrah dari Mekah ke Madinah pada tahun 622 M, yang kemudian menjadi awal kalender hijriah.', null, 10, '{}'::jsonb, 1, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-hijrah/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('8cc81ddf-a154-424e-8811-674c4baf94a6', 'df4bbc62-472b-4dc8-8fe6-482c3be41610', 'Madinah', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-hijrah/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('e80a88ce-b7b4-4530-8447-50a766865194', 'df4bbc62-472b-4dc8-8fe6-482c3be41610', 'Taif', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-hijrah/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('8db8c0a9-2459-4436-825c-56b597be1f31', 'df4bbc62-472b-4dc8-8fe6-482c3be41610', 'Yaman', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-hijrah/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('559dc4e3-f9b6-434a-85b6-ff73b7580a1a', 'df4bbc62-472b-4dc8-8fe6-482c3be41610', 'Syam', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/akhlak-sejarah-islam/pai-kelahiran
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('ae63f497-7c2f-4a4f-8cb8-fca7ed9b54ca', 'c1fc14e9-c122-4e27-8dec-f40afc6d4829', 'pai-kelahiran', 'fill_blank'::public.question_type, 'Sejarah', 'intermediate'::public.difficulty_band, 'Lengkapi bagian rumpang dengan jawaban yang tepat.', 'Nabi Muhammad dilahirkan di kota ___.', 'Nabi Muhammad lahir di Mekah pada tahun 570 M, yang dikenal sebagai Tahun Gajah.', null, 10, '{}'::jsonb, 2, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_answers: pendidikan-agama-islam/akhlak-sejarah-islam/pai-kelahiran/0
insert into public.question_answers (id, question_id, answer, is_case_sensitive)
values ('0a892a61-e1d0-45c5-8f88-ee6d301da433', 'ae63f497-7c2f-4a4f-8cb8-fca7ed9b54ca', 'Mekah', false)
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;

-- questions: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-contoh
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('2b9c9350-ab72-4631-8e70-934885950927', 'c1fc14e9-c122-4e27-8dec-f40afc6d4829', 'pai-akhlak-contoh', 'matching_pairs'::public.question_type, 'Akhlak', 'intermediate'::public.difficulty_band, 'Cocokkan setiap item di kolom kiri dengan pasangannya di kolom kanan.', 'Cocokkan akhlak dengan contohnya.', 'Akhlak tampak dalam perbuatan sehari-hari, bukan hanya dalam hafalan istilah.', null, 20, '{}'::jsonb, 3, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_pairs: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-contoh/pair-0
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('55e4215c-cad0-43f3-873f-607fc0c0940a', '2b9c9350-ab72-4631-8e70-934885950927', '18646309-b537-45e0-8e20-18fc4a7eecb0', 'a9c4c1c8-8ed4-456b-835d-224e4ba97fe7', 'Jujur', 'Berkata sesuai kenyataan', 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-contoh/pair-1
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('31c4b967-1ef0-43e2-86f3-e061e5cafdd1', '2b9c9350-ab72-4631-8e70-934885950927', '2e509137-bb78-402c-85eb-36c203fa6d61', 'e510f1cb-981b-489e-80e6-f58bd43ced3f', 'Amanah', 'Menjalankan tugas dengan tanggung jawab', 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-contoh/pair-2
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('d10070fb-3662-41b6-8013-c2da9dd87393', '2b9c9350-ab72-4631-8e70-934885950927', '7c6e8956-72d0-40f5-8959-778684ea1f4c', '3909cf22-771e-41f1-8f0e-7e1990518ce2', 'Sabar', 'Menahan diri saat menghadapi ujian', 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- question_pairs: pendidikan-agama-islam/akhlak-sejarah-islam/pai-akhlak-contoh/pair-3
insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
values ('a75e419b-60a1-48cb-8f7a-57617bc71465', '2b9c9350-ab72-4631-8e70-934885950927', '3d7f2c5e-8e8d-4cdf-8de3-c849e72c4628', '51c5cccd-f593-4f2b-8cc4-f3b9df4a0466', 'Toleransi', 'Menghargai perbedaan keyakinan', 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/akhlak-sejarah-islam/pai-khalifah-pertama
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('da2eef5e-20c9-4632-80b4-8ca980ae662b', 'c1fc14e9-c122-4e27-8dec-f40afc6d4829', 'pai-khalifah-pertama', 'multiple_choice'::public.question_type, 'Sejarah', 'intermediate'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Khalifah pertama setelah Nabi Muhammad wafat adalah…', 'Abu Bakar ash-Shiddiq menjadi khalifah pertama, disusul Umar bin Khattab, Utsman bin Affan, dan Ali bin Abi Thalib.', null, 10, '{}'::jsonb, 4, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-khalifah-pertama/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('b98991bf-6e58-4d5b-8aff-0d9bb221ef36', 'da2eef5e-20c9-4632-80b4-8ca980ae662b', 'Abu Bakar', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-khalifah-pertama/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('c9d0ef56-4f5b-4b5b-8cbf-e7271563aea4', 'da2eef5e-20c9-4632-80b4-8ca980ae662b', 'Umar bin Khattab', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-khalifah-pertama/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('41ccb362-73a7-4c11-8f89-560f1a638a83', 'da2eef5e-20c9-4632-80b4-8ca980ae662b', 'Utsman bin Affan', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/akhlak-sejarah-islam/pai-khalifah-pertama/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('a093a8e8-6c53-467e-89f3-2e697b9c58aa', 'da2eef5e-20c9-4632-80b4-8ca980ae662b', 'Ali bin Abi Thalib', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- lessons: pendidikan-agama-islam/legendary-ibadah
insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values ('d2e54c1b-34b1-4e2b-81dd-ce8fa4d51ad4', 'a1c0485a-f70d-4be2-86bb-9cfdbc057c9c', 'legendary-ibadah', 'Legendary Ibadah', 'Tantangan lanjutan tentang zakat, haji, dan kalender hijriah.', 'legendary'::public.lesson_kind, 9, 10, 2, 1, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  kind = excluded.kind,
  estimated_minutes = excluded.estimated_minutes,
  xp_reward = excluded.xp_reward,
  coin_reward = excluded.coin_reward,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;

-- learning_nodes: pendidikan-agama-islam/legendary-ibadah
insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active)
values ('6178102c-c1f3-48a8-896c-e19fd80eb690', 'a1c0485a-f70d-4be2-86bb-9cfdbc057c9c', 'lesson-legendary-ibadah', 'Legendary Ibadah', 'Tantangan lanjutan tentang zakat, haji, dan kalender hijriah.', 'legendary'::public.node_kind, 'd2e54c1b-34b1-4e2b-81dd-ce8fa4d51ad4', 10, true)
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- questions: pendidikan-agama-islam/legendary-ibadah/legendary-pai-zakat-fitrah
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('52aad7b4-61a2-43ff-8941-ccc875594843', 'd2e54c1b-34b1-4e2b-81dd-ce8fa4d51ad4', 'legendary-pai-zakat-fitrah', 'multiple_choice'::public.question_type, 'Zakat', 'intermediate'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Zakat fitrah diberikan dalam bentuk…', 'Zakat fitrah dibayarkan dengan makanan pokok seperti beras sebesar satu sha’. Zakat mal dapat berupa uang atau harta lain.', null, 10, '{}'::jsonb, 0, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/legendary-ibadah/legendary-pai-zakat-fitrah/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('0f2beff5-e32a-4aac-8b40-d7cd12448e51', '52aad7b4-61a2-43ff-8941-ccc875594843', 'Bahan makanan pokok', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/legendary-ibadah/legendary-pai-zakat-fitrah/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('f80f8a92-62d7-45bc-83bb-70bf45bb0bfe', '52aad7b4-61a2-43ff-8941-ccc875594843', 'Uang tunai wajib', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/legendary-ibadah/legendary-pai-zakat-fitrah/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('7c46259f-1392-4cd5-8eec-fc9ea9389e97', '52aad7b4-61a2-43ff-8941-ccc875594843', 'Emas', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/legendary-ibadah/legendary-pai-zakat-fitrah/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('1279ea70-981c-459d-89cc-0325dd454bbe', '52aad7b4-61a2-43ff-8941-ccc875594843', 'Hewan ternak', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/legendary-ibadah/legendary-pai-wukuf
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('dfa71324-9818-4f6b-8ecc-5ab248c32b17', 'd2e54c1b-34b1-4e2b-81dd-ce8fa4d51ad4', 'legendary-pai-wukuf', 'multiple_choice'::public.question_type, 'Haji', 'intermediate'::public.difficulty_band, 'Pilih satu jawaban yang paling tepat.', 'Rukun haji yang menjadi inti pelaksanaan haji adalah…', 'Wukuf di Arafah adalah inti haji. Tawaf, Sai, dan melempar jumrah termasuk rangkaian wajib dan sunah haji.', null, 10, '{}'::jsonb, 1, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_options: pendidikan-agama-islam/legendary-ibadah/legendary-pai-wukuf/0
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('6335d250-5efd-4043-8e4a-6deaffe40127', 'dfa71324-9818-4f6b-8ecc-5ab248c32b17', 'Wukuf di Arafah', true, 0)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/legendary-ibadah/legendary-pai-wukuf/1
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('19546130-74a7-4249-8b9c-af8300cc5965', 'dfa71324-9818-4f6b-8ecc-5ab248c32b17', 'Tawaf', false, 1)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/legendary-ibadah/legendary-pai-wukuf/2
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('a7e7d3b9-1c32-408f-80c1-826c83377820', 'dfa71324-9818-4f6b-8ecc-5ab248c32b17', 'Sai', false, 2)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- question_options: pendidikan-agama-islam/legendary-ibadah/legendary-pai-wukuf/3
insert into public.question_options (id, question_id, label, is_correct, sort_order)
values ('bc9bbf33-1c2d-4f24-8b02-87728a6475c8', 'dfa71324-9818-4f6b-8ecc-5ab248c32b17', 'Melempar jumrah', false, 3)
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;

-- questions: pendidikan-agama-islam/legendary-ibadah/legendary-pai-hijriah
insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
values ('03a5e0f8-663d-4f41-8a29-86dc62cabc9b', 'd2e54c1b-34b1-4e2b-81dd-ce8fa4d51ad4', 'legendary-pai-hijriah', 'fill_blank'::public.question_type, 'Sejarah', 'intermediate'::public.difficulty_band, 'Lengkapi bagian rumpang dengan jawaban yang tepat.', 'Peristiwa hijrah Nabi Muhammad menjadi awal kalender ___.', 'Hijrah dari Mekah ke Madinah pada 622 M menjadi patokan awal kalender hijriah.', null, 10, '{}'::jsonb, 2, true)
on conflict (id) do update set
  lesson_id = excluded.lesson_id,
  slug = excluded.slug,
  type = excluded.type,
  topic = excluded.topic,
  difficulty = excluded.difficulty,
  instruction = excluded.instruction,
  prompt = excluded.prompt,
  explanation = excluded.explanation,
  hint = excluded.hint,
  points = excluded.points,
  scene = excluded.scene,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;

-- question_answers: pendidikan-agama-islam/legendary-ibadah/legendary-pai-hijriah/0
insert into public.question_answers (id, question_id, answer, is_case_sensitive)
values ('2da08f5d-1179-45f6-8bf3-37adeac284f4', '03a5e0f8-663d-4f41-8a29-86dc62cabc9b', 'hijriah', false)
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;

-- PAI bisa sudah masuk lewat seed lama yang belum punya tab sendiri.
update public.subjects
set learn_category = 'agama', updated_at = now()
where slug = 'pendidikan-agama-islam';

-- Node PAI dibuat sesudah migration level otomatis, jadi tiap node level perlu
-- ditautkan ke soal pertamanya seperti mapel lain agar bisa dimainkan.
update public.learning_nodes n
set question_id = (
  select q.id
  from public.questions q
  where q.lesson_id = n.lesson_id
    and q.is_active
  order by q.sort_order, q.id
  limit 1
)
where n.question_id is null
  and n.lesson_id is not null
  and n.unit_id in (
    select u.id
    from public.units u
    join public.course_levels lv on lv.id = u.course_level_id
    join public.courses c on c.id = lv.course_id
    join public.subjects s on s.id = c.subject_id
    where s.slug = 'pendidikan-agama-islam'
  );

with ordered as (
  select
    n.id,
    row_number() over (
      partition by c.subject_id
      order by lv.sort_order, u.sort_order, n.sort_order, n.id
    ) as rn
  from public.learning_nodes n
  join public.units u on u.id = n.unit_id
  join public.course_levels lv on lv.id = u.course_level_id
  join public.courses c on c.id = lv.course_id
  join public.subjects s on s.id = c.subject_id
  where s.slug = 'pendidikan-agama-islam'
    and n.lesson_id is not null
    and n.level_number is null
)
update public.learning_nodes n
set level_number = ordered.rn
from ordered
where n.id = ordered.id;

notify pgrst, 'reload schema';
