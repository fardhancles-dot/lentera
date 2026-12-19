import { setNavigationGuard, type PageModule } from '../app/router';
import { avatar } from '../components/avatar';
import { playLoadingView } from '../components/backHome';
import { applyGlobalBackground } from '../components/globalBackground';
import { icon, iconMarkup } from '../components/icons';
import { showToast } from '../components/toast';
import { createMiniGame } from '../game/minigames';
import type { MiniGameView } from '../game/minigames/types';
import { multiplayerService } from '../services/multiplayer.service';
import type { LessonAnswer } from '../services/lesson.service';
import { sessionStore } from '../stores/session.store';
import type { MpMatchQuestions, MpPlayer } from '../types/multiplayer';
import { el, formatNumber } from '../utils/dom';

/**
 * Halaman permainan multiplayer With Friends.
 * Kedua pemain memakai matchId dan paket 25 soal yang sama dari backend;
 * jawaban dinilai server. Progres lawan disinkronkan lewat polling ringan
 * (frontend tidak memiliki kredensial database/realtime Supabase).
 */

const meta = { title: 'Pertandingan' };

function statePage(title: string, body: string): HTMLElement {
  return el('div', { class: 'state-page play-state' }, [
    el('div', { class: 'play-state__top' }, [
      el('a', { class: 'btn btn--secondary', attrs: { href: '/with-friends' } }, [
        icon('arrow-left', 18),
        'Kembali ke With Friends',
      ]),
    ]),
    el('div', { class: 'state-card' }, [
      el('h1', { class: 'state-card__title', text: title }),
      el('p', { class: 'state-card__body', text: body }),
      el('div', { class: 'state-card__actions' }, [
        el('a', { class: 'btn', attrs: { href: '/with-friends' } }, [
          icon('arrow-right', 18),
          'Kembali ke lobby',
        ]),
      ]),
    ]),
  ]);
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  const matchId = ctx.params.matchId;
  let disposed = false;
  let data: MpMatchQuestions | null = null;
  let busy = false;
  let pollTimer = 0;
  let countdownTimer = 0;
  let viewMode: 'loading' | 'countdown' | 'game' | 'waiting' | 'result' = 'loading';
  let countdownEl: HTMLElement | null = null;
  let dialogOverlay: HTMLElement | null = null;
  let allowNavigation = false;
  let leaving = false;

  const stopPoll = (): void => {
    window.clearInterval(pollTimer);
    pollTimer = 0;
  };

  const clearCountdown = (): void => {
    window.clearTimeout(countdownTimer);
    countdownTimer = 0;
  };

  const me = (): MpPlayer | null =>
    data?.match.players.find((player) => player.userId === user.id) ?? null;
  const opponent = (): MpPlayer | null =>
    data?.match.players.find((player) => player.userId !== user.id) ?? null;

  const isCompleted = (): boolean => {
    const mine = me();
    const theirs = opponent();
    return Boolean(
      data && (data.status === 'completed' || (mine?.finished && theirs?.finished)),
    );
  };
  const isWaitingOpponent = (): boolean =>
    Boolean(data && me()?.finished && !isCompleted());
  const isMatchRunning = (): boolean =>
    Boolean(data && !isCompleted() && (data.status === 'countdown' || data.status === 'active'));

  const closeDialog = (): void => {
    dialogOverlay?.remove();
    dialogOverlay = null;
  };

  const openDialog = (card: HTMLElement): void => {
    closeDialog();
    dialogOverlay = el('div', { class: 'mp-overlay', attrs: { role: 'presentation' } }, [card]);
    document.body.append(dialogOverlay);
  };

  const openExitConfirm = (): void => {
    if (dialogOverlay) return;
    const cancel = el(
      'button',
      { class: 'mp-btn mp-btn--ghost', attrs: { type: 'button' } },
      [icon('close', 16), el('span', { text: 'Batal' })],
    );
    const confirm = el(
      'button',
      { class: 'mp-btn mp-btn--danger', attrs: { type: 'button' } },
      [icon('arrow-right', 16), el('span', { text: 'Yakin' })],
    );
    cancel.addEventListener('click', () => closeDialog());
    confirm.addEventListener('click', () => {
      if (leaving) return;
      leaving = true;
      cancel.disabled = true;
      confirm.disabled = true;
      confirm.replaceChildren(icon('clock', 16), el('span', { text: 'Keluar…' }));
      // Tunggu server mencatat pemain keluar (forfeit) sebelum pindah halaman,
      // agar lobby tidak memulihkan pertandingan yang sama.
      void (async () => {
        try {
          await multiplayerService.leave(matchId);
        } catch {
          // Tetap keluar; cleanup halaman mengirim ulang tanda keluar.
        }
        if (disposed) return;
        allowNavigation = true;
        closeDialog();
        setNavigationGuard(null);
        stopPoll();
        clearCountdown();
        ctx.navigate('/with-friends');
      })();
    });
    openDialog(
      el('div', { class: 'mp-modal', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Keluar dari pertandingan' } }, [
        el('h2', { text: 'Keluar dari pertandingan?' }),
        el('p', {
          text: 'Jika kamu menekan Yakin, kamu keluar dari permainan ini. Jika Batal, kamu lanjut bermain.',
        }),
        el('div', { class: 'mp-confirm-actions' }, [cancel, confirm]),
      ]),
    );
    cancel.focus();
  };

  const openWaitBlocked = (): void => {
    if (dialogOverlay) return;
    const ok = el(
      'button',
      { class: 'mp-btn mp-btn--primary', attrs: { type: 'button' } },
      [el('span', { text: 'Tetap Menunggu' })],
    );
    ok.addEventListener('click', () => closeDialog());
    openDialog(
      el('div', { class: 'mp-modal', attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Menunggu lawan selesai' } }, [
        el('div', { class: 'mp-spinner', attrs: { 'aria-hidden': 'true' } }),
        el('h2', { text: 'Tunggu lawan selesai' }),
        el('p', {
          text: 'Kamu sudah menyelesaikan 25 soal. Kamu tidak dapat keluar sampai lawan selesai.',
        }),
        ok,
      ]),
    );
    ok.focus();
  };

  // Halaman pertandingan menahan navigasi keluar: pertandingan berjalan meminta
  // konfirmasi Yakin/Batal, sedangkan saat menunggu lawan tidak bisa keluar.
  const navigationGuard = (url: string): boolean => {
    if (allowNavigation || disposed) return true;
    if (
      url.startsWith('/with-friends/play/') ||
      url.startsWith('/login') ||
      url.startsWith('/setup') ||
      url.startsWith('/reset-password')
    ) {
      return true;
    }
    if (isWaitingOpponent()) {
      openWaitBlocked();
      return false;
    }
    if (isMatchRunning()) {
      openExitConfirm();
      return false;
    }
    return true;
  };
  setNavigationGuard(navigationGuard);

  const onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (!disposed && isWaitingOpponent()) {
      event.preventDefault();
      event.returnValue = '';
    }
  };
  window.addEventListener('beforeunload', onBeforeUnload);

  ctx.onCleanup(() => {
    disposed = true;
    setNavigationGuard(null);
    closeDialog();
    stopPoll();
    clearCountdown();
    window.removeEventListener('beforeunload', onBeforeUnload);
    // Pertandingan berjalan tetap bisa dilanjutkan; ini hanya menandai offline.
    void multiplayerService.leave(matchId);
  });

  const refresh = async (): Promise<MpMatchQuestions | null> => {
    try {
      const next = await multiplayerService.questions(matchId);
      if (disposed) return null;
      data = next;
      return next;
    } catch (error) {
      if (!disposed) {
        const message = error instanceof Error ? error.message : 'Pertandingan gagal dimuat.';
        if (viewMode === 'loading') ctx.outlet.replaceChildren(statePage('Pertandingan tidak tersedia', message));
      }
      return null;
    }
  };

  const startPolling = (onUpdate?: () => void): void => {
    stopPoll();
    pollTimer = window.setInterval(() => {
      if (disposed) return;
      void (async () => {
        const before = data;
        const next = await refresh();
        if (!next || disposed) return;
        const changed =
          !before ||
          before.status !== next.status ||
          JSON.stringify(before.match.players) !== JSON.stringify(next.match.players);
        if (changed) onUpdate?.();
      })();
    }, 1500);
  };

  /* ---------- Hitung mundur 3 detik sebelum masuk soal ---------- */
  const renderCountdown = (): void => {
    viewMode = 'countdown';
    const strip = el('div', { class: 'play-shell mp-play-shell' }, [
      el('main', { class: 'play-main' }, [
        el('div', { class: 'mp-modal', attrs: { role: 'status', 'aria-live': 'polite' } }, [
          el('p', { text: `${data?.subjectName ?? ''} · ${data?.mode ?? ''}` }),
          el('h2', { text: 'BERSIAP UNTUK PERMAINAN' }),
          (countdownEl = el('div', { class: 'mp-countdown-num', text: '3' })),
          el('div', { class: 'mp-pill-row' }, [
            el('span', { class: 'mp-pill' }, [icon('book', 15), '25 soal']),
          ]),
        ]),
      ]),
    ]);
    applyGlobalBackground(strip);
    ctx.outlet.replaceChildren(strip);

    // Pakai jam server sebagai acuan sisa waktu, lalu hitung mundur lokal.
    const endsMs = data?.countdownEndsAt ? Date.parse(data.countdownEndsAt) : Number.NaN;
    const serverMs = data?.serverNow ? Date.parse(data.serverNow) : Number.NaN;
    const remainingMs = Number.isFinite(endsMs)
      ? Number.isFinite(serverMs)
        ? Math.max(0, endsMs - serverMs)
        : Math.max(0, endsMs - Date.now())
      : 3000;
    const endsAt = Date.now() + remainingMs;
    if (countdownEl) countdownEl.textContent = String(Math.max(1, Math.ceil(remainingMs / 1000)));
    const tick = (): void => {
      if (disposed) return;
      const left = endsAt - Date.now();
      if (countdownEl) countdownEl.textContent = String(Math.max(0, Math.ceil(left / 1000)));
      if (left <= 0) {
        void boot();
        return;
      }
      countdownTimer = window.setTimeout(tick, 150);
    };
    tick();
  };

  /* ---------- Menunggu lawan selesai (skor akhir belum ditampilkan) ---------- */
  const renderWaiting = (): void => {
    viewMode = 'waiting';
    stopPoll();
    const mine = me();
    const theirs = opponent();
    const myName = mine?.displayName || mine?.username || 'Kamu';
    const oppName = theirs?.displayName || theirs?.username || 'Lawan';
    const oppProgress = el('span', { text: `${theirs?.correctCount ?? 0}/25 soal benar` });

    const shell = el('div', { class: 'play-result-shell mp-play-shell mp-waiting-shell' }, [
      el('div', { class: 'mp-modal mp-waiting-card', attrs: { role: 'status', 'aria-live': 'polite' } }, [
        el('div', { class: 'mp-spinner', attrs: { 'aria-hidden': 'true' } }),
        el('span', { class: 'mp-pill' }, [icon('clock', 15), 'Menunggu lawan']),
        el('h1', { class: 'mp-waiting-title', text: 'Menunggu lawan selesai' }),
        el('p', {
          text: 'Kamu sudah menyelesaikan 25 soal. Skor akhir dan hasil menang atau kalah muncul setelah lawan selesai.',
        }),
        el('div', { class: 'mp-waiting-players' }, [
          el('div', { class: 'mp-waiting-player' }, [
            avatar(mine?.avatarKey ?? 'sprout', 'md', mine?.avatarUrl ?? null),
            el('b', { text: myName }),
            el('span', { text: 'Kamu · 25/25 soal' }),
          ]),
          el('div', { class: 'mp-waiting-vs', text: 'VS' }),
          el('div', { class: 'mp-waiting-player' }, [
            avatar(theirs?.avatarKey ?? 'sprout', 'md', theirs?.avatarUrl ?? null),
            el('b', { text: oppName }),
            oppProgress,
          ]),
        ]),
        el('p', {
          class: 'mp-waiting-note',
          text: 'Kamu tidak dapat keluar dari halaman sampai lawan selesai.',
        }),
      ]),
    ]);
    applyGlobalBackground(shell);
    ctx.outlet.replaceChildren(shell);

    startPolling(() => {
      if (disposed) return;
      if (isCompleted()) {
        renderResult();
        return;
      }
      const now = opponent();
      oppProgress.textContent = `${now?.correctCount ?? 0}/25 soal benar${
        now?.left
          ? ' · keluar dari permainan'
          : now?.finished
            ? ' · selesai'
            : now && !now.online
              ? ' · terputus sementara'
              : ''
      }`;
    });
  };

  /* ---------- Hasil akhir (hanya setelah kedua pemain selesai) ---------- */
  const renderResult = (): void => {
    if (!isCompleted()) {
      if (me()?.finished) renderWaiting();
      return;
    }
    viewMode = 'result';
    stopPoll();
    const mine = me();
    const theirs = opponent();
    const myScore = mine?.score ?? 0;
    const theirScore = theirs?.score ?? 0;
    const winner = !theirs
      ? null
      : myScore > theirScore
        ? 'win'
        : myScore < theirScore
          ? 'lose'
          : 'draw';

    const title =
      winner === 'win'
        ? 'Kamu menang!'
        : winner === 'lose'
          ? 'Kamu belum menang'
          : 'Pertandingan seri!';

    const lead = 'Kedua pemain menyelesaikan paket 25 soal yang sama.';

    const playerCard = (player: MpPlayer | null, label: string, isWinner: boolean): HTMLElement =>
      el('div', { class: `mp-result-player${isWinner ? ' mp-winner' : ''}` }, [
        el('span', { class: 'pavw' }, [
          avatar(player?.avatarKey ?? 'sprout', 'md', player?.avatarUrl ?? null),
        ]),
        el('b', { text: player?.displayName || player?.username || label }),
        el('span', {
          text: player
            ? `${player.left ? 'Keluar dari permainan' : player.finished ? 'Selesai' : player.online ? 'Sedang bermain' : 'Terputus'} · ${player.correctCount}/25 benar`
            : label,
        }),
        el('span', { class: 'mp-result-score', text: formatNumber(player?.score ?? 0) }),
        el('span', { text: 'poin' }),
      ]);

    const shell = el('div', { class: 'play-result-shell mp-play-shell' }, [
      el('div', { class: 'play-result', dataset: { passed: String(winner === 'win' || winner === 'draw') } }, [
        el('span', { class: 'play-result__badge' }, [
          icon('trophy', 18),
          'Pertandingan selesai',
        ]),
        el('h1', { class: 'play-result__title', text: title }),
        el('p', { class: 'play-result__lead', text: lead }),
        el('div', { class: 'mp-result-players' }, [
          playerCard(mine, 'Kamu', winner === 'win'),
          playerCard(theirs, 'Lawan', winner === 'lose'),
        ]),
        el('p', { class: 'play-result__note', text: `Kode pertandingan ${data?.code ?? ''} · ${data?.subjectName ?? ''}` }),
        el('div', { class: 'play-result__actions' }, [
          el('a', { class: 'btn btn--block', attrs: { href: '/with-friends' } }, [
            icon('users', 18),
            'Kembali ke With Friends',
          ]),
        ]),
      ]),
    ]);
    applyGlobalBackground(shell);
    ctx.outlet.replaceChildren(shell);
  };

  /* ---------- Layar soal ---------- */
  const renderGame = (): void => {
    if (!data || disposed) return;
    const mine = me();
    if (!mine) return;
    const position = Math.min(25, Math.max(1, mine.currentLevel));
    const entry = data.questions.find((item) => item.position === position);
    if (!entry) {
      renderResult();
      return;
    }
    viewMode = 'game';
    const question = entry.question;
    const total = data.total || 25;
    const theirs = opponent();

    const progressBar = el('span', { class: 'play-progress__bar' });
    progressBar.style.width = `${Math.round(((position - 1) / total) * 100)}%`;
    const progress = el('div', { class: 'play-progress', attrs: { role: 'progressbar', 'aria-label': 'Progres pertandingan', 'aria-valuemin': '0', 'aria-valuemax': String(total), 'aria-valuenow': String(position - 1) } }, [progressBar]);
    const counter = el('span', { class: 'play-counter', text: `Level ${position}/${total}` });
    const myScoreEl = el('span', { class: 'mp-pill', text: `${formatNumber(mine.score)} poin` });
    const oppScoreEl = el('span', {
      class: 'mp-pill',
      text: `${theirs?.displayName || 'Lawan'}: ${theirs ? formatNumber(theirs.score) : '—'}`,
    });

    const body = el('div', { class: 'play-body' });
    const stage = el('div', { class: 'play-stage' }, [body]);
    const footer = el('div', { class: 'play-footer' });
    const live = el('div', { class: 'play-feedback-slot', attrs: { 'aria-live': 'polite' } });

    const shell = el('div', { class: 'play-shell mp-play-shell' }, [
      el('header', { class: 'play-top' }, [
        (() => {
          const exitButton = el('button', {
            class: 'btn btn--secondary',
            attrs: { type: 'button', title: 'Keluar dari pertandingan' },
          }, [icon('arrow-left', 18), 'Keluar']);
          exitButton.addEventListener('click', () => openExitConfirm());
          return exitButton;
        })(),
        el('div', { class: 'play-top__center' }, [
          el('p', { class: 'play-top__eyebrow', text: `${data.subjectName} · ${data.mode}` }),
          progress,
        ]),
        el('div', { class: 'practice-hud' }, [myScoreEl, oppScoreEl, counter]),
      ]),
      el('main', { class: 'play-main' }, [stage, live]),
      footer,
    ]);
    applyGlobalBackground(shell);
    ctx.outlet.replaceChildren(shell);

    const checkButton = el('button', {
      class: 'btn btn--block btn--lg',
      attrs: { type: 'button', disabled: true },
    });
    checkButton.innerHTML = `${iconMarkup('check', 20)}<span>Periksa jawaban</span>`;

    const view: MiniGameView = createMiniGame(question, (ready) => {
      checkButton.disabled = !ready || busy;
    });

    const instruction = el('p', {
      class: 'play-instruction',
      text: question.instruction || 'Jawab pertanyaan berikut.',
    });
    const prompt = el('h1', { class: 'play-prompt', text: question.prompt });
    const topic = question.topic ? el('span', { class: 'topic-chip', text: question.topic }) : null;

    const answerArea = el('div', { class: 'play-answer' }, [view.answer]);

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
                el('audio', {
                  class: 'play-question-audio__player',
                  attrs: { src: media.url, controls: true, preload: 'metadata' },
                }),
              )),
        answerArea,
      ]),
    );
    footer.append(checkButton);

    const showFeedback = (
      result: Awaited<ReturnType<typeof multiplayerService.answer>>,
    ): void => {
      view.markResult?.(result.isCorrect, result.correctAnswer);
      live.replaceChildren(
        el(
          'div',
          {
            class: `play-feedback ${result.isCorrect ? 'play-feedback--correct' : 'play-feedback--wrong'}`,
          },
          [
            el('div', { class: 'play-feedback__head' }, [
              el('span', { class: 'play-feedback__icon' }, [
                icon(result.isCorrect ? 'check' : 'info', 20),
              ]),
              el('div', {}, [
                el('p', {
                  class: 'play-feedback__title',
                  text: result.isCorrect
                    ? `Benar! +${result.pointsAwarded} poin`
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
        ),
      );
      if (me()) myScoreEl.textContent = `${formatNumber(result.score)} poin`;

      footer.replaceChildren();
      const isLast = result.finished || position >= 25;
      const next = el('button', {
        class: 'btn btn--block btn--lg',
        attrs: { type: 'button' },
      });
      next.innerHTML = `<span>${isLast ? 'Lihat hasil' : 'Lanjut'}</span>${iconMarkup('arrow-right', 18)}`;
      next.addEventListener('click', () => {
        if (busy || disposed) return;
        if (isLast) {
          busy = true;
          void (async () => {
            await refresh();
            if (!disposed) {
              busy = false;
              if (isCompleted()) renderResult();
              else renderWaiting();
            }
          })();
          return;
        }
        void (async () => {
          busy = true;
          await refresh();
          if (disposed) return;
          busy = false;
          renderGame();
        })();
      });
      footer.append(next);
      next.focus({ preventScroll: true });
    };

    const submitAnswer = (answer: LessonAnswer): void => {
      if (busy || disposed) return;
      busy = true;
      checkButton.disabled = true;
      view.setDisabled(true);
      checkButton.replaceChildren(el('span', { class: 'btn__spinner' }), document.createTextNode('Memeriksa…'));
      live.replaceChildren();

      void (async () => {
        try {
          const result = await multiplayerService.answer(matchId, position, answer);
          if (disposed) return;
          busy = false;
          showFeedback(result);
        } catch (error) {
          if (disposed) return;
          busy = false;
          view.setDisabled(false);
          checkButton.disabled = false;
          checkButton.innerHTML = `${iconMarkup('check', 20)}<span>Periksa jawaban</span>`;
          showToast(error instanceof Error ? error.message : 'Jawaban gagal dikirim.', 'error');
        }
      })();
    };

    checkButton.addEventListener('click', () => {
      const answer = view.getAnswer();
      if (answer) submitAnswer(answer);
    });

    // Perbarui skor lawan tanpa mengganggu soal yang sedang dikerjakan.
    startPolling(() => {
      const theirsNow = opponent();
      if (theirsNow) {
        oppScoreEl.textContent = `${theirsNow.displayName || 'Lawan'}: ${formatNumber(theirsNow.score)}`;
      }
    });

    window.setTimeout(() => view.focus(), 30);
  };

  /* ---------- Mulai / pulihkan sesi ---------- */
  const boot = async (): Promise<void> => {
    clearCountdown();
    viewMode = 'loading';
    if (!disposed && !ctx.outlet.firstElementChild?.classList.contains('play-shell')) {
      ctx.outlet.replaceChildren(playLoadingView('Menyiapkan pertandingan…'));
    }
    const next = await refresh();
    if (!next && !disposed) return;
    if (!next) return;

    if (next.status === 'waiting') {
      ctx.outlet.replaceChildren(
        statePage('Pertandingan belum dimulai', 'Pemilik lobby belum menekan Mulai Pertandingan. Kembali ke lobby untuk melihat status terbaru.'),
      );
      return;
    }
    if (next.status === 'cancelled') {
      ctx.outlet.replaceChildren(
        statePage('Pertandingan dibatalkan', 'Pertandingan ini sudah dibatalkan sebelum dimulai.'),
      );
      return;
    }
    if (next.status === 'countdown') {
      renderCountdown();
      return;
    }
    const mine = me();
    if (!mine) {
      ctx.outlet.replaceChildren(
        statePage('Kamu tidak terdaftar', 'Pertandingan ini bukan milik akunmu.'),
      );
      return;
    }
    if (isCompleted()) {
      renderResult();
      return;
    }
    if (mine.finished) {
      // Pemain ini sudah selesai: tunggu lawan tanpa bisa keluar halaman.
      renderWaiting();
      return;
    }
    renderGame();
  };

  void boot();
}

export { meta, render };
