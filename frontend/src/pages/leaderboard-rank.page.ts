import type { PageModule } from '../app/router';
import { avatar } from '../components/avatar';
import { art, icon } from '../components/designArt';
import { renderAppLayout } from '../layouts/appLayout';
import { sessionStore } from '../stores/session.store';
import { el } from '../utils/dom';

/**
 * Leaderboard Rank — desain dari folder referensi (`Leaderboard.ts`).
 *
 * Halaman ini hanya tampilan: tidak ada algoritma rank, poin rank, promosi,
 * atau degradasi. XP pemain tidak dipakai sebagai poin rank dan tidak ada nama
 * pemain palsu; papan hanya menampilkan baris pemain sendiri dengan poin "—".
 */

const meta = { title: 'Leaderboard' };

const LSTAR = 'M0-5l1.5 3.4 3.7.4-2.8 2.5.8 3.7L0 2.2-3.2 4l.8-3.7-2.8-2.5 3.7-.4z';

const WING = `<path d="M78 112C60 76 30 66 4 52C8 88 22 116 46 130C34 132 22 130 10 124C24 154 50 170 82 168C72 174 60 178 48 178C72 200 104 198 120 176L112 120z" fill="url(#wgID)" stroke="#b8780a" stroke-width="3" stroke-linejoin="round"/><path d="M20 70q30 18 56 46M24 110q30 14 54 40" fill="none" stroke="#fff" stroke-width="2.5" opacity=".5"/>`;

/** Emblem perisai bersayap emas + mahkota + pita nama liga, dari desain. */
function emblem(id: string, ribbon: boolean): string {
  return `<svg viewBox="0 0 300 ${ribbon ? 290 : 262}" aria-hidden="true"><defs>
<linearGradient id="wg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#eaa514"/></linearGradient>
<linearGradient id="sg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a66cf5"/><stop offset="1" stop-color="#5a2fc0"/></linearGradient>
<linearGradient id="rg${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a5cf0"/><stop offset="1" stop-color="#6a38c8"/></linearGradient></defs>
${WING.replaceAll('wgID', `wg${id}`)}<g transform="matrix(-1 0 0 1 300 0)">${WING.replaceAll('wgID', `wg${id}`)}</g>
<path d="M150 66L230 94V150C230 198 196 228 150 246C104 228 70 198 70 150V94Z" fill="#f5c542" stroke="#b8780a" stroke-width="4" stroke-linejoin="round"/>
<path d="M150 80L216 103V150C216 190 188 216 150 232C112 216 84 190 84 150V103Z" fill="url(#sg${id})"/><path d="M150 84L212 106V150C212 188 186 212 150 227" fill="none" stroke="#c9a6ff" stroke-width="2" opacity=".6"/>
<path d="M150 116L178 158L150 204L122 158Z" fill="#e6d4ff" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M122 158H178M150 116V204" stroke="#b894f5" stroke-width="1.5"/>
<path d="M116 74L122 40L137 56L150 30L163 56L178 40L184 74Z" fill="url(#wg${id})" stroke="#b8780a" stroke-width="3" stroke-linejoin="round"/><rect x="114" y="70" width="72" height="11" rx="4" fill="#f0a914" stroke="#b8780a" stroke-width="2.5"/>
<circle cx="122" cy="38" r="4" fill="#ffd23f" stroke="#b8780a"/><circle cx="150" cy="28" r="5" fill="#ffd23f" stroke="#b8780a"/><circle cx="178" cy="38" r="4" fill="#ffd23f" stroke="#b8780a"/><circle cx="150" cy="76" r="3.5" fill="#ef4b4b"/>
${
  ribbon
    ? `<path d="M26 232L66 222V258L26 262L42 246Z" fill="#5a2fa8" stroke="#3e1f80" stroke-width="2.5" stroke-linejoin="round"/><path d="M274 232L234 222V258L274 262L258 246Z" fill="#5a2fa8" stroke="#3e1f80" stroke-width="2.5" stroke-linejoin="round"/><path d="M54 220H246L238 258H62Z" fill="url(#rg${id})" stroke="#3e1f80" stroke-width="3" stroke-linejoin="round"/><text x="150" y="247" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="26" fill="#fff" stroke="#3e1f80" stroke-width=".6">Liga Master</text><path transform="translate(150 272) scale(2.2)" d="${LSTAR}" fill="#ffd23f" stroke="#b8780a" stroke-width=".6"/>`
    : ''
}</svg>`;
}

const PODIUM = `<svg class="lb-pod" viewBox="0 0 360 150" aria-hidden="true"><defs><radialGradient id="gpgLb"><stop offset="0" stop-color="#fff6c0"/><stop offset=".55" stop-color="#ffd23f"/><stop offset="1" stop-color="#f0a914" stop-opacity="0"/></radialGradient><linearGradient id="gpsLb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9d4e8"/><stop offset="1" stop-color="#9690b0"/></linearGradient></defs>
<ellipse cx="180" cy="104" rx="176" ry="38" fill="none" stroke="#f5c542" stroke-width="5" opacity=".8"/><ellipse cx="180" cy="104" rx="150" ry="30" fill="rgba(255,236,160,.35)"/>
<path d="M44 84v32a136 30 0 0 0 272 0V84z" fill="url(#gpsLb)"/><ellipse cx="180" cy="84" rx="136" ry="30" fill="#d3cee3"/>
<path d="M70 52v34a110 24 0 0 0 220 0V52z" fill="url(#gpsLb)"/><path d="M80 70h200M96 86h168" stroke="#8f8aa8" stroke-width="2" opacity=".4"/>
<ellipse cx="180" cy="52" rx="110" ry="24" fill="#e6e2f1"/><ellipse cx="180" cy="50" rx="92" ry="18" fill="url(#gpgLb)"/><ellipse cx="180" cy="50" rx="92" ry="18" fill="none" stroke="#fff3b0" stroke-width="4"/></svg>`;

function htmlBox(markup: string): HTMLSpanElement {
  const box = el('span');
  box.innerHTML = markup;
  return box;
}

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const user = sessionStore.getState().user;
  if (!user) return;

  const displayName = user.profile.display_name || user.profile.username;

  /* ---------- Header ---------- */
  const back = el('a', { class: 'fr-back', attrs: { href: '/app', 'aria-label': 'Kembali' } });
  back.innerHTML = icon('back');

  const head = el('header', { class: 'fr-head' }, [
    back,
    el('div', {}, [
      el('h1', { text: 'Leaderboard' }),
      el('p', { text: 'Bersaing dengan pemain terbaik di seluruh dunia!' }),
    ]),
  ]);

  /* ---------- Kartu kiri ---------- */
  const progressBar = el('i', { class: 'lb-bar' });
  const progressFill = el('u');
  progressFill.style.width = '0%';
  progressBar.append(progressFill);

  const giftButton = el('button', {
    class: 'lb-gift',
    attrs: {
      type: 'button',
      disabled: true,
      title: 'Hadiah liga belum tersedia',
      'aria-label': 'Hadiah Liga (belum tersedia)',
    },
  });
  giftButton.innerHTML = `${art.gift ?? ''}<b>Hadiah Liga</b>${icon('chevron')}`;

  const leftCard = el('section', { class: 'lb-card' }, [
    el('div', { class: 'lb-emb sm', html: emblem('a', true) }),
    el('div', { class: 'lb-cb' }, [
      el('small', { text: 'Poin Saat Ini' }),
      el('b', {}, [htmlBox(art.star ?? ''), '—']),
      el('hr'),
      el('small', { text: 'Menuju Liga Berikutnya' }),
      progressBar,
      el('span', { text: '— / —' }),
    ]),
    giftButton,
  ]);

  /* ---------- Panggung tengah ---------- */
  const bigProgress = el('i', { class: 'lb-bar big' });
  const bigFill = el('u');
  bigFill.style.width = '0%';
  bigProgress.append(bigFill, el('span', { text: '— / —' }));

  const target = el('span', { class: 'lb-tg' });
  target.innerHTML = `${icon('flag')}Target —`;

  const stage = el('div', { class: 'lb-stage' }, [
    el('i', { class: 'lb-glow' }),
    el('div', { class: 'lb-emb', html: emblem('b', true) }),
    el('div', { class: 'lb-prog' }, [bigProgress, target]),
    htmlBox(PODIUM),
  ]);

  /* ---------- Panel kanan ---------- */
  const scopeTabs: { label: string; icon?: string; art?: string }[] = [
    { label: 'Teman', icon: 'users' },
    { label: 'Indonesia' },
    { label: 'Global', art: 'globe2' },
  ];
  const tabs = el('div', { class: 'lb-tabs' });
  const list = el('div', { class: 'lb-list', attrs: { id: 'lb-list' } });

  let activeScope = 0;

  const ownRow = (): HTMLElement => {
    const row = el('div', { class: 'lb-row me' }, [
      el('span', { class: 'lb-rk' }, [el('b', { text: '—' })]),
      el('span', { class: 'lb-av' }, [avatar(user.profile.avatar_key, 'sm', user.profile.avatar_url)]),
      el('div', { class: 'lb-nm' }, [
        el('b', { text: 'Kamu' }),
        el('small', { text: `@${user.profile.username}` }),
      ]),
      el('span', { class: 'lb-pt' }, [htmlBox(art.star ?? ''), el('b', { text: '—' })]),
    ]);
    return row;
  };

  const paintList = (): void => {
    const scope =
      activeScope === 0 ? 'Papan peringkat teman' : activeScope === 1 ? 'Papan peringkat Indonesia' : 'Papan peringkat global';

    list.replaceChildren(
      ownRow(),
      el('p', {
        class: 'empty',
        text: `${scope} belum tersedia karena sistem ranking belum dibuat. Tidak ada nama pemain atau poin palsu yang ditampilkan di sini.`,
      }),
    );

    tabs.replaceChildren(
      ...scopeTabs.map((entry, index) => {
        const button = el('button', {
          class: `lb-tab${index === activeScope ? ' on' : ''}`,
          attrs: { type: 'button', 'aria-pressed': String(index === activeScope) },
        });
        if (entry.icon) button.append(htmlBox(icon(entry.icon)));
        if (entry.art) button.append(htmlBox(art[entry.art] ?? ''));
        button.append(document.createTextNode(entry.label));
        button.addEventListener('click', () => {
          if (activeScope === index) return;
          activeScope = index;
          paintList();
        });
        return button;
      }),
    );
  };

  const panel = el('aside', { class: 'lb-panel' }, [tabs, list]);

  const content = el('section', { class: 'content leaderboard' }, [
    head,
    el('div', { class: 'lb-body' }, [
      el('div', { class: 'lb-left' }, [leftCard]),
      el('section', { class: 'lb-center' }, [stage]),
      panel,
    ]),
    el('img', {
      class: 'lb-mascot-img',
      attrs: {
        src: `${import.meta.env.BASE_URL}assets/mascot/leaderboard-mascot.png`,
        alt: 'Maskot Lentera SiKiko bermahkota',
        draggable: 'false',
        loading: 'lazy',
        decoding: 'async',
      },
    }),
  ]);

  // Baris pemain sendiri tetap dipertahankan agar nama akun berasal dari sesi.
  void displayName;

  renderAppLayout(ctx, { active: 'leaderboard', title: 'Leaderboard', content });

  paintList();
}

export { meta, render };
