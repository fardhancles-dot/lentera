-- Statistik Latihan per mata pelajaran.
--
-- `get_my_mastery` sudah menghitung soal terlacak, jatuh tempo, dan akurasi
-- untuk setiap course milik pengguna. Halaman Latihan juga menampilkan
-- "Rata-rata Skor" dari sesi latihan yang benar-benar selesai. Field itu
-- ditambahkan di sini agar seluruh angka satu tab berasal dari satu respons
-- server yang sama, dan tetap difilter berdasarkan `v_user`.
create or replace function public.get_my_mastery()
returns jsonb
language plpgsql
security definer
stable
set search_path = public, auth, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_result jsonb;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;

  with course_questions as (
    select
      c.id as course_id,
      s.slug as subject_slug,
      s.name as subject_name,
      s.sort_order,
      cq.question_id
    from public.courses c
    join public.subjects s on s.id = c.subject_id
    cross join lateral public.course_question_ids(c.id) cq
    where c.is_published and s.status = 'active'
  ), aggregated as (
    select
      cq.course_id,
      count(*)::integer as total_questions,
      count(m.question_id)::integer as tracked,
      count(*) filter (where m.mastery_level >= 5)::integer as mastered,
      count(*) filter (where m.next_review_at <= now())::integer as due,
      coalesce(sum(m.correct_count), 0)::integer as correct_answers,
      coalesce(sum(m.attempts), 0)::integer as total_answers
    from course_questions cq
    left join public.user_question_mastery m
      on m.user_id = v_user and m.question_id = cq.question_id
    group by cq.course_id
  ), practice_stats as (
    select
      s.course_id,
      count(*)::integer as practice_sessions,
      round(avg(s.score::numeric * 100 / s.max_score))::integer as average_score
    from public.practice_sessions s
    where s.user_id = v_user
      and s.status = 'completed'
      and s.max_score > 0
    group by s.course_id
  ), joined as (
    select
      a.*,
      s.slug as subject_slug,
      s.name as subject_name,
      s.sort_order,
      coalesce(p.practice_sessions, 0) as practice_sessions,
      coalesce(p.average_score, 0) as average_score
    from aggregated a
    join public.courses c on c.id = a.course_id
    join public.subjects s on s.id = c.subject_id
    left join practice_stats p on p.course_id = a.course_id
  )
  select jsonb_build_object(
    'summary', jsonb_build_object(
      'totalQuestions', (select coalesce(sum(total_questions), 0)::integer from aggregated),
      'tracked', (select coalesce(sum(tracked), 0)::integer from aggregated),
      'mastered', (select coalesce(sum(mastered), 0)::integer from aggregated),
      'due', (select coalesce(sum(due), 0)::integer from aggregated),
      'accuracy', case
        when (select coalesce(sum(total_answers), 0) from aggregated) > 0
          then (
            select round(sum(correct_answers)::numeric * 100 / sum(total_answers))::integer
            from aggregated
          )
        else 0
      end
    ),
    'courses', coalesce(jsonb_agg(jsonb_build_object(
      'courseId', j.course_id,
      'subjectSlug', j.subject_slug,
      'subjectName', j.subject_name,
      'totalQuestions', j.total_questions,
      'tracked', j.tracked,
      'mastered', j.mastered,
      'due', j.due,
      'accuracy', case
        when j.total_answers > 0 then round(j.correct_answers::numeric * 100 / j.total_answers)::integer
        else 0
      end,
      'masteryPercent', case
        when j.total_questions > 0 then round(j.mastered::numeric * 100 / j.total_questions)::integer
        else 0
      end,
      'practiceSessions', j.practice_sessions,
      'averageScore', j.average_score
    ) order by j.sort_order), '[]'::jsonb)
  )
  into v_result
  from joined j;

  return v_result;
end;
$$;

revoke all on function public.get_my_mastery() from public, anon;
grant execute on function public.get_my_mastery() to authenticated;
