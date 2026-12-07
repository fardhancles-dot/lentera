#!/usr/bin/env node
/**
 * Membangun migration bank soal PAI (1.000 soal) dari JSON sumber ke skema game
 * yang sudah ada: subject `agama` → course_levels (jenjang) → units (materi) →
 * lessons → learning_nodes (satu soal per level) → questions.
 *
 * Pemakaian:
 *   npm run seed:pai
 *   npm run seed:pai -- backend/supabase/seed/sources/pai-1000.json
 *
 * Tidak ada tabel baru: semua data memakai tabel kurikulum yang sudah dipakai
 * permainan, memakai UUID deterministik supaya migration aman dijalankan ulang.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE = resolve(
  ROOT,
  process.argv[2] ?? 'backend/supabase/seed/sources/pai-1000.json',
);
const OUTPUT = resolve(
  ROOT,
  'backend/supabase/migrations/20261130100000_pai_question_bank.sql',
);
const SUBJECT_SLUG = 'agama';
const DUPLICATE_SLUG = 'pendidikan-agama-islam';

const LEVELS = [
  {
    key: 'sd-mi',
    title: 'SD/MI',
    difficulty: 'beginner',
    description: 'Materi PAI jenjang SD/MI, kelas 1 sampai 6.',
  },
  {
    key: 'smp-mts',
    title: 'SMP/MTs',
    difficulty: 'elementary',
    description: 'Materi PAI jenjang SMP/MTs, kelas 7 sampai 9.',
  },
  {
    key: 'sma-ma-smk-mak',
    title: 'SMA/MA/SMK/MAK',
    difficulty: 'intermediate',
    description: 'Materi PAI jenjang SMA/MA/SMK/MAK, kelas 10 sampai 12.',
  },
];

const INSTRUCTIONS = {
  multiple_choice: 'Pilih satu jawaban yang paling tepat.',
  true_false: 'Tentukan apakah pernyataan berikut benar atau salah.',
  word_order: 'Susun kata-kata berikut menjadi kalimat yang benar.',
  matching: 'Cocokkan setiap istilah dengan pengertian yang tepat.',
  verse_hadith_completion: 'Lengkapi potongan ayat atau hadis berikut.',
  scenario: 'Tulis jawabanmu sesuai penerapan ajaran Islam pada situasi tersebut.',
};

function uuid(key) {
  const hash = createHash('md5').update(`lentera:${key}`).digest('hex');
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-4${hash.slice(13, 16)}-8${hash.slice(
    17,
    20,
  )}-${hash.slice(20, 32)}`;
}

function text(value) {
  return `'${String(value ?? '').replace(/'/g, "''")}'`;
}

function json(value) {
  return `${text(JSON.stringify(value))}::jsonb`;
}

function slugify(value) {
  return String(value)
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 70);
}

function chunk(items, size) {
  const groups = [];
  for (let index = 0; index < items.length; index += size) {
    groups.push(items.slice(index, index + size));
  }
  return groups;
}

function fail(message) {
  console.error(`[pai] error: ${message}`);
  process.exitCode = 1;
  throw new Error(message);
}

const bank = JSON.parse(readFileSync(SOURCE, 'utf8'));
const questions = bank.questions ?? [];

/* -------------------------------------------------------------------------- */
/* Validasi sumber: jumlah, nomor, jawaban, opsi, pasangan                     */
/* -------------------------------------------------------------------------- */
if (questions.length !== 1000) fail(`jumlah soal ${questions.length}, harus 1000`);

const numbers = new Set();
const typeCounts = {};
const levelCounts = {};
const imageQuestions = [];

for (const question of questions) {
  if (!Number.isInteger(question.number)) fail(`nomor tidak valid: ${question.number}`);
  if (numbers.has(question.number)) fail(`nomor duplikat: ${question.number}`);
  numbers.add(question.number);

  if (!question.question?.trim()) fail(`pertanyaan kosong pada nomor ${question.number}`);
  if (!question.explanation?.trim()) fail(`pembahasan kosong pada nomor ${question.number}`);
  if (!question.topic?.trim()) fail(`materi kosong pada nomor ${question.number}`);
  if (!INSTRUCTIONS[question.type]) fail(`tipe tidak dikenal: ${question.type}`);

  typeCounts[question.type] = (typeCounts[question.type] ?? 0) + 1;
  levelCounts[question.level] = (levelCounts[question.level] ?? 0) + 1;

  if (question.type === 'multiple_choice') {
    const letters = Object.keys(question.options ?? {});
    if (letters.length !== 5) fail(`nomor ${question.number}: pilihan bukan 5`);
    if (!question.answer?.option || !letters.includes(question.answer.option)) {
      fail(`nomor ${question.number}: kunci jawaban tidak ada di pilihan`);
    }
    if (!Object.values(question.options).every((label) => String(label).trim())) {
      fail(`nomor ${question.number}: ada pilihan kosong`);
    }
  } else if (question.type === 'true_false') {
    const keys = Object.keys(question.options ?? {});
    if (keys.length !== 2 || !keys.includes(question.answer?.option)) {
      fail(`nomor ${question.number}: benar/salah tidak valid`);
    }
  } else if (question.type === 'word_order') {
    const tokens = String(question.answer?.text ?? '').trim().split(/\s+/).filter(Boolean);
    if (tokens.length < 3) fail(`nomor ${question.number}: susun kata kurang token`);
  } else if (question.type === 'matching') {
    const left = Object.values(question.options?.kolom_1 ?? {});
    const right = question.options?.kolom_2 ?? {};
    const pairs = question.answer?.pairs ?? {};
    if (left.length < 2) fail(`nomor ${question.number}: pasangan kurang`);
    for (const [term, letter] of Object.entries(pairs)) {
      if (!left.includes(term)) fail(`nomor ${question.number}: istilah ${term} tidak ada`);
      if (!right[letter]) fail(`nomor ${question.number}: kolom 2 ${letter} tidak ada`);
    }
    if (Object.keys(pairs).length !== left.length) {
      fail(`nomor ${question.number}: jumlah pasangan tidak cocok`);
    }
  } else if (!String(question.answer?.text ?? '').trim()) {
    fail(`nomor ${question.number}: jawaban teks kosong`);
  }

  if (question.image_required) imageQuestions.push(question.number);
}

for (const [level, expected] of [
  ['SD/MI', 150],
  ['SMP/MTs', 300],
  ['SMA/MA/SMK/MAK', 550],
]) {
  if ((levelCounts[level] ?? 0) !== expected) {
    fail(`jenjang ${level}: ${levelCounts[level] ?? 0} soal, harus ${expected}`);
  }
}

/* -------------------------------------------------------------------------- */
/* Rencana kurikulum: jenjang → materi → soal                                  */
/* -------------------------------------------------------------------------- */
const levelByTitle = new Map(LEVELS.map((level) => [level.title, level]));
for (const question of questions) {
  if (!levelByTitle.has(question.level)) fail(`jenjang tidak dikenal: ${question.level}`);
}

const plan = LEVELS.map((level, levelIndex) => {
  const rows = questions
    .filter((question) => question.level === level.title)
    .sort((a, b) => a.number - b.number);
  const topics = [];
  const byTopic = new Map();
  for (const question of rows) {
    let topic = byTopic.get(question.topic);
    if (!topic) {
      topic = { title: question.topic, questions: [] };
      byTopic.set(question.topic, topic);
      topics.push(topic);
    }
    topic.questions.push(question);
  }
  return {
    ...level,
    sortOrder: levelIndex + 1,
    id: uuid(`pai:level:${level.key}`),
    topics: topics.map((topic, topicIndex) => {
      const slug = `pai-${level.key}-${slugify(topic.title)}`;
      const grade = topic.questions[0].grade;
      return {
        title: topic.title,
        grade,
        slug,
        id: uuid(`pai:unit:${level.key}:${topic.title}`),
        lessonId: uuid(`pai:lesson:${level.key}:${topic.title}`),
        sortOrder: topicIndex,
        questions: topic.questions,
      };
    }),
  };
});

/* -------------------------------------------------------------------------- */
/* Pemetaan tipe soal JSON → tipe soal game                                    */
/* -------------------------------------------------------------------------- */
function buildQuestion(question, level, topic) {
  const base = {
    id: uuid(`pai:question:${question.number}`),
    slug: `pai-${question.number}`,
    topic: question.topic,
    prompt: question.question,
    explanation: question.explanation,
    instruction: INSTRUCTIONS[question.type],
    difficulty: level.difficulty,
    scene: {},
    options: [],
    answers: [],
    pairs: [],
    media: [],
    type: 'multiple_choice',
  };

  const scene = { grade: question.grade, level: question.level };
  if (question.reference) scene.reference = question.reference;
  if (question.scripture_kind) scene.scriptureKind = question.scripture_kind;
  if (question.scripture_full) scene.scriptureFull = question.scripture_full;
  if (question.scripture_meaning) scene.scriptureMeaning = question.scripture_meaning;
  base.scene = scene;

  if (question.type === 'multiple_choice') {
    base.type = 'multiple_choice';
    base.options = Object.entries(question.options).map(([letter, label], index) => ({
      id: uuid(`pai:option:${question.number}:${index}`),
      label,
      correct: letter === question.answer.option,
      sortOrder: index,
    }));
  } else if (question.type === 'true_false') {
    base.type = 'multiple_choice';
    base.options = Object.entries(question.options).map(([letter, label], index) => ({
      id: uuid(`pai:option:${question.number}:${index}`),
      label,
      correct: letter === question.answer.option,
      sortOrder: index,
    }));
  } else if (question.type === 'word_order') {
    base.type = 'sentence_builder';
    const tokens = String(question.answer.text).trim().split(/\s+/).filter(Boolean);
    base.options = tokens.map((label, index) => ({
      id: uuid(`pai:option:${question.number}:${index}`),
      label,
      correct: false,
      sortOrder: index,
    }));
    base.answers = [question.answer.text];
  } else if (question.type === 'matching') {
    base.type = 'matching_pairs';
    base.pairs = Object.entries(question.answer.pairs).map(([term, letter], index) => ({
      leftId: uuid(`pai:pair:${question.number}:${index}:left`),
      rightId: uuid(`pai:pair:${question.number}:${index}:right`),
      left: term,
      right: question.options.kolom_2[letter],
      sortOrder: index,
    }));
  } else if (question.type === 'verse_hadith_completion') {
    base.type = 'typing';
    base.answers = [String(question.answer.text).trim()];
  } else if (question.type === 'scenario') {
    base.type = 'typing';
    base.answers = [String(question.answer.text).trim()];
  }

  if (question.image_required) {
    base.media.push({
      id: uuid(`pai:media:${question.number}:0`),
      kind: 'image',
      url: `/assets/pai/pai-${question.number}.jpg`,
      alt: question.image_alt || `Ilustrasi soal ${question.number}`,
      sortOrder: 0,
    });
  }

  return base;
}

/**
 * Setiap level punya lesson sendiri. Halaman bermain mencari node lewat slug
 * lesson, jadi bila sepuluh soal berbagi satu lesson semua level akan memutar
 * soal pertama. Lesson pertama tiap materi memakai baris yang sudah ada, soal
 * berikutnya mendapat lesson baru supaya slug-nya unik.
 */
function lessonFor(topic, question) {
  return topic.questions[0].number === question.number
    ? topic.lessonId
    : uuid(`pai:lesson:${topic.slug}:${question.number}`);
}

const built = plan.flatMap((level) =>
  level.topics.flatMap((topic) =>
    topic.questions.map((question) => ({
      source: question,
      level,
      topic,
      lessonId: lessonFor(topic, question),
      built: buildQuestion(question, level, topic),
    })),
  ),
);

if (built.length !== 1000) fail(`hasil pemetaan ${built.length} soal`);
if (built.filter((item) => item.built.media.length > 0).length !== imageQuestions.length) {
  fail('jumlah soal bergambar tidak cocok');
}

const slugSet = new Set();
for (const item of built) {
  if (slugSet.has(item.built.slug)) fail(`slug soal duplikat: ${item.built.slug}`);
  slugSet.add(item.built.slug);
}

/* -------------------------------------------------------------------------- */
/* SQL                                                                         */
/* -------------------------------------------------------------------------- */
const statements = [];

statements.push(`-- Mapel PAI memakai baris yang sudah ada; dibuat hanya bila belum ada.
insert into public.subjects (id, slug, name, short_name, description, category, learn_category, icon_key, accent_color, status, is_primary, sort_order)
select ${text(uuid('pai:subject'))}, ${text(SUBJECT_SLUG)}, 'Pendidikan Agama Islam', 'PAI',
       'Bank soal PAI 1.000 soal per jenjang dan materi.', 'agama', 'agama', 'book',
       '#3E9E63', 'active'::public.subject_status, true, 1
where not exists (select 1 from public.subjects where slug = ${text(SUBJECT_SLUG)});

insert into public.courses (id, subject_id, slug, title, description, category, icon_key, sort_order, is_published)
select ${text(uuid('pai:course'))}, s.id, 'agama-course', 'Pendidikan Agama Islam',
       'Bank soal PAI 1.000 soal per jenjang dan materi.', 'agama', 'book', 0, true
from public.subjects s
where s.slug = ${text(SUBJECT_SLUG)}
  and not exists (select 1 from public.courses c where c.subject_id = s.id);

update public.subjects
set name = 'Pendidikan Agama Islam',
    short_name = 'PAI',
    description = 'Bank soal PAI 1.000 soal: akidah, ibadah, akhlak, Al-Qur''an dan hadis, serta sejarah Islam dari jenjang SD/MI sampai SMA/MA/SMK/MAK.',
    category = 'agama',
    learn_category = 'agama',
    accent_color = '#3E9E63',
    icon_key = 'book',
    is_primary = true,
    status = 'active',
    updated_at = now()
where slug = ${text(SUBJECT_SLUG)};

update public.courses
set title = 'Pendidikan Agama Islam',
    description = 'Bank soal PAI 1.000 soal per jenjang dan materi.',
    category = 'agama',
    icon_key = 'book'
where subject_id = (select id from public.subjects where slug = ${text(SUBJECT_SLUG)});

-- Mapel PAI karangan lama dinonaktifkan agar tidak ada mapel ganda.
update public.subjects
set status = 'inactive', updated_at = now()
where slug = ${text(DUPLICATE_SLUG)};`);

for (const level of plan) {
  statements.push(`insert into public.course_levels (id, course_id, slug, title, description, difficulty, sort_order, is_published)
select ${text(level.id)}, c.id, ${text(level.key)}, ${text(level.title)}, ${text(
    level.description,
  )}, ${text(level.difficulty)}::public.difficulty_band, ${level.sortOrder}, true
from public.courses c
join public.subjects s on s.id = c.subject_id
where s.slug = ${text(SUBJECT_SLUG)}
order by c.sort_order, c.id
limit 1
on conflict (id) do update set
  course_id = excluded.course_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  difficulty = excluded.difficulty,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;`);
}

for (const level of plan) {
  const rows = level.topics.map(
    (topic) =>
      `  (${text(topic.id)}, ${text(level.id)}, ${text(topic.slug)}, ${text(
        topic.title,
      )}, ${text(
        `Materi ${topic.title} untuk kelas ${topic.grade} ${level.title}.`,
      )}, '{}'::text[], ${
        topic.sortOrder
      }, true)`,
  );
  statements.push(`insert into public.units (id, course_level_id, slug, title, description, objectives, sort_order, is_published)
values
${rows.join(',\n')}
on conflict (id) do update set
  course_level_id = excluded.course_level_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  objectives = excluded.objectives,
  sort_order = excluded.sort_order,
  is_published = excluded.is_published;`);
}

for (const level of plan) {
  const rows = level.topics.flatMap((topic) =>
    topic.questions.map((question, index) => {
      const lessonId = lessonFor(topic, question);
      // Lesson pertama memakai slug materi yang sudah ada; soal berikutnya
      // mendapat slug sendiri agar setiap level punya URL unik.
      const slug = index === 0 ? topic.slug : `pai-soal-${question.number}`;
      const title = `Soal ${question.number} · ${topic.title}`;
      return `  (${text(lessonId)}, ${text(topic.id)}, ${text(slug)}, ${text(
        title,
      )}, ${text(`${topic.title} kelas ${topic.grade} ${level.title}.`)}, 'lesson'::public.lesson_kind, 10, 10, 2, ${index}, true)`;
    }),
  );
  statements.push(`insert into public.lessons (id, unit_id, slug, title, description, kind, estimated_minutes, xp_reward, coin_reward, sort_order, is_published)
values
${rows.join(',\n')}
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
  is_published = excluded.is_published;`);
}

const nodeRows = built.map(({ built: item, topic, source, lessonId }) => {
  const title = `Soal ${source.number}`;
  const description = String(item.prompt).slice(0, 160);
  return `  (${text(uuid(`pai:node:${source.number}`))}, ${text(topic.id)}, ${text(
    `pai-soal-${source.number}`,
  )}, ${text(title)}, ${text(description)}, 'lesson'::public.node_kind, ${text(
    lessonId,
  )}, ${source.number}, ${text(item.id)}, ${source.number})`;
});

const nodeStatements = chunk(nodeRows, 100).map((group) => `insert into public.learning_nodes (id, unit_id, slug, title, description, node_type, lesson_id, sort_order, is_active, question_id, level_number)
select
  v.id::uuid, v.unit_id::uuid, v.slug, v.title, v.description,
  v.node_type::public.node_kind, v.lesson_id::uuid,
  v.sort_order, true, v.question_id::uuid, base.offset + v.ordinal
from (values
${group.join(',\n')}
) as v(id, unit_id, slug, title, description, node_type, lesson_id, sort_order, question_id, ordinal)
cross join (
  select coalesce(max(n.level_number), 0) as offset
  from public.learning_nodes n
  join public.units u on u.id = n.unit_id
  join public.course_levels lv on lv.id = u.course_level_id
  join public.courses c on c.id = lv.course_id
  join public.subjects s on s.id = c.subject_id
  where s.slug = ${text(SUBJECT_SLUG)}
) base
on conflict (id) do update set
  unit_id = excluded.unit_id,
  slug = excluded.slug,
  title = excluded.title,
  description = excluded.description,
  node_type = excluded.node_type,
  lesson_id = excluded.lesson_id,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active,
  question_id = excluded.question_id,
  level_number = excluded.level_number;`);

const chunkAfter = (rows, size, mapper) =>
  chunk(rows, size).map((group) => `values\n${group.map(mapper).join(',\n')}`);

const questionRows = built.map(({ built: item, level, topic, source, lessonId }) => {
  const sortOrder = topic.questions.findIndex((question) => question.number === source.number);
  return `  (${text(item.id)}, ${text(lessonId)}, ${text(item.slug)}, ${text(
    item.type,
  )}::public.question_type, ${text(item.topic)}, ${text(
    level.difficulty,
  )}::public.difficulty_band, ${text(item.instruction)}, ${text(item.prompt)}, ${text(
    item.explanation,
  )}, null, 10, ${json(item.scene)}, ${sortOrder}, true)`;
});

for (const group of chunkAfter(questionRows, 50, (row) => row)) {
  statements.push(`insert into public.questions (id, lesson_id, slug, type, topic, difficulty, instruction, prompt, explanation, hint, points, scene, sort_order, is_active)
${group}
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
  is_active = excluded.is_active;`);
}

const optionRows = built.flatMap(({ built: item }) =>
  item.options.map(
    (option) =>
      `  (${text(option.id)}, ${text(item.id)}, ${text(option.label)}, ${
        option.correct
      }, ${option.sortOrder})`,
  ),
);

for (const group of chunkAfter(optionRows, 120, (row) => row)) {
  statements.push(`insert into public.question_options (id, question_id, label, is_correct, sort_order)
${group}
on conflict (id) do update set
  question_id = excluded.question_id,
  label = excluded.label,
  is_correct = excluded.is_correct,
  sort_order = excluded.sort_order;`);
}

const answerRows = built.flatMap(({ built: item }) =>
  item.answers.map(
    (answer, index) => `  (${text(uuid(`pai:answer:${item.slug}:${index}`))}, ${text(item.id)}, ${text(answer)}, false)`,
  ),
);

if (answerRows.length > 0) {
  for (const group of chunkAfter(answerRows, 120, (row) => row)) {
    statements.push(`insert into public.question_answers (id, question_id, answer, is_case_sensitive)
${group}
on conflict (id) do update set
  question_id = excluded.question_id,
  answer = excluded.answer,
  is_case_sensitive = excluded.is_case_sensitive;`);
  }
}

const pairRows = built.flatMap(({ built: item }) =>
  item.pairs.map(
    (pair) =>
      `  (${text(uuid(`pai:pair:${item.slug}:${pair.sortOrder}`))}, ${text(item.id)}, ${text(
        pair.leftId,
      )}, ${text(pair.rightId)}, ${text(pair.left)}, ${text(pair.right)}, ${pair.sortOrder})`,
  ),
);

if (pairRows.length > 0) {
  for (const group of chunkAfter(pairRows, 100, (row) => row)) {
    statements.push(`insert into public.question_pairs (id, question_id, left_id, right_id, left_label, right_label, sort_order)
${group}
on conflict (id) do update set
  question_id = excluded.question_id,
  left_id = excluded.left_id,
  right_id = excluded.right_id,
  left_label = excluded.left_label,
  right_label = excluded.right_label,
  sort_order = excluded.sort_order;`);
  }
}

const mediaRows = built.flatMap(({ built: item }) =>
  item.media.map(
    (media) =>
      `  (${text(media.id)}, ${text(item.id)}, ${text(media.kind)}, ${text(
        media.url,
      )}, ${text(media.alt)}, ${media.sortOrder})`,
  ),
);

if (mediaRows.length > 0) {
  statements.push(`insert into public.question_media (id, question_id, media_kind, url, alt_text, sort_order)
values
${mediaRows.join(',\n')}
on conflict (id) do update set
  question_id = excluded.question_id,
  media_kind = excluded.media_kind,
  url = excluded.url,
  alt_text = excluded.alt_text,
  sort_order = excluded.sort_order;`);
}

// Node level dibuat terakhir karena kolom question_id menunjuk ke soal.
statements.push(...nodeStatements);

statements.push("notify pgrst, 'reload schema';");

const totals = {
  levels: plan.length,
  units: plan.reduce((sum, level) => sum + level.topics.length, 0),
  lessons: plan.reduce((sum, level) => sum + level.topics.length, 0),
  nodes: built.length,
  questions: built.length,
  options: optionRows.length,
  answers: answerRows.length,
  pairs: pairRows.length,
  media: mediaRows.length,
};

const header = [
  '-- Lentera · Bank soal PAI 1.000 soal (generated)',
  '-- Jangan mengedit file ini secara manual. Sumber: backend/supabase/seed/sources/pai-1000.json',
  '-- Jalankan ulang: npm run seed:pai',
  `-- Ringkasan: ${totals.levels} jenjang, ${totals.units} materi, ${totals.lessons} lesson, ${totals.nodes} level, ${totals.questions} soal, ${totals.answers} jawaban teks, ${totals.pairs} pasangan, ${totals.media} gambar.`,
  '',
  'begin;',
  '',
];

statements.forEach((statement, index) => {
  header.push(`-- statement ${index + 1}/${statements.length}`);
  header.push(statement);
  header.push('');
});

header.push('commit;');
header.push('');

writeFileSync(OUTPUT, header.join('\n'), 'utf8');

console.log(`Sumber   : ${SOURCE}`);
console.log(`Migration: ${OUTPUT}`);
console.log(
  `Statistik: ${totals.levels} jenjang, ${totals.units} materi, ${totals.lessons} lesson, ${totals.nodes} level, ${totals.questions} soal`,
);
console.log(`Tipe soal: ${JSON.stringify(typeCounts)}`);
console.log(
  `Opsi: ${totals.options}, jawaban teks: ${totals.answers}, pasangan: ${totals.pairs}, gambar: ${totals.media}`,
);
console.log(`Statement: ${statements.length}`);
