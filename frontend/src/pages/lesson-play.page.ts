import type { PageModule } from '../app/router';
import { kikoMarkup } from '../components/brandArt';
import { applyGlobalBackground } from '../components/globalBackground';
import { createHintReveal, highlightHintOption } from '../components/hintReveal';
import { icon } from '../components/icons';
import { createQuickItems, type QuickItemsHandle } from '../components/quickItems';
import { showToast } from '../components/toast';
import { audioEngine } from '../game/audio/audioEngine';
import { createMiniGame, isMiniGameSupported } from '../game/minigames';
import type { MiniGameView } from '../game/minigames/types';
import { curriculumService } from '../services/curriculum.service';
import {
  lessonService,
  type AnswerResult,
  type LessonAnswer,
  type LessonStart,
  type LessonSummary,
} from '../services/lesson.service';
import { studyService } from '../services/study.service';
import { playerStore, type PlayerStoreState } from '../stores/player.store';
import { sessionStore } from '../stores/session.store';
import type { HintReveal } from '../types/rewards';
import { el, formatNumber } from '../utils/dom';

const meta = { title: 'Lesson' };

function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  if (minutes === 0) return `${rest} detik`;
  return `${minutes} menit ${rest} detik`;
}

function errorView(
  title: string,
  body: string,
  backHref: string,
  onRetry?: () => void,
  extraAction?: { href: string; label: string; icon: 'heart' | 'bag' },
): HTMLElement {
  const actions = el('div', { class: 'state-card__actions' }, [
    extraAction
      ? el('a', { class: 'btn', attrs: { href: extraAction.href } }, [
          icon(extraAction.icon, 18),
          extraAction.label,
        ])
      : null,
    el('a', { class: 'btn btn--secondary', attrs: { href: backHref } }, [
      icon('arrow-left', 18),
      'Kembali ke peta',
    ]),
  ]);

  if (onRetry) {
    const retry = el('button', { class: 'btn btn--secondary', attrs: { type: 'button' } }, [
      icon('refresh', 18),
      'Coba lagi',
    ]);
    retry.addEventListener('click', onRetry);
    actions.append(retry);
  }

  return el('div', { class: 'state-page play-state' }, [
    el('div', { class: 'state-card' }, [
      el('span', { class: 'state-card__icon' }, [icon('alert', 30)]),
      el('h1', { class: 'state-card__title', text: title }),
      el('p', { class: 'state-card__body', text: body }),
      actions,
    ]),
  ]);
}

export function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  const subjectSlug = ctx.params.subject ?? '';
  const lessonSlug = ctx.params.lessonSlug ?? '';
  const pathHref = `/learn/${subjectSlug}`;
  // There is no detail-lesson page in front of the game anymore.
  const backHref = pathHref;
  let disposed = false;
  let start: LessonStart | null = null;
  let index = 0;
  let answeredCount = 0;
  let busy = false;
  let summary: LessonSummary | null = null;
  let nextLevelSlug: string | null = null;
  let allLevelsCompletedAfterPass = false;
  let blockedSectionTitle: string | null = null;
  let heartsSlot: HTMLElement | null = null;
  let resultStage: { destroy: () => void } | null = null;
  let heartbeatTimer: number | null = null;
  let lastInteractionAt = Date.now();
  let quickItems: QuickItemsHandle | null = null;

  const markInteraction = () => {
    lastInteractionAt = Date.now();
  };

  const stopHeartbeat = () => {
    if (heartbeatTimer === null) return;
    window.clearInterval(heartbeatTimer);
    heartbeatTimer = null;
  };

  // The server measures elapsed time itself. This only proves the lesson screen
  // is still in use, so an idle tab cannot inflate the daily target.
  const startHeartbeat = () => {
    stopHeartbeat();
    heartbeatTimer = window.setInterval(() => {
      if (disposed || !start || document.visibilityState !== 'visible') return;
      if (Date.now() - lastInteractionAt > 90_000) return;
      void studyService.ping(start.attemptId).catch(() => undefined);
    }, 25_000);
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') {
      const attemptId = start?.attemptId;
      if (attemptId) void studyService.ping(attemptId).catch(() => undefined);
    } else {
      lastInteractionAt = Date.now();
    }
  };

  document.addEventListener('pointerdown', markInteraction, { passive: true });
  document.addEventListener('keydown', markInteraction);
  document.addEventListener('visibilitychange', onVisibilityChange);

  const paintHearts = (state: PlayerStoreState) => {
    if (!heartsSlot) return;
    const enabled = start?.lesson.heartsEnabled ?? false;
    const data = state.data;
    heartsSlot.hidden = !enabled;
    if (!enabled) return;

    heartsSlot.classList.toggle('play-hearts--low', Boolean(data && data.hearts.current <= 1));
    heartsSlot.replaceChildren(
      icon('heart', 17),
      el('span', {
        text: data ? `${data.hearts.current}/${data.hearts.max}` : '—',
      }),
    );
    heartsSlot.setAttribute(
      'title',
      data
        ? `Hearts ${data.hearts.current}/${data.hearts.max}. Buka wallet untuk mengisi.`
        : 'Hearts',
    );
  };

  ctx.onCleanup(playerStore.subscribe(paintHearts));
  ctx.onCleanup(() => {
    disposed = true;
    stopHeartbeat();
    document.removeEventListener('pointerdown', markInteraction);
    document.removeEventListener('keydown', markInteraction);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    resultStage?.destroy();
    resultStage = null;
    quickItems?.destroy();
    quickItems = null;
    // Leaving the game always refreshes the map, even after an unfinished
    // attempt, so an "in progress" state is never served from the cache.
    curriculumService.invalidateSubjectPath(user.id, subjectSlug);
  });
  void playerStore.load();

  const host = el('div', { class: 'play-loading' }, [
    el('span', { class: 'spinner' }),
    el('p', { text: 'Menyiapkan lesson…' }),
  ]);
  ctx.outlet.append(host);

  const fail = (
    title: string,
    body: string,
    onRetry?: () => void,
    extraAction?: { href: string; label: string; icon: 'heart' | 'bag' },
  ) => {
    if (disposed) return;
    ctx.outlet.replaceChildren(errorView(title, body, backHref, onRetry, extraAction));
  };

  const load = () => {
    nextLevelSlug = null;
    allLevelsCompletedAfterPass = false;
    blockedSectionTitle = null;
    host.className = 'play-loading';
    host.replaceChildren(el('span', { class: 'spinner' }), el('p', { text: 'Menyiapkan lesson…' }));

    void (async () => {
      try {
        const detail = await curriculumService.loadLessonDetail(subjectSlug, lessonSlug, user.id, {
          developerPreview: user.role === 'developer',
        });
        if (disposed) return;

        if (!detail) {
          fail('Lesson tidak ditemukan', 'Lesson ini tidak ada di mata pelajaran tersebut.');
          return;
        }

        if (detail.node.status === 'locked') {
          fail(
            'Lesson masih terkunci',
            'Selesaikan lesson sebelumnya pada peta belajar untuk membuka lesson ini.',
          );
          return;
        }

        if (!detail.node.playable || detail.node.questionCount === 0) {
          fail('Bank soal belum tersedia', 'Lesson ini belum memiliki soal yang dapat dimainkan.');
          return;
        }

        start = await lessonService.start(detail.node.id);
        if (disposed) return;

        nextLevelSlug = detail.nextLevel?.lessonSlug ?? null;
        allLevelsCompletedAfterPass = detail.allLevelsCompletedAfterPass;
        blockedSectionTitle = detail.blockedBySection?.title ?? null;
        index = 0;
        answeredCount = 0;
        summary = null;
        renderGame();
        startHeartbeat();
      } catch (error) {
        if (disposed) return;
        const message =
          error instanceof Error ? error.message : 'Terjadi kesalahan saat memuat lesson.';
        const heartsEmpty = /hearts/i.test(message);
        fail(
          heartsEmpty ? 'Hearts habis' : 'Lesson gagal dimuat',
          heartsEmpty
            ? 'Isi Hearts di wallet, atau tunggu pemulihan otomatis. Lesson yang sedang berjalan tetap bisa diselesaikan.'
            : message,
          heartsEmpty ? undefined : load,
          heartsEmpty ? { href: '/wallet', label: 'Isi Hearts', icon: 'heart' } : undefined,
        );
      }
    })();
  };

  const renderGame = () => {
    if (!start || disposed) return;
    quickItems?.destroy();
    quickItems = null;

    const progressBar = el('span', { class: 'play-progress__bar' });
    const progress = el(
      'div',
      {
        class: 'play-progress',
        attrs: {
          role: 'progressbar',
          'aria-label': 'Progres lesson',
          'aria-valuemin': '0',
          'aria-valuemax': String(start.questions.length),
          'aria-valuenow': String(answeredCount),
        },
      },
      [progressBar],
    );
    const counter = el('span', {
      class: 'play-counter',
      text: `${Math.min(index + 1, start.questions.length)}/${start.questions.length}`,
    });

    const body = el('div', { class: 'play-body' });
    const stage = el('div', { class: 'play-stage' }, [body]);
    const footer = el('div', { class: 'play-footer' });
    const live = el('div', {
      class: 'play-feedback-slot',
      attrs: { 'aria-live': 'polite' },
    });

    const shell = el('div', { class: 'play-shell' }, [
      el('header', { class: 'play-top' }, [
        el(
          'a',
          {
            class: 'play-exit',
            attrs: { href: backHref, 'aria-label': 'Keluar dari lesson' },
          },
          [icon('close', 20), el('span', { text: 'Keluar' })],
        ),
        el('div', { class: 'play-top__center' }, [
          el('p', { class: 'play-top__eyebrow', text: start.lesson.title }),
          progress,
        ]),
        el('div', { class: 'play-top__resources' }, [
          (heartsSlot = el('a', {
            class: 'play-hearts',
            attrs: { href: '/wallet', 'aria-label': 'Buka Hearts di wallet' },
          })),
          counter,
        ]),
      ]),
      el('main', { class: 'play-main' }, [stage, live]),
      footer,
    ]);

    applyGlobalBackground(shell);
    ctx.outlet.replaceChildren(shell);
    paintHearts(playerStore.getState());
    setProgress(progressBar, progress, answeredCount, start.questions.length);

    const question = start.questions[index]!;
    const supported = isMiniGameSupported(question.type);
    let view: MiniGameView | null = null;

    const instruction = el('p', {
      class: 'play-instruction',
      text: question.instruction || 'Jawab pertanyaan berikut.',
    });
    const prompt = el('h1', { class: 'play-prompt', text: question.prompt });
    const topic = question.topic
      ? el('span', { class: 'topic-chip', text: question.topic })
      : null;

    const answerArea = el('div', { class: 'play-answer' });
    const hintSlot = el('div', { class: 'hint-slot' });
    const checkButton = el('button', {
      class: 'btn btn--block btn--lg',
      attrs: { type: 'button', disabled: true },
    });
    checkButton.append(icon('check', 20), document.createTextNode('Periksa jawaban'));

    const setCheckEnabled = (ready: boolean) => {
      checkButton.disabled = !ready || busy;
    };

    view = createMiniGame(question, (ready) => {
      if (!busy) setCheckEnabled(ready);
    });
    answerArea.append(view.answer);

    const submitOnEnter = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' || checkButton.disabled) return;
      if (!(event.target instanceof HTMLInputElement)) return;
      event.preventDefault();
      checkButton.click();
    };
    answerArea.addEventListener('keydown', submitOnEnter);
    // Fill in the Blank renders its input inside the prompt, not the answer area.
    view.prompt?.addEventListener('keydown', submitOnEnter);

    const hint = question.hint
      ? (() => {
          const hintText = el('p', { class: 'play-hint__text', text: question.hint });
          hintText.hidden = true;
          const button = el('button', {
            class: 'play-hint__button',
            attrs: { type: 'button' },
          }, [icon('info', 16), 'Lihat petunjuk']);
          button.addEventListener('click', () => {
            hintText.hidden = !hintText.hidden;
            button.lastChild!.textContent = hintText.hidden ? 'Lihat petunjuk' : 'Sembunyikan petunjuk';
          });
          return el('div', { class: 'play-hint' }, [button, hintText]);
        })()
      : null;

    const showHint = (reveal: HintReveal) => {
      hintSlot.replaceChildren(createHintReveal(reveal));
      highlightHintOption(answerArea, reveal);
    };

    quickItems = createQuickItems({
      getContext: () => (start ? { type: 'lesson', id: start.attemptId } : null),
      getQuestionId: () => start?.questions[index]?.id ?? null,
      onReveal: showHint,
      getShieldAttempt: () =>
        start?.lesson.heartsEnabled ? start.attemptId : null,
    });
    stage.append(quickItems.element);

    body.append(
      el('div', { class: 'play-card' }, [
        el('div', { class: 'play-card__top' }, [instruction, topic]),
        view.prompt ?? prompt,
        ...(view.ownsMedia
          ? []
          : question.media
              .filter((media) => media.kind === 'image')
              .map((media) =>
                el('img', {
                  class: 'play-media',
                  attrs: { src: media.url, alt: media.alt || 'Ilustrasi soal' },
                }),
              )),
        ...(question.type === 'listening' || question.type === 'sentence_builder'
          ? []
          : question.media
              .filter((media) => media.kind === 'audio' && media.url)
              .map((media) =>
                el('div', { class: 'play-question-audio' }, [
                  el('p', { class: 'play-mini-label', text: 'Audio soal' }),
                  el('audio', {
                    class: 'play-question-audio__player',
                    attrs: { src: media.url, controls: true, preload: 'metadata' },
                  }),
                ]),
              )),
        hint,
        hintSlot,
        answerArea,
      ]),
    );

    const submit = (answer: LessonAnswer) => {
      if (busy || !start || disposed) return;
      busy = true;
      checkButton.disabled = true;
      view?.setDisabled(true);
      checkButton.replaceChildren(
        el('span', { class: 'btn__spinner' }),
        document.createTextNode('Memeriksa…'),
      );
      live.replaceChildren();

      void (async () => {
        try {
          const result = await lessonService.answer(start!.attemptId, question.id, answer);
          if (disposed) return;
          busy = false;
          answeredCount = result.answeredCount;
          setProgress(progressBar, progress, answeredCount, start!.questions.length);
          audioEngine.play(result.isCorrect ? 'correct' : 'wrong');
          if (!result.isCorrect) void playerStore.load(true);

          if (result.heartShieldUsed) {
            view?.setDisabled(false);
            checkButton.replaceChildren(
              icon('check', 20),
              document.createTextNode('Periksa jawaban'),
            );
            setCheckEnabled(Boolean(view?.getAnswer()));
            showShieldProtection(result, live, checkButton);
            void quickItems?.refresh();
            return;
          }

          showFeedback(result, view!, live, footer, progressBar, progress);
        } catch (error) {
          if (disposed) return;
          busy = false;
          view?.setDisabled(false);
          checkButton.replaceChildren(
            icon('check', 20),
            document.createTextNode('Periksa jawaban'),
          );
          setCheckEnabled(Boolean(view?.getAnswer()));
          live.replaceChildren(
            el('div', { class: 'banner banner--error', attrs: { role: 'alert' } }, [
              icon('alert', 18),
              el('div', {}, [
                el('p', { class: 'banner__title', text: 'Jawaban gagal dikirim' }),
                el('p', {
                  class: 'banner__body',
                  text: error instanceof Error ? error.message : 'Coba lagi.',
                }),
              ]),
            ]),
          );
        }
      })();
    };

    checkButton.addEventListener('click', () => {
      const answer = view?.getAnswer();
      if (answer) submit(answer);
    });

    footer.append(checkButton);

    if (!supported) {
      const skip = el('button', { class: 'btn btn--ghost btn--block', attrs: { type: 'button' } }, [
        'Lewati soal ini',
      ]);
      skip.addEventListener('click', () => submit({ text: '' }));
      footer.append(skip);
    }

    // Focus the first interactive control for keyboard players.
    window.setTimeout(() => view?.focus(), 30);
  };

  const showShieldProtection = (
    result: AnswerResult,
    live: HTMLElement,
    checkButton: HTMLButtonElement,
  ) => {
    const remaining = result.shieldQuantity;
    live.replaceChildren(
      el('div', { class: 'play-feedback play-feedback--shield' }, [
        el('div', { class: 'play-feedback__head' }, [
          el('span', { class: 'play-feedback__icon' }, [icon('shield', 20)]),
          el('div', {}, [
            el('p', {
              class: 'play-feedback__title',
              text: 'Heart Shield melindungi nyawamu!',
            }),
            el('p', {
              class: 'play-feedback__answer',
              text: 'Hearts tidak berkurang. Soal ini tetap terbuka — coba jawab lagi.',
            }),
            el('p', {
              class: 'play-feedback__body',
              text:
                result.shieldQuantity > 0
                  ? `Sisa Heart Shield: ${result.shieldQuantity}.`
                  : 'Heart Shield di tasmu sudah habis.',
            }),
          ]),
        ]),
      ]),
    );
    showToast(
      remaining > 0
        ? `Heart Shield melindungi nyawamu. Sisa ${remaining}.`
        : 'Heart Shield melindungi nyawamu. Item habis.',
      'success',
    );
    checkButton.focus({ preventScroll: true });
  };

  const showFeedback = (
    result: AnswerResult,
    view: MiniGameView,
    live: HTMLElement,
    footer: HTMLElement,
    progressBar: HTMLElement,
    progress: HTMLElement,
  ) => {
    if (!start) return;

    view.setDisabled(true);
    view.markResult?.(result.isCorrect, result.correctAnswer);

    const feedback = el(
      'div',
      { class: `play-feedback ${result.isCorrect ? 'play-feedback--correct' : 'play-feedback--wrong'}` },
      [
        el('div', { class: 'play-feedback__head' }, [
          el('span', { class: 'play-feedback__icon' }, [
            icon(result.isCorrect ? 'check' : 'alert', 20),
          ]),
          el('div', {}, [
            el('p', {
              class: 'play-feedback__title',
              text: result.isCorrect
                ? result.pointsAwarded > 0
                  ? `Benar! +${result.pointsAwarded} poin`
                  : 'Benar!'
                : 'Belum tepat',
            }),
            !result.isCorrect && result.correctAnswer
              ? el('p', {
                  class: 'play-feedback__answer',
                  text: `Jawaban benar: ${result.correctAnswer}`,
                })
              : null,
          ]),
        ]),
        result.explanation
          ? el('p', { class: 'play-feedback__body', text: result.explanation })
          : null,
      ],
    );
    live.replaceChildren(feedback);

    footer.replaceChildren();
    const isLast = index + 1 >= start.questions.length;
    const next = el(
      'button',
      { class: 'btn btn--block btn--lg', attrs: { type: 'button' } },
      [isLast ? 'Lihat hasil' : 'Lanjut', icon('arrow-right', 18)],
    );
    next.addEventListener('click', () => {
      if (!start || busy) return;
      if (isLast) {
        void finish(progressBar, progress);
        return;
      }
      index += 1;
      renderGame();
    });
    footer.append(next);
    next.focus({ preventScroll: true });

    if (result.isCorrect) {
      progressBar.classList.add('play-progress__bar--correct');
    }
  };

  const finish = async (progressBar: HTMLElement, progress: HTMLElement) => {
    if (!start || busy || disposed) return;
    busy = true;
    stopHeartbeat();
    setProgress(progressBar, progress, start.questions.length, start.questions.length);
    ctx.outlet.replaceChildren(
      el('div', { class: 'play-loading' }, [
        el('span', { class: 'spinner' }),
        el('p', { text: 'Menghitung hasil dan menyimpan progres…' }),
      ]),
    );

    try {
      summary = await lessonService.complete(start.attemptId);
      curriculumService.invalidateSubjectPath(user.id, subjectSlug);
      await playerStore.load(true);
      if (disposed) return;
      renderResult();
    } catch (error) {
      if (disposed) return;
      busy = false;
      fail(
        'Hasil lesson gagal disimpan',
        error instanceof Error ? error.message : 'Periksa koneksi lalu coba lagi.',
        load,
      );
    }
  };

  const renderResult = () => {
    if (!start || !summary || disposed) return;
    const passed = summary.passed;
    audioEngine.play(passed ? 'complete' : 'wrong');

    const stats = [
      ['Akurasi', `${summary.accuracy}%`],
      ['Jawaban benar', `${summary.correctCount}/${summary.totalCount}`],
      ['Durasi', formatDuration(summary.durationSeconds)],
      ['Poin', `${summary.score}/${summary.maxScore}`],
    ] as const;

    const rewards =
      summary.xpAwarded > 0 || summary.coinsAwarded > 0
        ? el('div', { class: 'play-rewards' }, [
            summary.xpAwarded > 0
              ? el('div', { class: 'play-reward' }, [
                  icon('sparkles', 20),
                  el('span', { class: 'play-reward__value', text: `+${summary.xpAwarded}` }),
                  el('span', { class: 'play-reward__label', text: 'XP' }),
                ])
              : null,
            summary.coinsAwarded > 0
              ? el('div', { class: 'play-reward' }, [
                  icon('coin', 20),
                  el('span', { class: 'play-reward__value', text: `+${summary.coinsAwarded}` }),
                  el('span', { class: 'play-reward__label', text: 'Koin' }),
                ])
              : null,
          ])
        : null;

    const note = summary.alreadyCompleted
      ? 'Sesi ini sudah pernah diselesaikan. Hadiah tidak diberikan dua kali.'
      : !passed
        ? 'Kamu perlu akurasi minimal 60% untuk menyelesaikan lesson. Coba lagi — progres percobaan tetap tercatat.'
        : summary.xpAwarded === 0
          ? 'Lesson ini sudah pernah diselesaikan sebelumnya, jadi hadiah tambahan tidak diberikan.'
          : null;
    const player = playerStore.getState().data;
    const progressNote = player
      ? `Level ${player.level.level} · ${formatNumber(player.totalXp)} XP · Streak ${player.streak.current} hari`
      : null;

    const retry = el('button', { class: 'btn btn--secondary', attrs: { type: 'button' } }, [
      icon('refresh', 18),
      'Ulang Lagi',
    ]);
    retry.addEventListener('click', () => window.location.reload());

    const canContinue = passed && Boolean(nextLevelSlug);
    const completionNote =
      passed && !canContinue && allLevelsCompletedAfterPass
        ? el('p', {
            class: 'play-result__note',
            text: 'Seluruh level di mata pelajaran ini sudah kamu selesaikan.',
          })
        : null;
    const sectionNote =
      passed && !canContinue && blockedSectionTitle
        ? el('p', {
            class: 'play-result__note',
            text: `Pembahasan baru: ${blockedSectionTitle}. Buka Peta Belajar untuk melanjutkannya.`,
          })
        : null;
    const actions = el(
      'div',
      {
        class: `play-result__actions${canContinue ? ' play-result__actions--three' : ''}`,
      },
      [
        el(
          'a',
          {
            class: passed ? 'btn btn--secondary' : 'btn btn--block',
            attrs: { href: pathHref },
          },
          [
            icon('map', 18),
            passed ? 'Buka Peta Belajar' : 'Kembali ke Peta',
          ],
        ),
        retry,
        canContinue
          ? el(
              'a',
              {
                class: 'btn btn--lg btn--block play-result__continue',
                attrs: { href: `/learn/${subjectSlug}/lesson/${nextLevelSlug}/play` },
              },
              [icon('arrow-right', 18), 'Lanjut'],
            )
          : null,
      ],
    );

    const art = el('div', { class: 'play-result__art' }, [
      el('div', { class: 'play-result__art-fallback', html: kikoMarkup(150) }),
    ]);

    const screen = el('div', { class: 'play-result-shell' }, [
      el('div', { class: 'play-result', dataset: { passed: String(passed) } }, [
        art,
        el('span', { class: `play-result__badge ${passed ? '' : 'play-result__badge--retry'}` }, [
          icon(passed ? 'check' : 'refresh', 18),
          passed ? 'Lesson selesai' : 'Belum lulus',
        ]),
        el('h1', { class: 'play-result__title', text: passed ? 'Kerja bagus!' : 'Hampir sampai!' }),
        el('p', {
          class: 'play-result__lead',
          text: passed
            ? start.lesson.description || 'Progres lesson ini sudah tersimpan di akunmu.'
            : 'Tidak apa-apa. Setiap percobaan memperkuat ingatanmu.',
        }),
        el('div', { class: 'play-result__stats' }, [
          ...stats.map(([label, value]) =>
            el('div', { class: 'stat' }, [
              el('span', { class: 'stat__value', text: value }),
              el('span', { class: 'stat__label', text: label }),
            ]),
          ),
        ]),
        rewards,
        progressNote
          ? el('p', { class: 'play-result__progress', text: progressNote })
          : null,
        note ? el('p', { class: 'play-result__note', text: note }) : null,
        completionNote,
        sectionNote,
        actions,
      ]),
    ]);

    ctx.outlet.replaceChildren(screen);

    void (async () => {
      try {
        const { createMascotStage } = await import('../game/mascot/createMascotStage');
        if (disposed || !art.isConnected) return;
        art.replaceChildren();
        resultStage?.destroy();
        resultStage = createMascotStage(art, {
          reducedMotion:
            sessionStore.getState().user?.settings.reduced_motion ??
            window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          animation: passed ? 'celebrating' : 'sad',
        });
      } catch (error) {
        console.error('[lesson] result mascot failed to start', error);
      }
    })();
  };

  load();
}

function setProgress(
  bar: HTMLElement,
  progress: HTMLElement,
  value: number,
  total: number,
): void {
  const percent = total > 0 ? Math.min(100, Math.round((value / total) * 100)) : 0;
  bar.style.width = `${percent}%`;
  progress.setAttribute('aria-valuenow', String(value));
  progress.setAttribute('aria-valuetext', `${value} dari ${total} soal`);
}

export { meta };
