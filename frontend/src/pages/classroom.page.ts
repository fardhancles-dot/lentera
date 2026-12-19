import type { PageModule } from '../app/router';
import { avatar } from '../components/avatar';
import { art, icon } from '../components/designArt';
import { renderAppLayout } from '../layouts/appLayout';
import { socialService } from '../services/social.service';
import type { FriendSummary } from '../types/social';
import { el, formatNumber } from '../utils/dom';

/**
 * Ruang Kelas — desain `Classroom.ts`. Sistem kelas (room, guru, kode room,
 * pembagian meja, undangan) belum ada di backend. Tampilan disalin apa adanya
 * dengan keadaan jujur: meja kosong, kode room "—", tombol aksi nonaktif.
 * Panel teman memakai data teman nyata dari sistem sosial yang sudah ada.
 */

const meta = { title: 'Ruang Kelas' };

const CR_PH =
  '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="18" r="8" fill="#b9c2d0"/><path d="M8 44c1-10 7-15 16-15s15 5 16 15z" fill="#b9c2d0"/></svg>';
const CR_PLANT =
  '<svg class="cr-plant" viewBox="0 0 60 92" aria-hidden="true"><g fill="#3fae1f" stroke="#2a8a14" stroke-width="2" stroke-linejoin="round"><path d="M30 62C14 54 8 36 16 20c12 6 18 22 14 42z"/><path d="M30 62C46 54 52 36 44 20 32 26 26 42 30 62z"/><path d="M30 64C24 46 28 26 30 8c4 18 8 38 0 56z"/></g><path d="M30 60C23 50 19 40 21 29" fill="none" stroke="#7fe04a" stroke-width="2" stroke-linecap="round"/><path d="M14 64h32l-4 24H18z" fill="#c9733a" stroke="#8a4a1a" stroke-width="2.5" stroke-linejoin="round"/><rect x="12" y="59" width="36" height="9" rx="3" fill="#dd8a4a" stroke="#8a4a1a" stroke-width="2.5"/></svg>';
const crPlant = (c: string) => CR_PLANT.replace('class="cr-plant"', `class="cr-plant ${c}"`);
const CR_WIN =
  '<svg class="cr-win" viewBox="0 0 54 130" aria-hidden="true"><rect x="2" y="2" width="50" height="126" rx="6" fill="#d9a05a" stroke="#8a5a20" stroke-width="3"/><rect x="9" y="9" width="36" height="52" rx="3" fill="#bfe6ff" stroke="#8a5a20" stroke-width="2"/><rect x="9" y="68" width="36" height="52" rx="3" fill="#bfe6ff" stroke="#8a5a20" stroke-width="2"/><path d="M14 54L38 16M14 112L38 74" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/></svg>';
const crWin = (c: string) => CR_WIN.replace('class="cr-win"', `class="cr-win ${c}"`);
const CR_SHELF =
  '<svg class="cr-shelf" viewBox="0 0 120 132" aria-hidden="true"><rect x="14" y="8" width="12" height="32" rx="2" fill="#e8483a" stroke="#8a2a1a" stroke-width="2"/><rect x="28" y="2" width="12" height="38" rx="2" fill="#2f8fe0" stroke="#1d5fa8" stroke-width="2"/><rect x="42" y="6" width="12" height="34" rx="2" fill="#ffd23f" stroke="#b8780a" stroke-width="2"/><rect x="56" y="10" width="12" height="30" rx="2" fill="#4cc22a" stroke="#2a8a14" stroke-width="2"/><rect x="74" y="12" width="28" height="28" rx="3" fill="#f0a914" stroke="#9a6406" stroke-width="2"/><rect x="6" y="40" width="108" height="88" rx="6" fill="#d9a05a" stroke="#8a5a20" stroke-width="3"/><rect x="13" y="47" width="94" height="33" rx="3" fill="#b9792f"/><rect x="13" y="86" width="94" height="35" rx="3" fill="#b9792f"/><rect x="22" y="53" width="30" height="22" rx="3" fill="#f2c24a" stroke="#9a6406" stroke-width="2"/><rect x="62" y="56" width="36" height="19" rx="3" fill="#e8b05a" stroke="#9a6406" stroke-width="2"/><rect x="20" y="94" width="34" height="22" rx="3" fill="#e8483a" stroke="#8a2a1a" stroke-width="2"/><rect x="64" y="98" width="32" height="18" rx="3" fill="#f2c24a" stroke="#9a6406" stroke-width="2"/></svg>';

function render(ctx: Parameters<PageModule['render']>[0]): void {
  let disposed = false;
  ctx.onCleanup(() => {
    disposed = true;
  });

  const head = el('header', { class: 'fr-head' }, [
    el('div', {}, [
      el('h1', { text: 'Ruang Kelas' }),
      el('p', { text: 'Belajar bersama, raih prestasi!' }),
    ]),
  ]);

  /* ---------- Chip guru, kode room, max siswa (belum ada sistem) ---------- */
  const teacher = el('div', { class: 'cr-chip cr-teacher' });
  teacher.innerHTML = `<span class="cr-ta"><span class="cr-tav">${CR_PH}</span>${art.crown}</span><span class="cr-tx"><b>Belum ada guru</b><small class="off"><i></i>Guru</small></span>${icon('chevron')}`;

  const roomChip = el('div', { class: 'cr-chip' });
  roomChip.innerHTML = `${art.key}<span class="cr-tx"><small>Kode Room</small><b>—</b></span><button class="cr-copy" type="button" disabled aria-label="Salin kode room (belum tersedia)">${icon('copy')}</button>`;

  const maxChip = el('div', { class: 'cr-chip' });
  maxChip.innerHTML = `${art.friends}<span class="cr-tx"><small>Max. Siswa</small><b>—</b></span>${icon('down')}`;

  const chips = el('div', { class: 'cr-chips' }, [teacher, roomChip, maxChip]);

  /* ---------- Ruang kelas (meja kosong, tanpa nama palsu) ---------- */
  const room = el('section', { class: 'cr-room' });
  const desks = Array.from({ length: 20 }, () => {
    const desk = el('div', { class: 'desk' });
    desk.innerHTML = `<span class="dk-av">${CR_PH}</span><span class="dk-ph">${CR_PH}</span><b class="dk-nm">Kosong</b><i class="dk-bar"></i>`;
    return desk;
  });
  room.innerHTML = `${CR_SHELF}${crPlant('p1')}${crPlant('p2')}${crPlant('p3')}${crPlant('p4')}${crPlant('p5')}${crWin('w1')}${crWin('w2')}<div class="cr-board">Belum ada sesi kelas</div>`;
  const deskWrap = el('div', { class: 'cr-desks' }, desks);
  room.append(deskWrap);

  /* ---------- Tombol aksi (nonaktif) ---------- */
  const action = (cls: string, ic: string, title: string, sub: string): HTMLButtonElement => {
    const button = el('button', {
      class: `cr-act ${cls}`,
      attrs: { type: 'button', disabled: true, title: 'Sistem Ruang Kelas belum tersedia' },
    });
    button.innerHTML = `${ic}<span><b>${title}</b><small>${sub}</small></span>${icon('chevron')}`;
    return button;
  };
  const bar = el('div', { class: 'cr-bar' }, [
    action('blue', icon('door'), 'Masuk Room', 'Gabung dengan kode'),
    action('green', icon('userplus'), 'Undang Teman', 'Ajak teman masuk kelas'),
    action('purple', icon('docedit'), 'Buat Soal', 'Buat dan simpan soal'),
    action('light', icon('db'), 'Bank Soal', 'Lihat soal tersimpan'),
    action('go', art.playg ?? '', 'Mulai', 'Mulai pembelajaran'),
  ]);

  /* ---------- Panel teman nyata ---------- */
  const tabs = el('div', { class: 'ftabs' });
  const list = el('div', { class: 'fr-list', attrs: { id: 'cr-list' } });
  const query = el('input', {
    attrs: { type: 'search', placeholder: 'Cari teman...', autocomplete: 'off', 'aria-label': 'Cari teman' },
  });
  const note = el('p', {
    class: 'fr-note',
    text: 'Room kelas, guru, dan undangan belum tersedia. Panel ini memakai daftar teman nyata dari akunmu.',
  });
  const panel = el('aside', { class: 'fr-panel' }, [
    tabs,
    list,
    el('label', { class: 'fr-search' }, [(() => { const s = el('span'); s.style.display = 'contents'; s.innerHTML = icon('search'); return s.firstElementChild as HTMLElement; })(), query]),
    note,
  ]);

  let friends: FriendSummary[] = [];
  let activeTab = 0;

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
              ? 'Belum ada teman. Tambahkan teman lewat halaman Teman.'
              : 'Tidak ada teman yang cocok dengan pencarian ini.',
        }),
      );
      return;
    }

    list.replaceChildren(
      ...visible.map((friend) => {
        const row = el('div', { class: 'fr-row' }, [
          el('span', { class: 'pavw' }, [avatar(friend.avatarKey, 'xs', friend.avatarUrl)]),
          el('div', { class: 'fr-nm' }, [
            el('b', { text: friend.displayName || friend.username }),
            el('small', {
              class: friend.weeklyXp > 0 ? 'on' : 'off',
              attrs: {
                title: friend.weeklyXp > 0 ? `${formatNumber(friend.weeklyXp)} XP minggu ini` : 'Belum aktif minggu ini',
              },
            }, [
              el('i'),
              friend.weeklyXp > 0 ? `${formatNumber(friend.weeklyXp)} XP minggu ini` : 'Belum aktif',
            ]),
          ]),
          el('button', {
            class: 'inv ghost',
            attrs: {
              type: 'button',
              disabled: true,
              title: 'Undangan kelas belum tersedia',
              'aria-label': `Undang ${friend.displayName || friend.username} (belum tersedia)`,
            },
            text: 'Undang',
          }),
        ]);
        return row;
      }),
    );
  };

  query.addEventListener('input', paintList);
  paintTabs();
  paintList();

  void socialService
    .getFriends()
    .then((payload) => {
      if (disposed) return;
      friends = payload.friends;
      paintTabs();
      paintList();
    })
    .catch(() => {
      if (disposed) return;
      list.replaceChildren(el('p', { class: 'empty', text: 'Daftar teman belum bisa dimuat.' }));
    });

  const body = el('div', { class: 'cr-body' }, [chips, room, bar, panel]);
  const content = el('section', { class: 'content classroom' }, [head, body]);
  renderAppLayout(ctx, { active: 'classroom', title: 'Ruang Kelas', content });
}

export { meta, render };
