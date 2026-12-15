import type { SupabaseClient } from '@supabase/supabase-js';
import { plainRoute } from '../http/route.js';
import type { RouteSpec } from '../http/types.js';

const ID_CHUNK_SIZE = 100;

function chunks(ids: readonly string[]): string[][] {
  const groups: string[][] = [];
  for (let index = 0; index < ids.length; index += ID_CHUNK_SIZE) {
    groups.push(ids.slice(index, index + ID_CHUNK_SIZE));
  }
  return groups;
}

function uniqueIds(values: readonly string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

interface CatalogRow {
  id: string;
  slug: string;
  name: string;
  short_name: string | null;
  description: string | null;
  category: string;
  icon_key: string;
  icon_url: string | null;
  accent_color: string;
  status: string;
  is_primary: boolean;
  sort_order: number;
  learn_category: string;
  course_id: string | null;
  level_count: number;
  unit_count: number;
  lesson_count: number;
  question_count: number;
}

function isPermissionError(error: { message?: string; code?: string } | null): boolean {
  if (!error) return false;
  return error.code === '42501' || /permission denied/i.test(error.message ?? '');
}

/**
 * Fallback katalog saat view `subject_overview` masih memakai hak pemanggil
 * sementara tabel `questions` sudah di-revoke. Angka dihitung dari tabel
 * kurikulum terpublikasi + `lesson_question_stats` (tanpa membaca baris soal).
 */
async function catalogFromTables(db: SupabaseClient): Promise<CatalogRow[]> {
  const subjects = await db
    .from('subjects')
    .select('*')
    .neq('status', 'inactive')
    .order('sort_order', { ascending: true });
  if (subjects.error) throw subjects.error;
  const subjectRows = (subjects.data ?? []) as Array<Record<string, unknown>>;
  if (subjectRows.length === 0) return [];

  const courses = await db
    .from('courses')
    .select('id, subject_id')
    .in('subject_id', subjectRows.map((row) => String(row.id)))
    .eq('is_published', true);
  if (courses.error) throw courses.error;
  const courseRows = (courses.data ?? []) as Array<{ id: string; subject_id: string }>;

  const courseIds = uniqueIds(courseRows.map((row) => row.id));
  const levels = courseIds.length
    ? await db.from('course_levels').select('id, course_id').in('course_id', courseIds).eq('is_published', true)
    : { data: [], error: null };
  if (levels.error) throw levels.error;
  const levelRows = (levels.data ?? []) as Array<{ id: string; course_id: string }>;

  const levelIds = uniqueIds(levelRows.map((row) => row.id));
  const units = levelIds.length
    ? await db.from('units').select('id, course_level_id').in('course_level_id', levelIds).eq('is_published', true)
    : { data: [], error: null };
  if (units.error) throw units.error;
  const unitRows = (units.data ?? []) as Array<{ id: string; course_level_id: string }>;

  const unitIds = uniqueIds(unitRows.map((row) => row.id));
  const lessons = unitIds.length
    ? await db.from('lessons').select('id, unit_id').in('unit_id', unitIds).eq('is_published', true)
    : { data: [], error: null };
  if (lessons.error) throw lessons.error;
  const lessonRows = (lessons.data ?? []) as Array<{ id: string; unit_id: string }>;

  const lessonIds = uniqueIds(lessonRows.map((row) => row.id));
  const stats = lessonIds.length
    ? await db.from('lesson_question_stats').select('lesson_id, question_count').in('lesson_id', lessonIds)
    : { data: [], error: null };
  if (stats.error) throw stats.error;
  const statRows = (stats.data ?? []) as Array<{ lesson_id: string; question_count: number }>;

  const byCourse = (rows: Array<{ id: string; parent: string }>) => {
    const map = new Map<string, string[]>();
    for (const row of rows) {
      const list = map.get(row.parent) ?? [];
      list.push(row.id);
      map.set(row.parent, list);
    }
    return map;
  };

  const levelsByCourse = byCourse(levelRows.map((row) => ({ id: row.id, parent: row.course_id })));
  const unitsByLevel = byCourse(unitRows.map((row) => ({ id: row.id, parent: row.course_level_id })));
  const lessonsByUnit = byCourse(lessonRows.map((row) => ({ id: row.id, parent: row.unit_id })));
  const coursesBySubject = byCourse(courseRows.map((row) => ({ id: row.id, parent: row.subject_id })));
  const statsByLesson = new Map(statRows.map((row) => [row.lesson_id, row.question_count]));

  const result: CatalogRow[] = [];
  for (const subject of subjectRows) {
    const subjectCourses = coursesBySubject.get(String(subject.id)) ?? [];
    const slots: Array<string | null> = subjectCourses.length ? subjectCourses : [null];

    for (const courseId of slots) {
      const courseLevels = courseId ? (levelsByCourse.get(courseId) ?? []) : [];
      const courseUnits = courseLevels.flatMap((levelId) => unitsByLevel.get(levelId) ?? []);
      const courseLessons = courseUnits.flatMap((unitId) => lessonsByUnit.get(unitId) ?? []);

      result.push({
        id: String(subject.id),
        slug: String(subject.slug),
        name: String(subject.name),
        short_name: (subject.short_name as string | null) ?? null,
        description: (subject.description as string | null) ?? null,
        category: String(subject.category),
        icon_key: String(subject.icon_key),
        icon_url: (subject.icon_url as string | null) ?? null,
        accent_color: String(subject.accent_color),
        status: String(subject.status),
        is_primary: Boolean(subject.is_primary),
        sort_order: Number(subject.sort_order ?? 0),
        learn_category: String(subject.learn_category || 'umum'),
        course_id: courseId,
        level_count: courseLevels.length,
        unit_count: courseUnits.length,
        lesson_count: courseLessons.length,
        question_count: courseLessons.reduce(
          (sum, lessonId) => sum + (statsByLesson.get(lessonId) ?? 0),
          0,
        ),
      });
    }
  }

  return result;
}

let subjectOverviewUnavailable = false;

const SUBJECT_COLUMNS =
  'id,slug,name,short_name,description,category,learn_category,icon_key,icon_url,accent_color,status,is_primary,sort_order';
const COURSE_COLUMNS =
  'id,subject_id,slug,title,description,category,icon_key,sort_order,is_published';
const LEVEL_COLUMNS = 'id,course_id,slug,title,description,difficulty,sort_order,is_published';
const UNIT_COLUMNS = 'id,course_level_id,slug,title,description,objectives,sort_order,is_published';
const NODE_COLUMNS =
  'id,unit_id,slug,title,description,node_type,lesson_id,question_id,level_number,sort_order,is_active,reward_coins,reward_xp';
const LESSON_COLUMNS = 'id,slug,title,description,estimated_minutes,xp_reward,coin_reward';
const SECTION_COLUMNS = 'id,subject_id,title,description,start_level,end_level,is_active';

export const curriculumRoutes: RouteSpec[] = [
  plainRoute({
    method: 'GET',
    path: '/curriculum/catalog',
    summary: 'Katalog mata pelajaran beserta jumlah level, unit, lesson, dan soal',
    tag: 'Kurikulum',
    async handler(ctx) {
      if (!subjectOverviewUnavailable) {
        const { data, error } = await ctx.db
          .from('subject_overview')
          .select('*')
          .order('sort_order', { ascending: true });

        if (!error) return data;

        if (!isPermissionError(error)) throw error;
        subjectOverviewUnavailable = true;
      }

      return catalogFromTables(ctx.db);
    },
  }),

  plainRoute({
    method: 'GET',
    path: '/curriculum/subjects/:slug',
    summary: 'Detail satu mata pelajaran berdasarkan slug',
    tag: 'Kurikulum',
    params: [{ from: 'path', key: 'slug', type: 'string', min: 1, max: 120 }],
    async handler(ctx, input) {
      const { data, error } = await ctx.db
        .from('subjects')
        .select(SUBJECT_COLUMNS)
        .eq('slug', String(input.slug))
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/curriculum/courses/lookup',
    summary: 'Daftar course milik satu mata pelajaran',
    tag: 'Kurikulum',
    params: [{ from: 'body', key: 'subjectId', type: 'string', min: 1 }],
    async handler(ctx, input) {
      const { data, error } = await ctx.db
        .from('courses')
        .select(COURSE_COLUMNS)
        .eq('subject_id', String(input.subjectId))
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/curriculum/levels/lookup',
    summary: 'Daftar level untuk sekumpulan course',
    tag: 'Kurikulum',
    params: [{ from: 'body', key: 'courseIds', type: 'string[]' }],
    async handler(ctx, input) {
      const ids = uniqueIds(input.courseIds as string[]);
      if (ids.length === 0) return [];
      const { data, error } = await ctx.db
        .from('course_levels')
        .select(LEVEL_COLUMNS)
        .in('course_id', ids)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/curriculum/units/lookup',
    summary: 'Daftar unit untuk sekumpulan level',
    tag: 'Kurikulum',
    params: [{ from: 'body', key: 'levelIds', type: 'string[]' }],
    async handler(ctx, input) {
      const ids = uniqueIds(input.levelIds as string[]);
      if (ids.length === 0) return [];
      const { data, error } = await ctx.db
        .from('units')
        .select(UNIT_COLUMNS)
        .in('course_level_id', ids)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/curriculum/nodes/lookup',
    summary: 'Daftar node aktif untuk sekumpulan unit',
    tag: 'Kurikulum',
    params: [{ from: 'body', key: 'unitIds', type: 'string[]' }],
    async handler(ctx, input) {
      const ids = uniqueIds(input.unitIds as string[]);
      if (ids.length === 0) return [];
      const { data, error } = await ctx.db
        .from('learning_nodes')
        .select(NODE_COLUMNS)
        .in('unit_id', ids)
        .eq('is_active', true)
        .order('sort_order', { ascending: true });
      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/curriculum/lessons/lookup',
    summary: 'Daftar lesson berdasarkan id',
    tag: 'Kurikulum',
    params: [{ from: 'body', key: 'ids', type: 'string[]' }],
    async handler(ctx, input) {
      const ids = uniqueIds(input.ids as string[]);
      if (ids.length === 0) return [];
      const rows: unknown[] = [];
      for (const group of chunks(ids)) {
        const { data, error } = await ctx.db
          .from('lessons')
          .select(LESSON_COLUMNS)
          .in('id', group)
          .order('sort_order', { ascending: true });
        if (error) throw error;
        rows.push(...(data ?? []));
      }
      return rows;
    },
  }),

  plainRoute({
    method: 'POST',
    path: '/curriculum/lesson-stats/lookup',
    summary: 'Statistik jumlah soal dan tipe soal per lesson',
    tag: 'Kurikulum',
    params: [{ from: 'body', key: 'ids', type: 'string[]' }],
    async handler(ctx, input) {
      const ids = uniqueIds(input.ids as string[]);
      if (ids.length === 0) return [];
      const rows: unknown[] = [];
      for (const group of chunks(ids)) {
        const { data, error } = await ctx.db
          .from('lesson_question_stats')
          .select('lesson_id,question_count,topics,question_types')
          .in('lesson_id', group);
        if (error) throw error;
        rows.push(...(data ?? []));
      }
      return rows;
    },
  }),

  plainRoute({
    method: 'GET',
    path: '/curriculum/sections',
    summary: 'Pembatas peta belajar untuk satu mata pelajaran',
    tag: 'Kurikulum',
    params: [{ from: 'query', key: 'subjectId', type: 'string', min: 1 }],
    async handler(ctx, input) {
      const { data, error } = await ctx.db
        .from('learning_sections')
        .select(SECTION_COLUMNS)
        .eq('subject_id', String(input.subjectId))
        .eq('is_active', true)
        .order('start_level', { ascending: true });
      if (error) throw error;
      return data;
    },
  }),

  plainRoute({
    method: 'GET',
    path: '/curriculum/level-node-index',
    summary: 'Indeks node playable per mata pelajaran untuk progres katalog',
    tag: 'Kurikulum',
    async handler(ctx) {
      const courses = await ctx.db.from('courses').select('id, subject_id').eq('is_published', true);
      if (courses.error) throw courses.error;
      const courseRows = (courses.data ?? []) as Array<{ id: string; subject_id: string }>;
      if (courseRows.length === 0) return [];

      const courseToSubject = new Map(courseRows.map((row) => [row.id, row.subject_id]));

      const levels = await ctx.db
        .from('course_levels')
        .select('id, course_id')
        .in('course_id', [...courseToSubject.keys()])
        .eq('is_published', true);
      if (levels.error) throw levels.error;
      const levelRows = (levels.data ?? []) as Array<{ id: string; course_id: string }>;
      if (levelRows.length === 0) return [];

      const levelToCourse = new Map(levelRows.map((row) => [row.id, row.course_id]));

      const units = await ctx.db
        .from('units')
        .select('id, course_level_id')
        .in('course_level_id', [...levelToCourse.keys()])
        .eq('is_published', true);
      if (units.error) throw units.error;
      const unitRows = (units.data ?? []) as Array<{ id: string; course_level_id: string }>;
      if (unitRows.length === 0) return [];

      const unitToLevel = new Map(unitRows.map((row) => [row.id, row.course_level_id]));

      const nodes = await ctx.db
        .from('learning_nodes')
        .select('id, unit_id, question_id')
        .in('unit_id', [...unitToLevel.keys()])
        .eq('is_active', true)
        .not('question_id', 'is', null);
      if (nodes.error) throw nodes.error;

      const rows: Array<{ subjectId: string; nodeId: string }> = [];
      for (const node of (nodes.data ?? []) as Array<{ id: string; unit_id: string }>) {
        const levelId = unitToLevel.get(node.unit_id);
        const courseId = levelId ? levelToCourse.get(levelId) : undefined;
        const subjectId = courseId ? courseToSubject.get(courseId) : undefined;
        if (subjectId) rows.push({ subjectId, nodeId: node.id });
      }
      return rows;
    },
  }),

  plainRoute({
    method: 'GET',
    path: '/lessons/:lessonId/attempts',
    summary: 'Riwayat percobaan lesson milik pemain (RLS)',
    tag: 'Lesson',
    params: [
      { from: 'path', key: 'lessonId', type: 'string', min: 1 },
      { from: 'query', key: 'limit', type: 'integer', min: 1, max: 50, default: 5 },
    ],
    async handler(ctx, input) {
      const { data, error } = await ctx.db
        .from('lesson_attempts')
        .select('*')
        .eq('lesson_id', String(input.lessonId))
        .eq('status', 'completed')
        .order('completed_at', { ascending: false })
        .limit(Number(input.limit));
      if (error) throw error;
      return data;
    },
  }),
];
