import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { Mascot } from '../components/designMascot';
import { renderAppLayout } from '../layouts/appLayout';
import { curriculumService, type SubjectCard } from '../services/curriculum.service';
import { masteryService } from '../services/mastery.service';
import { PRACTICE_MODES, type PracticeModeInfo } from '../services/practice.service';
import type { CourseMastery, MasteryBoard } from '../types/mastery';
import { sessionStore } from '../stores/session.store';
import { el, formatNumber } from '../utils/dom';

const meta = { title: 'Latihan' };

/** Ikon & warna kartu mode, mengikuti halaman Latihan di folder desain. */
const MODE_ART = ['bookblue', 'barsg', 'dart', 'clip'];
const MODE_HALO = ['#d9ecff', '#d6f5c2', '#ffe0e0', '#e6dcff'];

function modeCard(
  info: PracticeModeInfo,
  index: number,
  courseId: string | null,
  dueCount: number | null,
  onStart: () => void,
): HTMLElement {
  const waitingForDue = Boolean(info.needsDue) && dueCount === 0;

  const artBox = el('span', { class: 'm-ic' });
  artBox.innerHTML = art[MODE_ART[index % MODE_ART.length]!] ?? art.target ?? '';

  const text = el('span', { class: 'm-tx' }, [
    el('b', { text: info.title }),
    el('small', { text: info.description }),
  ]);

  const chev = el('i', { class: 'chev3' });
  chev.innerHTML = icon('chevron');

  const button = el(
    'button',
    {
      class: 'mode',
      attrs: {
        type: 'button',
        'aria-label': `${info.title}. ${info.meta}. ${waitingForDue ? 'Belum ada soal jatuh tempo.' : 'Mulai latihan.'}`,
      },
    },
    [artBox, text, chev],
  );
  button.style.setProperty('--halo', MODE_HALO[index % MODE_HALO.length]!);
  button.disabled = !courseId || waitingForDue;
  if (waitingForDue) {
    text.append(el('small', { class: 'rs', text: 'Belum ada soal jatuh tempo' }));
  }
  button.addEventListener('click', onStart);
  return button;
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  /* ---------- Hero + statistik ringkas ---------- */
  const hello = el('span', { class: 'hello ic' });
  hello.innerHTML = `${icon('bullseye')}Latihan`;

  const statsRow = el('div', { class: 'lstats' });

  const heroName = el('h1', { class: 'name', text: 'Ayo Latihan!' });
  const heroSub = el('p', { class: 'sub' });
  heroSub.innerHTML =
    'Uji kemampuanmu dengan berbagai latihan<br>untuk menjadi lebih hebat!';

  const mascotWrap = el('span', { html: Mascot(true) });

  const hero = el('section', { class: 'hero pr-hero' }, [
    hello,
    heroName,
    heroSub,
    statsRow,
    mascotWrap.firstElementChild ?? el('span'),
  ]);

  /* ---------- Mode & statistik ---------- */
  const subjectTabs = el('nav', {
    class: 'tabs',
    attrs: { 'aria-label': 'Mata pelajaran untuk latihan' },
  });
  const modeGrid = el('div', { class: 'mode-grid' });

  const titleIcon = el('span', { class: 'pr-title' });
  titleIcon.innerHTML = `${icon('crosshair')}<span>Pilih Mode Latihan</span>`;

  const headerHint = el('small', {
    text: 'Latihan memakai bank soal yang sama dengan lesson.',
  });

  const modePanel = el('section', { class: 'pr-panel' }, [
    el('header', {}, [titleIcon, headerHint]),
    subjectTabs,
    modeGrid,
  ]);

  const ring = el('div', { class: 'ring' });
  const ringValue = el('b', { text: '0%' });
  ring.append(ringValue);
  ring.style.setProperty('--p', '0');

  const statTitle = el('span', { class: 'pr-title' });
  statTitle.innerHTML = `${art.trophy ?? ''}<span>Statistik Latihan</span>`;

  const statRows = el('ul');
  const statScore = el('p', { class: 'rs', text: 'Akurasi latihan' });

  const statPanel = el('section', { class: 'pr-panel pr-stat' }, [
    el('header', {}, [statTitle]),
    ring,
    statScore,
    statRows,
  ]);

  const bannerText = el('p', { text: 'Terus berlatih, raih prestasi terbaikmu!' });
  const bannerButton = el('button', { class: 'btn', attrs: { type: 'button' } });
  bannerButton.innerHTML = 'Mulai Latihan';
  bannerButton.append(el('span', { html: icon('arrow') }));
  bannerButton.disabled = true;

  const bannerArt = el('span');
  bannerArt.innerHTML = art.info ?? '';

  const banner = el('section', { class: 'pr-banner' }, [bannerArt, bannerText, bannerButton]);

  const content = el('section', { class: 'content train' }, [
    hero,
    el('div', { class: 'pr-main' }, [modePanel, statPanel]),
    banner,
  ]);

  renderAppLayout(ctx, { active: 'practice', title: 'Latihan', content });

  /* ---------- Data ---------- */
  const setStatsRow = (values: [string, string][]) => {
    statsRow.replaceChildren(
      ...values.map(([value, label]) =>
        el('div', {}, [
          el('i', { class: 'si', html: art.bullseye ?? '' }),
          el('span', {}, [el('b', { text: value }), el('em', { text: label })]),
        ]),
      ),
    );
  };

  setStatsRow([
    ['—', 'Soal Terlacak'],
    ['—', 'Rata-rata Skor'],
    ['—', 'Jatuh Tempo'],
  ]);

  modeGrid.replaceChildren(el('p', { class: 'empty', text: 'Memuat mode latihan…' }));

  /* ---------- Statistik per mata pelajaran ---------- */
  let mastery: MasteryBoard | null = null;
  let masteryStatus: 'loading' | 'ready' | 'error' = 'loading';
  let selected: SubjectCard | null = null;
  let repaintModes: (() => void) | null = null;

  const courseStats = (): CourseMastery | null =>
    mastery?.courses.find((course) => course.courseId === selected?.course_id) ?? null;

  const setRing = (label: string, percent: number, value: string): void => {
    ringValue.textContent = value;
    ring.style.setProperty('--p', String(percent));
    ring.setAttribute('role', 'progressbar');
    ring.setAttribute('aria-valuemin', '0');
    ring.setAttribute('aria-valuemax', '100');
    ring.setAttribute('aria-valuenow', String(percent));
    ring.setAttribute('aria-label', label);
  };

  /** Satu sumber untuk kartu statistik atas dan panel Statistik Latihan. */
  const paintStats = (): void => {
    if (masteryStatus === 'loading') {
      setStatsRow([
        ['—', 'Soal Terlacak'],
        ['—', 'Rata-rata Skor'],
        ['—', 'Jatuh Tempo'],
      ]);
      setRing('Akurasi latihan sedang dimuat', 0, '—');
      statScore.textContent = 'Akurasi latihan';
      statRows.replaceChildren(
        el('li', {}, [
          el('span', { html: art.okc ?? '' }),
          el('b', { text: '…' }),
          el('span', { text: 'Memuat statistik' }),
        ]),
      );
      return;
    }

    if (masteryStatus === 'error') {
      setStatsRow([
        ['—', 'Soal Terlacak'],
        ['—', 'Rata-rata Skor'],
        ['—', 'Jatuh Tempo'],
      ]);
      setRing('Akurasi latihan belum tersedia', 0, '—');
      const retry = el('button', {
        class: 'btn btn--ghost btn--sm',
        attrs: { type: 'button' },
        text: 'Muat ulang statistik',
      });
      retry.addEventListener('click', () => void loadMastery());
      statScore.replaceChildren(retry);
      statRows.replaceChildren(
        el('li', {}, [
          el('span', { html: art.okc ?? '' }),
          el('b', { text: '—' }),
          el('span', { text: 'Statistik gagal dimuat' }),
        ]),
      );
      return;
    }

    // `get_my_mastery` mengembalikan satu baris per course milik pengguna.
    // Course tanpa riwayat bernilai 0; tidak ada angka contoh yang dipakai.
    const stats = courseStats();
    const tracked = stats?.tracked ?? 0;
    const accuracy = stats?.accuracy ?? 0;
    const due = stats?.due ?? 0;
    const averageScore = stats?.averageScore ?? 0;

    setStatsRow([
      [formatNumber(tracked), 'Soal Terlacak'],
      [`${averageScore}%`, 'Rata-rata Skor'],
      [formatNumber(due), 'Jatuh Tempo'],
    ]);

    setRing(`Akurasi latihan ${accuracy}%`, accuracy, `${accuracy}%`);
    statScore.textContent = 'Akurasi latihan';
    statRows.replaceChildren(
      ...[
        [String(tracked), 'Soal terlacak'],
        [`${accuracy}%`, 'Akurasi'],
        [String(due), 'Jatuh tempo'],
      ].map(([value, label]) =>
        el('li', {}, [
          el('span', { html: art.okc ?? '' }),
          el('b', { text: value }),
          el('span', { text: label }),
        ]),
      ),
    );
  };

  const loadMastery = async (): Promise<void> => {
    masteryStatus = 'loading';
    paintStats();
    try {
      mastery = await masteryService.load();
      masteryStatus = 'ready';
    } catch (error) {
      console.error('[practice] failed to load mastery', error);
      mastery = null;
      masteryStatus = 'error';
    }
    if (!modeGrid.isConnected) return;
    paintStats();
    repaintModes?.();
  };

  paintStats();
  void loadMastery();

  void (async () => {
    try {
      const subjects = await curriculumService.loadCatalog(user.id);
      if (!modeGrid.isConnected) return;

      const playable: SubjectCard[] = subjects.filter(
        (subject) => subject.status === 'active' && subject.question_count > 0,
      );

      const preferred = ctx.query.get('subject');
      selected = playable.find((subject) => subject.slug === preferred) ?? playable[0] ?? null;
      paintStats();

      if (playable.length === 0) {
        subjectTabs.replaceChildren();
        modeGrid.replaceChildren(
          el('p', {
            class: 'empty',
            text: 'Latihan membutuhkan bank soal aktif. Jalankan migration dan seed kurikulum terlebih dahulu.',
          }),
        );
        return;
      }

      const tabButtons = playable.map((subject) => {
        const button = el('button', { class: 'tab', attrs: { type: 'button' } }, [
          subject.name,
          el('i', { text: formatNumber(subject.question_count) }),
        ]);
        button.addEventListener('click', () => {
          if (selected?.slug === subject.slug) return;
          selected = subject;
          paintTabs();
          paintModes();
          paintStats();
        });
        return { subject, button };
      });

      const paintTabs = (): void => {
        for (const { subject, button } of tabButtons) {
          const on = subject.slug === selected?.slug;
          button.classList.toggle('on', on);
          button.setAttribute('aria-pressed', String(on));
        }
      };

      const courseDue = (): number | null => courseStats()?.due ?? null;

      const paintModes = (): void => {
        modeGrid.replaceChildren(
          ...PRACTICE_MODES.map((info, index) =>
            modeCard(info, index, selected?.course_id ?? null, courseDue(), () => {
              if (!selected?.course_id) return;
              const params = new URLSearchParams({
                mode: info.mode,
                course: selected.course_id,
                subject: selected.slug,
              });
              ctx.navigate(`/practice/play?${params.toString()}`);
            }),
          ),
        );

        bannerButton.disabled = !selected?.course_id;
        bannerText.textContent = selected
          ? `Terus berlatih ${selected.name}, raih prestasi terbaikmu!`
          : 'Pilih mata pelajaran untuk mulai berlatih.';
      };

      repaintModes = paintModes;
      subjectTabs.replaceChildren(...tabButtons.map(({ button }) => button));
      paintTabs();
      paintModes();

      bannerButton.addEventListener('click', () => {
        const info = PRACTICE_MODES[0];
        if (!selected?.course_id || !info) return;
        const params = new URLSearchParams({
          mode: info.mode,
          course: selected.course_id,
          subject: selected.slug,
        });
        ctx.navigate(`/practice/play?${params.toString()}`);
      });
    } catch (error) {
      if (!modeGrid.isConnected) return;
      console.error('[practice] failed to load modes', error);
      const message = error instanceof Error ? error.message : 'Mode latihan gagal dimuat.';
      modeGrid.replaceChildren(el('p', { class: 'empty', text: message }));
    }
  })();
}

export { meta, render };
