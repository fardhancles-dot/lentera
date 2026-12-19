import type { RouteContext } from '../app/router';
import { avatar } from '../components/avatar';
import { icon } from '../components/designArt';
import { showToast } from '../components/toast';
import { multiplayerService } from '../services/multiplayer.service';
import type { MpInvite } from '../types/multiplayer';
import { el } from '../utils/dom';

/**
 * Pemantau undangan multiplayer global. Dipasang di appLayout sehingga panel
 * undangan bisa muncul di halaman mana pun tanpa mengganggu aktivitas pemain.
 * Memakai polling ringan ke backend karena frontend tidak memiliki akses
 * database/realtime langsung.
 */
export function startMultiplayerRealtime(ctx: RouteContext): void {
  const layer = el('div', { class: 'mp-invite-layer', attrs: { 'aria-live': 'polite' } });
  document.body.append(layer);

  let disposed = false;
  let polling = false;
  let activeInvite: MpInvite | null = null;
  let panel: HTMLElement | null = null;
  let expiryTimer = 0;
  let tickTimer = 0;
  const handled = new Set<string>();

  const closePanel = (): void => {
    window.clearTimeout(expiryTimer);
    window.clearInterval(tickTimer);
    panel?.remove();
    panel = null;
    activeInvite = null;
  };

  const respond = async (action: 'accept' | 'decline' | 'block'): Promise<void> => {
    const invite = activeInvite;
    if (!invite) return;
    const buttons = panel?.querySelectorAll<HTMLButtonElement>('button') ?? [];
    buttons.forEach((button) => (button.disabled = true));
    try {
      const result = await multiplayerService.respondInvite(invite.id, action);
      handled.add(invite.id);
      closePanel();
      if (action === 'accept') {
        if (result.matchId) ctx.navigate(`/with-friends?match=${encodeURIComponent(result.matchId)}`);
      } else if (action === 'decline') {
        showToast('Undangan ditolak.', 'default');
      } else {
        showToast('Pengirim tidak dapat mengundangmu selama 5 menit.', 'success');
      }
    } catch (error) {
      handled.add(invite.id);
      closePanel();
      showToast(error instanceof Error ? error.message : 'Undangan gagal diproses.', 'error');
    }
  };

  const showInvite = (invite: MpInvite, serverNow: string | null): void => {
    if (handled.has(invite.id)) return;
    if (activeInvite?.id === invite.id && panel) return;
    closePanel();
    activeInvite = invite;

    const from = invite.fromUser;
    const fromName = from ? from.displayName || from.username : 'Teman';
    const countdown = el('span', { class: 'mp-invite-count', text: '10 detik' });

    const acceptButton = el('button', {
      class: 'mp-btn mp-btn--primary',
      attrs: { type: 'button' },
    });
    acceptButton.innerHTML = `${icon('check')}<span>Terima Undangan</span>`;
    acceptButton.addEventListener('click', () => void respond('accept'));

    const declineButton = el('button', {
      class: 'mp-btn mp-btn--ghost',
      attrs: { type: 'button' },
    });
    declineButton.innerHTML = `${icon('x')}<span>Tolak Undangan</span>`;
    declineButton.addEventListener('click', () => void respond('decline'));

    const blockButton = el('button', {
      class: 'mp-btn mp-btn--ghost',
      attrs: { type: 'button' },
    });
    blockButton.innerHTML = `${icon('lock')}<span>Blokir Undangan</span>`;
    blockButton.addEventListener('click', () => void respond('block'));

    const card = el('div', {
      class: 'mp-invite-card',
      attrs: { role: 'dialog', 'aria-label': `Undangan pertandingan dari ${fromName}` },
    }, [
      el('div', { class: 'mp-invite-head' }, [
        el('span', { class: 'mp-invite-ava' }, [
          avatar(from?.avatarKey ?? 'sprout', 'md', from?.avatarUrl ?? null),
        ]),
        el('div', { class: 'mp-invite-text' }, [
          el('strong', { text: `${fromName} mengundangmu untuk bertanding!` }),
          el('small', { text: `${invite.subjectName} · ${invite.mode}` }),
        ]),
      ]),
      el('div', { class: 'mp-invite-meta' }, [
        el('span', {}, [
          (() => {
            const wrap = el('span', { class: 'mp-invite-clock' });
            wrap.innerHTML = icon('clock');
            return wrap;
          })(),
          countdown,
        ]),
      ]),
      el('div', { class: 'mp-invite-actions' }, [acceptButton, declineButton, blockButton]),
    ]);

    panel = el('div', { class: 'mp-invite-card-wrap' }, [card]);
    layer.append(panel);

    // Sisa waktu dihitung dari jam server (bukan jam perangkat) lalu dihitung
    // mundur lokal, agar panel tidak langsung hilang saat jam perangkat selisih.
    const expiresMs = Date.parse(invite.expiresAt);
    const serverMs = serverNow ? Date.parse(serverNow) : Number.NaN;
    const remainingMs = Number.isFinite(expiresMs)
      ? Number.isFinite(serverMs)
        ? Math.max(0, expiresMs - serverMs)
        : Math.max(0, expiresMs - Date.now())
      : 10_000;
    const deadline = Date.now() + remainingMs;
    const update = (): void => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      countdown.textContent = `${left} detik`;
      if (left <= 0) {
        handled.add(invite.id);
        closePanel();
      }
    };
    update();
    tickTimer = window.setInterval(update, 250);
    expiryTimer = window.setTimeout(() => {
      if (activeInvite?.id === invite.id) {
        handled.add(invite.id);
        closePanel();
      }
    }, remainingMs + 150);
  };

  const poll = async (): Promise<void> => {
    if (disposed || polling) return;
    polling = true;
    try {
      const state = await multiplayerService.getState();
      if (disposed) return;
      if (state.invite) showInvite(state.invite, state.serverNow);
      else if (activeInvite && !handled.has(activeInvite.id)) closePanel();
    } catch {
      // Polling berikutnya mencoba lagi; panel lama tetap mengikuti waktu kedaluwarsa.
    } finally {
      polling = false;
    }
  };

  const onVisibility = (): void => {
    if (document.visibilityState === 'visible') void poll();
  };
  document.addEventListener('visibilitychange', onVisibility);

  const pollTimer = window.setInterval(() => void poll(), 1500);
  void poll();

  ctx.onCleanup(() => {
    disposed = true;
    window.clearInterval(pollTimer);
    document.removeEventListener('visibilitychange', onVisibility);
    closePanel();
    layer.remove();
  });
}
