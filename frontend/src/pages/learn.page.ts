import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import {
  DEFAULT_SUBJECT_CATEGORY,
  SUBJECT_CATEGORIES,
  normalizeSubjectCategory,
  type SubjectCategoryKey,
} from '../config/subjectCategories';
import { renderAppLayout } from '../layouts/appLayout';
import { curriculumService, type SubjectCard } from '../services/curriculum.service';
import { sessionStore } from '../stores/session.store';
import { el, formatNumber } from '../utils/dom';

const meta = { title: 'Belajar' };

/** Palet tile dari halaman Belajar di folder desain. */
const TILE_COLORS: [string, string][] = [
  ['#ffe6b8', '#ffcb85'],
  ['#dff8cc', '#b7ecb0'],
  ['#d8f3fb', '#b4e6f6'],
  ['#ffd9d9', '#ffb4b4'],
  ['#fff0b8', '#ffdc7a'],
  ['#e6dcff', '#c9b6fb'],
];

/**
 * Ikon desain per jenis mapel. Kunci di database memakai nama lain
 * (calculator/language/...), jadi dipetakan ke ilustrasi desain yang setara.
 */
const SUBJECT_ART: Record<string, string> = {
  book: 'bookgreen',
  code: 'code',
  database: 'code',
  phone: 'clip',
  calculator: 'calc',
  language: 'translate',
  shield: 'shield',
  globe: 'globe',
  flag: 'flag',
  leaf: 'bookgreen',
};

function subjectArt(iconKey: string): string {
  const key = SUBJECT_ART[iconKey] ?? iconKey;
  return art[key] ?? art.bookgreen ?? art.globe ?? '';
}

function subjectCard(subject: SubjectCard, index: number): HTMLElement {
  const colors = TILE_COLORS[index % TILE_COLORS.length]!;
  const root = el('a', { class: 'subj', attrs: { href: `/learn/${subject.slug}` } });

  const tile = el('span', { class: 'tile' });
  tile.style.setProperty('--t1', colors[0]);
  tile.style.setProperty('--t2', colors[1]);
  tile.innerHTML = subjectArt(subject.icon_key);

  const chevron = el('i', { class: 'chev2' });
  chevron.innerHTML = icon('chevron');

  root.append(tile, el('b', { text: subject.name }), chevron);
  return root;
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  /* ---------- Hero ---------- */
  const hello = el('span', { class: 'hello ic' });
  hello.innerHTML = `${icon('book')}Kurikulum`;

  const statsCard = el('div', { class: 'stats-card' });
  const name = el('h1', { class: 'name', text: 'Belajar' });
  const sub = el('p', { class: 'sub' });
  sub.innerHTML =
    'Pilih mata pelajaran, naik level, dan ikuti alur lesson<br>yang tersusun dari bank soal di database.';

  const hero = el('section', { class: 'hero learn-hero' }, [hello, name, sub, statsCard]);

  /* ---------- Tab kategori ---------- */
  const tabs = el('nav', { class: 'tabs', attrs: { 'aria-label': 'Kategori' } });
  const subjectsGrid = el('section', { class: 'subjects', attrs: { id: 'subjects' } });

  const content = el('section', { class: 'content learn' }, [hero, tabs, subjectsGrid]);

  renderAppLayout(ctx, { active: 'learn', title: 'Belajar', content });

  const showEmpty = (message: string): void => {
    subjectsGrid.replaceChildren(el('p', { class: 'empty', text: message }));
  };

  showEmpty('Memuat mata pelajaran…');
  statsCard.replaceChildren(
    el('div', {}, [el('b', { text: '—' }), el('span', { text: 'Mapel Aktif' })]),
    el('div', {}, [el('b', { text: '—' }), el('span', { text: 'Level' })]),
    el('div', {}, [el('b', { text: '—' }), el('span', { text: 'Soal' })]),
  );

  const load = () => {
    showEmpty('Memuat mata pelajaran…');

    void (async () => {
      try {
        const subjects = await curriculumService.loadCatalog(user.id);
        if (!subjectsGrid.isConnected) return;

        if (subjects.length === 0) {
          tabs.replaceChildren();
          showEmpty('Belum ada mata pelajaran di database. Jalankan migration kurikulum lalu muat ulang.');
          return;
        }

        const counts = new Map<SubjectCategoryKey, number>();
        for (const subject of subjects) {
          const key = normalizeSubjectCategory(subject.learn_category);
          counts.set(key, (counts.get(key) ?? 0) + 1);
        }

        let activeCategory: SubjectCategoryKey = DEFAULT_SUBJECT_CATEGORY;

        const categoryButtons: { key: SubjectCategoryKey; button: HTMLButtonElement }[] =
          SUBJECT_CATEGORIES.map((category) => {
            const button = el('button', {
              class: 'tab',
              attrs: {
                type: 'button',
                'aria-label': `${category.label}, ${counts.get(category.key) ?? 0} mata pelajaran`,
                title: category.description,
              },
            });
            button.append(category.label, el('i', { text: String(counts.get(category.key) ?? 0) }));
            button.addEventListener('click', () => {
              if (activeCategory === category.key) return;
              activeCategory = category.key;
              paint();
            });
            return { key: category.key, button };
          });

        const totalQuestions = subjects.reduce(
          (sum, subject) => sum + subject.question_count,
          0,
        );

        statsCard.replaceChildren(
          el('div', {}, [
            el('b', { text: String(subjects.length) }),
            el('span', { text: 'Mapel Aktif' }),
          ]),
          el('div', {}, [
            el('b', { text: formatNumber(totalQuestions) }),
            el('span', { text: 'Soal' }),
          ]),
          el('div', {}, [
            el(
              'b',
              {
                text: String(
                  SUBJECT_CATEGORIES.filter((category) => (counts.get(category.key) ?? 0) > 0)
                    .length,
                ),
              },
            ),
            el('span', { text: 'Kategori' }),
          ]),
        );

        const paint = (): void => {
          for (const { key, button } of categoryButtons) {
            const selected = key === activeCategory;
            button.classList.toggle('on', selected);
            button.setAttribute('aria-pressed', String(selected));
          }

          const visible = subjects.filter(
            (subject) => normalizeSubjectCategory(subject.learn_category) === activeCategory,
          );

          if (visible.length === 0) {
            showEmpty('Belum ada mata pelajaran di kategori ini.');
            return;
          }

          subjectsGrid.replaceChildren(
            ...visible.map((subject, index) => subjectCard(subject, index)),
          );
        };

        tabs.replaceChildren(...categoryButtons.map(({ button }) => button));
        paint();
      } catch (error) {
        if (!subjectsGrid.isConnected) return;
        console.error('[learn] failed to load subjects', error);
        tabs.replaceChildren();

        const message = error instanceof Error ? error.message : 'Mata pelajaran gagal dimuat.';
        subjectsGrid.replaceChildren(
          el('p', { class: 'empty', text: `${message} Tekan untuk coba lagi.` }),
        );
        subjectsGrid.firstElementChild?.addEventListener('click', load);
      }
    })();
  };

  load();
}

export { meta, render };
