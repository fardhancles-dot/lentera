import type { PageModule } from '../app/router';
import { avatar } from '../components/avatar';
import { art, icon } from '../components/designArt';
import { renderAppLayout } from '../layouts/appLayout';
import { curriculumService } from '../services/curriculum.service';
import { socialService } from '../services/social.service';
import { playerStore, type PlayerStoreState } from '../stores/player.store';
import { sessionStore } from '../stores/session.store';
import type { FriendSummary } from '../types/social';
import { el, formatNumber } from '../utils/dom';

/**
 * Halaman With Friends — desain dari folder referensi (`Friends.ts`).
 *
 * Sistem pertandingan, undangan, dan matchmaking belum ada, jadi pilihan
 * mapel/room/mode hanya mengubah tampilan, tombol "Mulai Pertandingan" dan
 * "Undang" dinonaktifkan, dan daftar teman memakai data teman yang benar-benar
 * ada (bukan nama palsu).
 */

const meta = { title: 'With Friends' };

/** Pilihan mode dari desain; hanya pilihan tampilan sampai sistemnya dibuat. */
const MODES: [string, string][] = [
  ['Cepat', '5 soal'],
  ['Normal', '10 soal'],
  ['Panjang', '15 soal'],
  ['Maraton', '20 soal'],
  ['Ultra', '30 soal'],
];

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
}

interface Dropdown {
  root: HTMLElement;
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
    const selected = options.selected ? value === options.selected : index === 0;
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
    });
    return option;
  });

  menu.append(...optionButtons);
  root.append(menu);

  const toggle = () => {
    const open = !root.classList.contains('open');
    document.querySelectorAll<HTMLElement>('.dk-ref .dd.open').forEach((other) => {
      if (other !== root) other.classList.remove('open');
    });
    root.classList.toggle('open', open);
    button.setAttribute('aria-expanded', String(open));
  };

  button.addEventListener('click', toggle);

  return { root, pick: (value) => pickValue(value) };
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  let disposed = false;
  ctx.onCleanup(() => {
    disposed = true;
    document.removeEventListener('click', onDocumentClick);
  });

  const displayName = user.profile.display_name || user.profile.username;

  /* ---------- Header ---------- */
  const back = el('a', {
    class: 'fr-back',
    attrs: { href: '/app', 'aria-label': 'Kembali' },
  });
  back.innerHTML = icon('back');

  const head = el('header', { class: 'fr-head' }, [
    back,
    el('div', {}, [
      el('h1', { text: 'With Friends' }),
      el('p', { text: 'Ajak temanmu untuk bermain bersama!' }),
    ]),
  ]);

  /* ---------- Chip mode + mapel ---------- */
  const subjectDropdown = dropdown(`${art.bookblue ?? ''}<span data-val>Pilih Mapel</span>`, []);

  const chips = el('div', { class: 'fr-chips' }, [
    el('span', { class: 'chip on' }, [htmlBox(art.swords ?? ''), '1 vs 1']),
    subjectDropdown.root,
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

  const opponentMedal = el('div', { class: 'medal ghost' }, [
    el('span', { class: 'm-ring' }, [el('span', { class: 'm-in', html: SILHOUETTE })]),
  ]);

  const arena = el('section', { class: 'fr-arena' }, [
    el('div', { class: 'slot' }, [
      playerMedal,
      el('b', { class: 'nm', text: displayName }),
      levelSlot,
      htmlBox(podium('a')),
    ]),
    el('div', { class: 'vs' }, [el('b', { text: 'VS' })]),
    el('div', { class: 'slot' }, [
      opponentMedal,
      el('b', { class: 'nm', text: 'Pilih teman' }),
      htmlBox(podium('b')),
    ]),
  ]);

  /* ---------- Bar aksi ---------- */
  const roomDropdown = dropdown(
    `${icon('gear')}Pengaturan Room`,
    [
      ['Room Pribadi'],
      ['Room Publik'],
    ],
    { up: true, keepLabel: true },
  );

  const startButton = el('button', {
    class: 'go',
    attrs: {
      type: 'button',
      disabled: true,
      title: 'Pertandingan online belum tersedia',
      'aria-label': 'Mulai Pertandingan (belum tersedia)',
    },
  });
  startButton.innerHTML = `${art.swords ?? ''}Mulai Pertandingan`;

  const modeDropdown = dropdown(
    `<span class="md">${art.star ?? ''}<span><small>Mode Permainan</small><b><span data-val>Normal</span> <em data-sub>10 soal</em></b></span></span>`,
    MODES,
    { up: true, selected: 'Normal' },
  );

  const actionBar = el('div', { class: 'fr-bar' }, [
    roomDropdown.root,
    startButton,
    modeDropdown.root,
  ]);

  /* ---------- Panel teman ---------- */
  const tabs = el('div', { class: 'ftabs' });
  const list = el('div', { class: 'fr-list', attrs: { id: 'fr-list' } });
  const query = el('input', {
    attrs: { type: 'search', placeholder: 'Cari teman…', autocomplete: 'off', 'aria-label': 'Cari teman' },
  });

  const note = el('p', {
    class: 'fr-note',
    text: 'Undangan dan pertandingan online belum tersedia. Pilihan di atas hanya menyiapkan tampilan.',
  });

  const panel = el('aside', { class: 'fr-panel' }, [
    tabs,
    list,
    el('label', { class: 'fr-search' }, [htmlBox(icon('search')), query]),
    note,
  ]);

  /* ---------- Data teman nyata ---------- */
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
      .filter((friend) => activeTab === 0 || friend.weeklyXp > 0)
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
          text: friends.length === 0
            ? 'Belum ada teman. Follow pemain lain lewat halaman Teman untuk melihatnya di sini.'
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
              friend.weeklyXp > 0
                ? `${formatNumber(friend.weeklyXp)} XP minggu ini`
                : 'Belum aktif',
            ]),
          ]),
          el(
            'button',
            {
              class: 'inv ghost',
              attrs: {
                type: 'button',
                disabled: true,
                title: 'Undangan pertandingan belum tersedia',
                'aria-label': `Undang ${friend.displayName || friend.username} (belum tersedia)`,
              },
              text: 'Undang',
            },
          ),
        ]);
        return row;
      }),
    );
  };

  query.addEventListener('input', paintList);

  /* ---------- Konten ---------- */
  // Desain membungkus arena, bar aksi, dan panel dalam .fr-body: di desktop
  // `display:contents` (mengikuti grid .content.friends), di mobile menjadi
  // satu area gulir sendiri.
  const content = el('section', { class: 'content friends' }, [
    head,
    chips,
    el('div', { class: 'fr-body' }, [arena, actionBar, panel]),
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
    .catch((error: unknown) => {
      if (disposed) return;
      list.replaceChildren(
        el('p', {
          class: 'empty',
          text: error instanceof Error ? error.message : 'Daftar teman gagal dimuat.',
        }),
      );
    });

  void curriculumService
    .loadCatalog(user.id)
    .then((subjects) => {
      if (disposed || subjects.length === 0) return;
      const options = subjects.map((subject) => [subject.name] as [string]);
      subjectDropdown.root.replaceWith(
        dropdown(`${art.bookblue ?? ''}<span data-val>Pilih Mapel</span>`, options).root,
      );
    })
    .catch(() => undefined);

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
