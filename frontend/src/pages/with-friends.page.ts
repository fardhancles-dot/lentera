import type { PageModule } from '../app/router';
import { avatar } from '../components/avatar';
import { art, icon } from '../components/designArt';
import { showToast } from '../components/toast';
import { renderAppLayout } from '../layouts/appLayout';
import { multiplayerService } from '../services/multiplayer.service';
import { socialService } from '../services/social.service';
import { playerStore, type PlayerStoreState } from '../stores/player.store';
import { sessionStore } from '../stores/session.store';
import type { MpMatch, MpPlayer, MpSubject } from '../types/multiplayer';
import type { FriendSummary } from '../types/social';
import { el, formatNumber } from '../utils/dom';

/**
 * Halaman With Friends — mempertahankan desain lobby yang ada.
 * Tiga jalur bermain: undangan teman, lawan random (Mulai Pertandingan), dan
 * Masuk Cepat (room publik milik pemain lain). Semua aksi divalidasi backend.
 */

const meta = { title: 'With Friends' };
const DEFAULT_MODE = 'Normal';

/** Podium 3D dari desain; id gradien dibedakan per sisi arena. */
function podium(id: string): string {
  return `<svg class="pod" viewBox="0 0 300 120" aria-hidden="true">
  <defs>
    <linearGradient id="podg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dcd7ea"/><stop offset="1" stop-color="#9d98b4"/></linearGradient>
    <radialGradient id="podr${id}"><stop offset="0" stop-color="#f0fdff"/><stop offset=".6" stop-color="#86e0ff"/><stop offset="1" stop-color="#3aa8ee"/></radialGradient>
  </defs>
  <ellipse cx="150" cy="94" rx="146" ry="22" fill="none" stroke="#f5c542" stroke-width="5" opacity=".85"/>
  <path d="M30 62v26a120 22 0 0 0 240 0V62z" fill="url(#podg${id})"/>
  <ellipse cx="150" cy="62" rx="120" ry="22" fill="#cfc9df"/>
  <path d="M50 40v22a100 18 0 0 0 200 0V40z" fill="url(#podg${id})"/>
  <path d="M60 56h180M78 70h144" stroke="#8f8aa8" stroke-width="2" opacity=".45"/>
  <ellipse cx="150" cy="40" rx="100" ry="18" fill="#e6e2f1"/>
  <ellipse cx="150" cy="38" rx="84" ry="13" fill="url(#podr${id})"/>
  <ellipse cx="150" cy="38" rx="84" ry="13" fill="none" stroke="#f0fdff" stroke-width="3"/></svg>`;
}

const SILHOUETTE = `<svg class="sil" viewBox="0 0 100 100" aria-hidden="true">
  <path d="M50 14c-12 0-20 9-20 21 0 8 4 14 9 18-14 4-24 14-24 30h70c0-16-10-26-24-30 5-4 9-10 9-18 0-12-8-21-20-21z" fill="#9fc2ea" opacity=".75"/>
  <text x="50" y="60" text-anchor="middle" font-size="44" font-weight="900" fill="#fff" font-family="Nunito,sans-serif">?</text></svg>`;

function htmlBox(markup: string): HTMLSpanElement {
  const box = el('span');
  box.innerHTML = markup;
  return box;
}

interface DropdownOptions {
  up?: boolean;
  keepLabel?: boolean;
  selected?: string;
  onPick?: (value: string, index: number) => void;
}

interface Dropdown {
  root: HTMLElement;
  button: HTMLButtonElement;
  pick: (value: string) => void;
}

/** Dropdown desain (`.dd` + `.chip-btn` + `.dd-menu`) dari `Friends.ts`. */
function dropdown(
  labelMarkup: string,
  items: [string, string?][],
  options: DropdownOptions = {},
): Dropdown {
  const root = el('div', { class: `dd${options.up ? ' up' : ''}` });
  if (options.keepLabel) root.dataset.keep = '1';

  const label = htmlBox(labelMarkup);
  const button = el(
    'button',
    {
      class: 'chip-btn',
      attrs: { type: 'button', 'aria-haspopup': 'true', 'aria-expanded': 'false' },
    },
    [label, htmlBox(icon('down'))],
  );
  root.append(button);

  const menu = el('div', { class: 'dd-menu', attrs: { role: 'menu' } });
  const valueEl = label.querySelector<HTMLElement>('[data-val]');
  const subEl = label.querySelector<HTMLElement>('[data-sub]');

  const pickValue = (value: string, sub?: string) => {
    if (!options.keepLabel && valueEl) valueEl.textContent = value;
    if (sub && subEl) subEl.textContent = sub;
  };

  const optionButtons = items.map(([value, sub], index) => {
    const selected =
      options.selected !== undefined ? value === options.selected : index === 0;
    const option = el('button', {
      class: selected ? 'sel' : '',
      attrs: { type: 'button', role: 'menuitemradio', 'aria-checked': String(selected) },
    });
    option.append(document.createTextNode(value));
    if (sub) option.append(el('small', { text: sub }));
    option.addEventListener('click', () => {
      for (const other of optionButtons) {
        const on = other === option;
        other.classList.toggle('sel', on);
        other.setAttribute('aria-checked', String(on));
      }
      pickValue(value, sub);
      root.classList.remove('open');
      button.setAttribute('aria-expanded', 'false');
      options.onPick?.(value, index);
    });
    return option;
  });

  menu.append(...optionButtons);
  root.append(menu);

  const toggle = () => {
    if (button.disabled) return;
    const open = !root.classList.contains('open');
    document.querySelectorAll<HTMLElement>('.dk-ref .dd.open').forEach((other) => {
      if (other !== root) other.classList.remove('open');
    });
    root.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
  };

  button.addEventListener('click', toggle);

  return { root, button, pick: (value) => pickValue(value) };
}

function opponentOf(match: MpMatch | null, userId: string): MpPlayer | null {
  if (!match) return null;
  return match.players.find((player) => player.userId !== userId) ?? null;
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  let disposed = false;
  let subjectDropdown: Dropdown | null = null;
  let subjects: MpSubject[] = [];
  let selectedSubject: MpSubject | null = null;
  let roomVisibility: 'private' | 'public' = 'private';
  let friends: FriendSummary[] = [];
  let activeTab = 0;
  let match: MpMatch | null = null;
  let searching = false;
  let busy = false;
  let navigating = false;
  let cooldownUntil = 0;
  let lobbyTimer = 0;
  let queueTimer = 0;
  let cooldownTimer = 0;
  let searchOverlay: HTMLElement | null = null;
  let countdownOverlay: HTMLElement | null = null;
  let countdownTick = 0;
  let searchText: HTMLElement | null = null;

  const displayName = user.profile.display_name || user.profile.username;

  /* ---------- Header ---------- */
  const head = el('header', { class: 'fr-head' }, [
    el('div', {}, [
      el('h1', { text: 'With Friends' }),
      el('p', { text: 'Ajak temanmu untuk bermain bersama!' }),
    ]),
  ]);

  /* ---------- Chip 1 vs 1 + mapel ---------- */
  subjectDropdown = dropdown(`${art.bookblue ?? ''}<span data-val>Pilih Mapel</span>`, [], {
    selected: '__none__',
    onPick: (_value, index) => {
      const picked = subjects[index] ?? null;
      if (!picked || picked.id === selectedSubject?.id) return;
      selectedSubject = picked;
      void changeRoomForSubject();
    },
  });
  const subjectRoot = subjectDropdown.root;

  const chips = el('div', { class: 'fr-chips' }, [
    el('span', { class: 'chip on' }, [htmlBox(art.swords ?? ''), '1 vs 1']),
    subjectRoot,
  ]);

  /* ---------- Arena ---------- */
  const levelSlot = el('span', { class: 'lvb', text: 'Lv. —' });
  const levelPin = el('i', { class: 'm-lv', text: 'Lv' });

  const playerMedal = el('div', { class: 'medal' }, [
    el('span', { class: 'm-ring' }, [
      el('span', { class: 'm-in' }, [avatar(user.profile.avatar_key, 'lg', user.profile.avatar_url)]),
    ]),
    el('i', { class: 'flag-id' }),
    levelPin,
  ]);

  const opponentMedal = el('div', { class: 'medal ghost' });
  const opponentName = el('b', { class: 'nm', text: 'Pilih teman' });
  const opponentLevel = el('span', { class: 'lvb', text: '' });

  const paintOpponent = (): void => {
    const opponent = opponentOf(match, user.id);
    if (opponent) {
      opponentMedal.className = 'medal';
      opponentMedal.replaceChildren(
        el('span', { class: 'm-ring' }, [
          el('span', { class: 'm-in' }, [
            avatar(opponent.avatarKey, 'lg', opponent.avatarUrl),
          ]),
        ]),
        el('i', { class: 'flag-id' }),
        el('i', { class: 'm-lv', text: String(opponent.level) }),
      );
      opponentName.textContent = opponent.displayName || opponent.username;
      opponentLevel.textContent = `Lv. ${opponent.level}`;
    } else {
      opponentMedal.className = 'medal ghost';
      opponentMedal.replaceChildren(
        el('span', { class: 'm-ring' }, [el('span', { class: 'm-in', html: SILHOUETTE })]),
      );
      opponentName.textContent =
        match && match.visibility === 'public' && match.isOwner
          ? 'Menunggu pemain…'
          : 'Pilih teman';
      opponentLevel.textContent = '';
    }
  };

  const arena = el('section', { class: 'fr-arena' }, [
    el('div', { class: 'slot' }, [
      playerMedal,
      el('b', { class: 'nm', text: displayName }),
      levelSlot,
      htmlBox(podium('a')),
    ]),
    el('div', { class: 'vs' }, [el('b', { text: 'VS' })]),
    el('div', { class: 'slot' }, [opponentMedal, opponentName, opponentLevel, htmlBox(podium('b'))]),
  ]);

  /* ---------- Bar aksi ---------- */
  const roomDropdown = dropdown(
    `${icon('gear')}Pengaturan Room`,
    [['Room Pribadi'], ['Room Publik']],
    {
      up: true,
      keepLabel: true,
      onPick: (_value, index) => {
        roomVisibility = index === 1 ? 'public' : 'private';
        void changeRoomForSubject();
      },
    },
  );

  const startButton = el('button', {
    class: 'go',
    attrs: { type: 'button', disabled: true },
  });

  // Tombol Mode Permainan diganti menjadi Masuk Cepat (room publik pemain lain).
  const quickButton = el('button', {
    class: 'chip-btn mp-quick-btn',
    attrs: { type: 'button', title: 'Gabung ke room publik yang sedang terbuka' },
  });
  quickButton.innerHTML = `<span class="md">${icon('door')}<span><small>Masuk Cepat</small><b>Cari room publik</b></span></span>`;
  quickButton.addEventListener('click', () => void quickJoin());

  const actionBar = el('div', { class: 'fr-bar' }, [
    roomDropdown.root,
    startButton,
    quickButton,
  ]);

  const statusNote = el('div', { class: 'mp-status', attrs: { 'role': 'status' } });
  const statusWrap = el('div', {}, [statusNote]);

  /* ---------- Panel teman ---------- */
  const tabs = el('div', { class: 'ftabs' });
  const list = el('div', { class: 'fr-list', attrs: { id: 'fr-list' } });
  const query = el('input', {
    attrs: { type: 'search', placeholder: 'Cari teman…', autocomplete: 'off', 'aria-label': 'Cari teman' },
  });
  const note = el('p', {
    class: 'fr-note',
    text: 'Pilih mata pelajaran, lalu undang teman. Tekan Mulai Pertandingan untuk mencari lawan random, atau Masuk Cepat untuk bergabung ke room publik.',
  });

  const panel = el('aside', { class: 'fr-panel' }, [
    tabs,
    list,
    el('label', { class: 'fr-search' }, [htmlBox(icon('search')), query]),
    note,
  ]);

  /* ---------- Timer & status ---------- */
  const cooldownRemaining = (): number =>
    Math.max(0, Math.ceil((cooldownUntil - Date.now()) / 1000));

  const paintStatus = (): void => {
    const opponent = opponentOf(match, user.id);
    let text = '';
    let warn = false;
    if (searching) {
      text = 'Mencari lawan dengan mata pelajaran dan mode yang cocok…';
    } else if (match && match.status === 'waiting') {
      if (opponent) {
        if (match.isOwner) {
          text = 'Lawan sudah masuk lobby. Tekan Mulai Pertandingan untuk memulai.';
        } else {
          text = 'Kamu sudah masuk lobby. Menunggu pemilik room memulai pertandingan.';
          warn = true;
        }
      } else if (match.kind === 'invite') {
        text = 'Menunggu teman menerima undangan…';
        warn = true;
      } else if (match.visibility === 'public') {
        text = 'Room publik terbuka. Pemain lain dapat bergabung lewat Masuk Cepat.';
      } else {
        text = 'Menunggu lawan bergabung…';
        warn = true;
      }
    } else if (match && (match.status === 'countdown' || match.status === 'active')) {
      text = 'Pertandingan dimulai. Bersiap…';
    } else if (!selectedSubject) {
      text = 'Pilih mata pelajaran terlebih dahulu.';
      warn = true;
    }

    if (!text) {
      statusNote.hidden = true;
      statusNote.replaceChildren();
      return;
    }
    statusNote.hidden = false;
    statusNote.className = `mp-status${warn ? ' mp-status--warn' : ''}`;
    const glyph = el('span');
    glyph.innerHTML = icon(searching ? 'search' : 'info');
    statusNote.replaceChildren(glyph, el('span', { text }));
  };

  const paintBar = (): void => {
    const hasSubject = selectedSubject !== null;
    const inLobby = match !== null && match.status === 'waiting';
    const opponent = opponentOf(match, user.id);
    const lockedLobby = inLobby && opponent !== null;
    const isOwner = match?.isOwner ?? false;
    const canStartLobby = inLobby && opponent !== null && isOwner && !busy && !searching;
    const canStartRandom = !match && hasSubject && !busy && !searching;

    startButton.disabled = !(canStartLobby || canStartRandom);
    startButton.innerHTML = `${art.swords ?? ''}Mulai Pertandingan`;
    startButton.setAttribute(
      'title',
      lockedLobby && !isOwner
        ? 'Penerima undangan menunggu pemilik room memulai pertandingan'
        : !hasSubject && !inLobby
          ? 'Pilih mata pelajaran dulu'
          : '',
    );

    quickButton.disabled = busy || searching || match !== null;
    roomDropdown.button.disabled = match !== null || searching;
    if (subjectDropdown) subjectDropdown.button.disabled = match !== null || searching;
    statusWrap.dataset.lobby = lockedLobby ? '1' : '';
    paintStatus();
  };

  const paintTabs = (): void => {
    const activeCount = friends.filter((friend) => friend.weeklyXp > 0).length;
    tabs.replaceChildren(
      ...[
        { label: `Teman Aktif (${activeCount})`, index: 0 },
        { label: `Semua Teman (${friends.length})`, index: 1 },
      ].map((entry) => {
        const button = el('button', {
          class: `ftab${activeTab === entry.index ? ' on' : ''}`,
          attrs: { type: 'button', 'aria-pressed': String(activeTab === entry.index) },
          text: entry.label,
        });
        button.addEventListener('click', () => {
          if (activeTab === entry.index) return;
          activeTab = entry.index;
          paintTabs();
          paintList();
        });
        return button;
      }),
    );
  };

  const inviteDisabledReason = (): string => {
    if (!selectedSubject) return 'Pilih mata pelajaran dulu';
    if (searching) return 'Sedang mencari lawan';
    if (busy) return 'Memproses…';
    if (match && match.status === 'waiting' && match.players.length >= 2) {
      return 'Lobby sudah berisi dua pemain';
    }
    if (match && match.status !== 'waiting') return 'Pertandingan sedang berjalan';
    const remaining = cooldownRemaining();
    if (remaining > 0) return `Tunggu ${remaining} detik`;
    return '';
  };

  const paintList = (): void => {
    const needle = query.value.trim().toLowerCase();
    const visible = friends
      .filter((friend) => activeTab === 1 || friend.weeklyXp > 0)
      .filter(
        (friend) =>
          !needle ||
          friend.username.toLowerCase().includes(needle) ||
          friend.displayName.toLowerCase().includes(needle),
      );

    if (visible.length === 0) {
      list.replaceChildren(
        el('p', {
          class: 'empty',
          text:
            friends.length === 0
              ? 'Belum ada teman. Follow pemain lain lewat halaman Teman untuk melihatnya di sini.'
              : 'Tidak ada teman yang cocok dengan pencarian ini.',
        }),
      );
      return;
    }

    const reason = inviteDisabledReason();
    const remaining = cooldownRemaining();

    list.replaceChildren(
      ...visible.map((friend) => {
        const name = friend.displayName || friend.username;
        const inviteButton = el('button', {
          class: 'inv ghost',
          attrs: {
            type: 'button',
            disabled: Boolean(reason),
            title: reason || `Undang ${name}`,
            'aria-label': reason ? `Undang ${name}: ${reason}` : `Undang ${name}`,
          },
          text: remaining > 0 && selectedSubject ? `${remaining}s` : 'Undang',
        });
        inviteButton.addEventListener('click', () => void sendInvite(friend));
        const row = el('div', { class: 'fr-row' }, [
          el('span', { class: 'pavw' }, [avatar(friend.avatarKey, 'xs', friend.avatarUrl)]),
          el('div', { class: 'fr-nm' }, [
            el('b', { text: name }),
            el('small', {
              class: friend.weeklyXp > 0 ? 'on' : 'off',
              attrs: {
                title:
                  friend.weeklyXp > 0
                    ? `${formatNumber(friend.weeklyXp)} XP minggu ini`
                    : 'Belum aktif minggu ini',
              },
            }, [
              el('i'),
              friend.weeklyXp > 0
                ? `${formatNumber(friend.weeklyXp)} XP minggu ini`
                : 'Belum aktif',
            ]),
          ]),
          inviteButton,
        ]);
        return row;
      }),
    );
  };

  query.addEventListener('input', paintList);

  const ensureCooldownTicker = (): void => {
    if (cooldownTimer) return;
    cooldownTimer = window.setInterval(() => {
      if (disposed) return;
      if (cooldownRemaining() <= 0) {
        window.clearInterval(cooldownTimer);
        cooldownTimer = 0;
      }
      paintList();
    }, 300);
  };

  /* ---------- Overlay pencarian & hitung mundur ---------- */
  const removeSearchOverlay = (): void => {
    searchOverlay?.remove();
    searchOverlay = null;
    searchText = null;
  };

  const showSearchOverlay = (): void => {
    removeSearchOverlay();
    searchText = el('p', { text: 'Mencari pemain Lentera yang sedang online…' });
    const cancel = el('button', { class: 'mp-btn mp-btn--danger', attrs: { type: 'button' } });
    cancel.innerHTML = `${icon('x')}<span>Batalkan Pencarian</span>`;
    cancel.addEventListener('click', () => void cancelQueue());
    const card = el('div', { class: 'mp-modal', attrs: { role: 'dialog', 'aria-label': 'Mencari lawan' } }, [
      el('div', { class: 'mp-spinner', attrs: { 'aria-hidden': 'true' } }),
      el('h2', { text: 'Mencari Lawan…' }),
      el('p', { text: `${selectedSubject?.name ?? ''} · ${DEFAULT_MODE} · 25 soal` }),
      searchText,
      cancel,
    ]);
    searchOverlay = el('div', { class: 'mp-overlay' }, [card]);
    content.append(searchOverlay);
  };

  const removeCountdownOverlay = (): void => {
    window.clearInterval(countdownTick);
    countdownOverlay?.remove();
    countdownOverlay = null;
  };

  const showCountdownOverlay = (activeMatch: MpMatch): void => {
    removeCountdownOverlay();
    const numberEl = el('div', { class: 'mp-countdown-num', text: '3' });
    const opponent = opponentOf(activeMatch, user.id);
    const card = el('div', { class: 'mp-modal', attrs: { role: 'dialog', 'aria-label': 'Hitung mundur pertandingan' } }, [
      el('p', { text: `${activeMatch.subjectName} · ${activeMatch.mode}` }),
      el('h2', { text: 'BERSIAP UNTUK PERMAINAN' }),
      numberEl,
      el('div', { class: 'mp-pill-row' }, [
        el('span', { class: 'mp-pill' }, [htmlBox(icon('users')), `Lawan: ${opponent?.displayName || opponent?.username || 'Pemain'}`]),
        el('span', { class: 'mp-pill' }, [htmlBox(icon('book')), '25 soal']),
      ]),
    ]);
    countdownOverlay = el('div', { class: 'mp-overlay' }, [card]);
    content.append(countdownOverlay);

    // Hitung sisa waktu dari jam server agar tidak terpengaruh selisih jam
    // perangkat; angka selalu mulai dari 3 lalu 2 dan 1.
    const endsMs = activeMatch.countdownEndsAt ? Date.parse(activeMatch.countdownEndsAt) : Number.NaN;
    const serverMs = activeMatch.serverNow ? Date.parse(activeMatch.serverNow) : Number.NaN;
    const remainingMs = Number.isFinite(endsMs)
      ? Number.isFinite(serverMs)
        ? Math.max(0, endsMs - serverMs)
        : Math.max(0, endsMs - Date.now())
      : 3000;
    const endsAt = Date.now() + remainingMs;
    numberEl.textContent = String(Math.max(1, Math.ceil(remainingMs / 1000)));

    const goToMatch = (): void => {
      removeCountdownOverlay();
      if (navigating || disposed) return;
      navigating = true;
      stopLobbyPoll();
      ctx.navigate(`/with-friends/play/${encodeURIComponent(activeMatch.id)}`);
    };

    const tick = (): void => {
      if (disposed) return;
      const leftMs = endsAt - Date.now();
      const seconds = Math.max(0, Math.ceil(leftMs / 1000));
      numberEl.textContent = String(seconds);
      if (leftMs <= 0) goToMatch();
    };
    tick();
    countdownTick = window.setInterval(tick, 100);
  };

  /* ---------- Lobby ---------- */
  const stopLobbyPoll = (): void => {
    window.clearInterval(lobbyTimer);
    lobbyTimer = 0;
  };

  const resetToSetup = (): void => {
    stopLobbyPoll();
    match = null;
    paintOpponent();
    paintBar();
    paintList();
  };

  const applyMatch = (next: MpMatch): void => {
    if (disposed || navigating) return;
    if (next.status === 'cancelled') {
      const wasInvite = match?.kind === 'invite';
      resetToSetup();
      if (wasInvite) showToast('Undangan kedaluwarsa atau dibatalkan.', 'default');
      return;
    }
    match = next;
    paintOpponent();
    paintBar();
    paintList();

    if (next.status === 'countdown') {
      showCountdownOverlay(next);
    } else if (next.status === 'active') {
      navigating = true;
      stopLobbyPoll();
      ctx.navigate(`/with-friends/play/${encodeURIComponent(next.id)}`);
    }
  };

  const enterLobby = async (matchId: string): Promise<void> => {
    stopLobbyPoll();
    try {
      const lobby = await multiplayerService.lobby(matchId);
      if (disposed) return;
      applyMatch(lobby);
      if (disposed || navigating || !match || match.status !== 'waiting') return;
      lobbyTimer = window.setInterval(() => {
        void (async () => {
          if (disposed || !match || navigating) return;
          try {
            const latest = await multiplayerService.lobby(match.id);
            if (!disposed) applyMatch(latest);
          } catch (error) {
            if (disposed) return;
            const message = error instanceof Error ? error.message : '';
            if (message.includes('tidak ditemukan') || message.includes('tidak terdaftar')) {
              resetToSetup();
              showToast('Lobby sudah tidak tersedia.', 'error');
            }
          }
        })();
      }, 1000);
    } catch (error) {
      if (disposed) return;
      resetToSetup();
      showToast(error instanceof Error ? error.message : 'Lobby gagal dimuat.', 'error');
    }
  };

  /* ---------- Undangan ---------- */
  const sendInvite = async (friend: FriendSummary): Promise<void> => {
    if (!selectedSubject) {
      showToast('Pilih mata pelajaran dulu.', 'error');
      return;
    }
    if (busy || cooldownRemaining() > 0) return;
    const name = friend.displayName || friend.username;
    busy = true;
    paintList();
    paintBar();
    try {
      const result = await multiplayerService.sendInvite(
        friend.userId,
        selectedSubject.id,
        DEFAULT_MODE,
        roomVisibility,
      );
      cooldownUntil = Date.now() + result.cooldownSeconds * 1000;
      ensureCooldownTicker();
      showToast(`Undangan terkirim ke ${name}. Menunggu jawaban.`, 'success');
      await enterLobby(result.matchId);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Undangan gagal dikirim.';
      showToast(message, 'error');
      if (message.toLowerCase().includes('tunggu 5 detik')) {
        cooldownUntil = Date.now() + 5000;
        ensureCooldownTicker();
      }
    } finally {
      busy = false;
      paintList();
      paintBar();
    }
  };

  /* ---------- Masuk Cepat ---------- */
  const quickJoin = async (): Promise<void> => {
    if (busy || searching || match) return;
    busy = true;
    paintBar();
    quickButton.disabled = true;
    try {
      const result = await multiplayerService.quickJoin();
      if (disposed) return;
      if (!result.found || !result.matchId) {
        showToast('Belum ada room public yang tersedia. Silakan coba lagi nanti.', 'default');
        return;
      }
      await enterLobby(result.matchId);
    } catch (error) {
      if (!disposed) {
        showToast(error instanceof Error ? error.message : 'Masuk Cepat gagal.', 'error');
      }
    } finally {
      busy = false;
      paintBar();
    }
  };

  /* ---------- Room publik tempat pemain lain bisa Masuk Cepat ---------- */
  const changeRoomForSubject = async (): Promise<void> => {
    if (disposed) return;
    if (match || searching) {
      // Di tengah lobby: mata pelajaran/room mengikuti lobby yang sudah ada.
      selectedSubject = match ? subjects.find((s) => s.id === match?.subjectId) ?? selectedSubject : selectedSubject;
      if (subjectDropdown) subjectDropdown.pick(selectedSubject?.name ?? 'Pilih Mapel');
      paintBar();
      return;
    }
    if (subjectDropdown) subjectDropdown.pick(selectedSubject?.name ?? 'Pilih Mapel');
    paintBar();
    paintList();
    if (!selectedSubject) return;
    busy = true;
    try {
      const matchId = await multiplayerService.openRoom(
        selectedSubject.id,
        DEFAULT_MODE,
        roomVisibility,
      );
      if (disposed) return;
      if (matchId) await enterLobby(matchId);
    } catch (error) {
      if (!disposed) {
        showToast(error instanceof Error ? error.message : 'Room gagal dibuka.', 'error');
      }
    } finally {
      busy = false;
      paintBar();
    }
  };

  /* ---------- Matchmaking random ---------- */
  const stopQueue = (): void => {
    window.clearInterval(queueTimer);
    queueTimer = 0;
    searching = false;
    removeSearchOverlay();
  };

  const cancelQueue = async (): Promise<void> => {
    if (!searching) return;
    stopQueue();
    paintBar();
    paintList();
    await multiplayerService.queueLeave();
    if (!disposed) showToast('Pencarian lawan dibatalkan.', 'default');
  };

  const tickQueue = async (): Promise<void> => {
    if (!searching || disposed || !selectedSubject) return;
    try {
      const result = await multiplayerService.queueTick(selectedSubject.id, DEFAULT_MODE);
      if (disposed || !searching) return;
      if (result.status === 'matched' && result.matchId) {
        stopQueue();
        paintBar();
        paintList();
        await enterLobby(result.matchId);
      } else if (searchText) {
        searchText.textContent =
          result.waitingCount && result.waitingCount > 1
            ? `${result.waitingCount} pemain sedang mencari lawan di ${selectedSubject.name}…`
            : `Mencari pemain Lentera yang sedang online di ${selectedSubject.name}…`;
      }
    } catch (error) {
      if (disposed) return;
      stopQueue();
      paintBar();
      paintList();
      showToast(error instanceof Error ? error.message : 'Pencarian lawan gagal.', 'error');
    }
  };

  const startQueue = async (): Promise<void> => {
    if (!selectedSubject) {
      showToast('Pilih mata pelajaran dulu.', 'error');
      return;
    }
    // Room tunggu milik sendiri tidak dipakai saat mencari lawan random.
    if (match && match.isOwner && match.status === 'waiting' && match.players.length < 2) {
      const roomId = match.id;
      match = null;
      await multiplayerService.leave(roomId);
      if (disposed) return;
      paintOpponent();
    }
    searching = true;
    paintBar();
    paintList();
    showSearchOverlay();
    await tickQueue();
    if (disposed || !searching) return;
    queueTimer = window.setInterval(() => void tickQueue(), 1300);
  };

  const onStart = async (): Promise<void> => {
    if (busy || searching) return;
    const opponent = opponentOf(match, user.id);
    if (match && match.status === 'waiting' && opponent) {
      if (!match.isOwner) return;
      busy = true;
      paintBar();
      try {
        const next = await multiplayerService.startMatch(match.id);
        if (disposed) return;
        busy = false;
        applyMatch(next);
      } catch (error) {
        if (!disposed) {
          showToast(error instanceof Error ? error.message : 'Pertandingan gagal dimulai.', 'error');
          busy = false;
          paintBar();
        }
      }
      return;
    }
    void startQueue();
  };
  startButton.addEventListener('click', () => void onStart());

  /* ---------- Konten ---------- */
  // Desain membungkus arena, bar aksi, dan panel dalam .fr-body: di desktop
  // `display:contents` (mengikuti grid .content.friends), di mobile menjadi
  // satu area gulir sendiri.
  const content = el('section', { class: 'content friends' }, [
    head,
    chips,
    el('div', { class: 'fr-body' }, [arena, actionBar, panel]),
    statusWrap,
  ]);

  renderAppLayout(ctx, { active: 'withFriends', title: 'With Friends', content });

  const paintLevel = (state: PlayerStoreState): void => {
    const data = state.data;
    levelSlot.textContent = data ? `Lv. ${data.level.level}` : 'Lv. —';
    levelPin.textContent = data ? String(data.level.level) : 'Lv';
  };
  paintLevel(playerStore.getState());
  ctx.onCleanup(playerStore.subscribe(paintLevel));
  void playerStore.load();

  paintOpponent();
  paintBar();
  paintTabs();
  paintList();

  ctx.onCleanup(() => {
    const wasSearching = searching;
    const waitingId = match && match.status === 'waiting' ? match.id : null;
    disposed = true;
    stopLobbyPoll();
    stopQueue();
    removeCountdownOverlay();
    window.clearInterval(cooldownTimer);
    document.removeEventListener('click', onDocumentClick);
    if (wasSearching) void multiplayerService.queueLeave();
    if (waitingId) void multiplayerService.leave(waitingId);
  });

  /* ---------- Muat data ---------- */
  void socialService
    .getFriends()
    .then((payload) => {
      if (disposed) return;
      friends = payload.friends;
      paintTabs();
      paintList();
    })
    .catch((error: unknown) => {
      if (disposed) return;
      list.replaceChildren(
        el('p', {
          class: 'empty',
          text: error instanceof Error ? error.message : 'Daftar teman gagal dimuat.',
        }),
      );
    });

  void multiplayerService
    .getSubjects()
    .then((items) => {
      if (disposed) return;
      subjects = items;
      const next = dropdown(
        `${art.bookblue ?? ''}<span data-val>Pilih Mapel</span>`,
        subjects.map((subject) => [subject.name] as [string]),
        {
          selected: subjects[0]?.name,
          onPick: (_value, index) => {
            const picked = subjects[index] ?? null;
            if (!picked || picked.id === selectedSubject?.id) return;
            selectedSubject = picked;
            void changeRoomForSubject();
          },
        },
      );
      subjectDropdown = next;
      subjectRoot.replaceWith(next.root);
      if (subjects.length > 0 && !selectedSubject) {
        selectedSubject = subjects[0]!;
        if (next.root.isConnected) next.pick(selectedSubject.name);
      }
      paintBar();
      paintList();
    })
    .catch((error: unknown) => {
      if (disposed) return;
      showToast(error instanceof Error ? error.message : 'Mapel gagal dimuat.', 'error');
    });

  // Pulihkan sesi: lanjut ke lobby/pertandingan yang masih valid tanpa duplikasi.
  void (async () => {
    try {
      const fromQuery = ctx.query.get('match');
      if (fromQuery) {
        await enterLobby(fromQuery);
        return;
      }
      const state = await multiplayerService.getState();
      if (disposed) return;
      if (state.inviteCooldownSeconds > 0) {
        cooldownUntil = Date.now() + state.inviteCooldownSeconds * 1000;
        ensureCooldownTicker();
        paintList();
      }
      if (state.match && state.match.status !== 'cancelled') {
        await enterLobby(state.match.id);
      }
    } catch {
      // Tanpa sesi tersimpan, halaman tetap siap untuk alur baru.
    }
  })();

  function onDocumentClick(event: MouseEvent): void {
    const target = event.target;
    if (!(target instanceof Element)) return;
    if (target.closest('.dk-ref .dd')) return;
    document.querySelectorAll<HTMLElement>('.dk-ref .dd.open').forEach((node) => {
      node.classList.remove('open');
      node.querySelector('.chip-btn')?.setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', onDocumentClick);
}

export { meta, render };
