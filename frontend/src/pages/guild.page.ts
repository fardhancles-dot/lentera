import type { PageModule } from '../app/router';
import { art, icon } from '../components/designArt';
import { renderAppLayout } from '../layouts/appLayout';
import { el } from '../utils/dom';

/**
 * Guild — desain `Guild.ts` (Detail, Daftar Member, Tournament).
 * Sistem guild (gabung, anggota, obrolan, hadiah, tournament) belum ada di
 * backend. Struktur dan ilustrasi desain dipertahankan; data guild, anggota,
 * dan angka turnamen tidak dikarang.
 */

const meta = { title: 'Guild' };

const GD_LN =
  '<path d="M32 3v8" stroke="#9a5a08" stroke-width="3" stroke-linecap="round"/><path d="M20 22L26 10h12l6 12z" fill="url(#gd-gold)" stroke="#9a5a08" stroke-width="2.5" stroke-linejoin="round"/><path d="M18 24h28l3 34c0 9-9 15-17 15S15 67 15 58z" fill="#fff3b8" stroke="#9a5a08" stroke-width="3" stroke-linejoin="round"/><path d="M32 30c7 9 9 15 0 29-9-14-7-20 0-29z" fill="#ffb92e" stroke="#e0780a" stroke-width="1.5"/><path d="M32 40c3 4 4 7 0 13-4-6-3-9 0-13z" fill="#fff6c0"/><path d="M22 72h20l3 8H19z" fill="url(#gd-gold)" stroke="#9a5a08" stroke-width="2.5" stroke-linejoin="round"/>';
const GD_DEFS =
  '<svg class="gd-defs" width="0" height="0" aria-hidden="true" focusable="false"><defs><linearGradient id="gd-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6b8"/><stop offset=".45" stop-color="#ffd23f"/><stop offset="1" stop-color="#e08a08"/></linearGradient></defs></svg>';
const GD_LEAVES = Array.from({ length: 7 }, (_, i) => {
  const d = 100 + i * 12;
  const t = (d * Math.PI) / 180;
  const x = 100 + 70 * Math.cos(t);
  const y = 108 + 70 * Math.sin(t);
  const leaf = (cx: number, cy: number, a: number) =>
    `<ellipse cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" rx="11" ry="4.6" transform="rotate(${a.toFixed(0)} ${cx.toFixed(1)} ${cy.toFixed(1)})" fill="#7fe04a" stroke="#2a8a14" stroke-width="1.2"/>`;
  return leaf(x, y, d + 90) + leaf(200 - x, y, 180 - (d + 90));
}).join('');
const GD_EMB = `<svg class="gd-emb" viewBox="0 0 200 200" aria-hidden="true"><path d="M100 6L194 100L100 194L6 100Z" fill="rgba(16,80,30,.45)" stroke="url(#gd-gold)" stroke-width="5" stroke-linejoin="round"/><path d="M100 22L178 100L100 178L22 100Z" fill="none" stroke="#fff3a8" stroke-width="1.6" opacity=".6"/>${GD_LEAVES}<path d="M100 152C84 142 62 142 48 148V122C62 116 84 116 100 126C116 116 138 116 152 122V148C138 142 116 142 100 152Z" fill="#fffbe6" stroke="#9a5a08" stroke-width="3" stroke-linejoin="round"/><path d="M100 126V152" stroke="#c9b27a" stroke-width="2.5"/><g transform="translate(70 24) scale(.94)">${GD_LN}</g></svg>`;
const GD_SHIELD =
  '<svg class="gd-ls" viewBox="0 0 48 52" aria-hidden="true"><path d="M24 3l19 7v14c0 12-8 20-19 25C13 44 5 36 5 24V10z" fill="#fff" stroke="#9a5a08" stroke-width="3" stroke-linejoin="round"/><path d="M24 14c5 6 6 10 0 18-6-8-5-12 0-18z" fill="#4cc22a"/></svg>';
const GD_TIP =
  '<svg class="gd-tip" viewBox="0 0 200 40" aria-hidden="true"><path d="M8 6C40 6 62 30 100 34C138 30 160 6 192 6" fill="none" stroke="url(#gd-gold)" stroke-width="4" stroke-linecap="round"/><path d="M88 20L100 6L112 20L100 36Z" fill="#7fe04a" stroke="#f5c542" stroke-width="3" stroke-linejoin="round"/></svg>';
const GD_TICKET =
  '<svg class="art" viewBox="0 0 48 48" aria-hidden="true"><path d="M4 14h40v7a3 3 0 0 0 0 6v7H4v-7a3 3 0 0 0 0-6z" fill="url(#gd-gold)" stroke="#9a5a08" stroke-width="2.5" stroke-linejoin="round"/><path d="M30 14v20" stroke="#9a5a08" stroke-width="2" stroke-dasharray="3 3"/></svg>';
const GD_TAG =
  '<svg class="art" viewBox="0 0 48 48" aria-hidden="true"><path d="M8 8h18l16 16-14 14L8 22z" fill="url(#gd-gold)" stroke="#9a5a08" stroke-width="2.5" stroke-linejoin="round"/><circle cx="17" cy="17" r="3.4" fill="#fff6c0" stroke="#9a5a08" stroke-width="1.6"/></svg>';

function render(ctx: Parameters<PageModule['render']>[0]): void {
  const asset = (name: string) => `${import.meta.env.BASE_URL}assets/guild/${name}`;

  const head = el('header', { class: 'fr-head' });
  head.innerHTML = `<div><h1>Guild</h1><p>Belajar bersama guild-mu, kumpulkan hadiah bersama</p></div><div class="gd-hr"><span class="gd-tk">${GD_TICKET}<b>—</b></span><span class="gd-help" aria-hidden="true">?</span></div>`;

  const gd = el('div', { class: 'gd', attrs: { id: 'gd', 'data-view': 'd' } });

  const tab = (view: string, ic: string, label: string, on: boolean): HTMLButtonElement => {
    const button = el('button', {
      class: `gd-tab${on ? ' on' : ''}`,
      attrs: { type: 'button', 'data-gdv': view },
    });
    button.innerHTML = `${icon(ic)}<span>${label}</span>`;
    return button;
  };

  const rail = el('nav', { class: 'gd-rail', attrs: { 'aria-label': 'Menu guild' } });
  rail.innerHTML = GD_DEFS;
  rail.append(
    tab('d', 'users', 'DETAIL', true),
    tab('m', 'users', 'DAFTAR MEMBER', false),
    tab('t', 'trophy', 'TOURNAMENT', false),
  );
  const faint = el('span');
  faint.innerHTML = `<svg class="gd-faint" viewBox="0 0 64 84" aria-hidden="true">${GD_LN}</svg>`;
  rail.append(faint.firstElementChild as HTMLElement);
  const railButtons = el('div', { class: 'gd-rbt' });
  railButtons.innerHTML = `<a class="gd-sb" href="/shop">${icon('store')}<span>SHOP</span></a><a class="gd-sb" href="/leaderboard">${icon('trophy')}<span>LEADER BOARD</span></a>`;
  rail.append(railButtons);

  /* ---------- Detail ---------- */
  const detail = el('section', { class: 'gd-v d' });
  const detailInner = el('div', { class: 'gd-panel' });
  detailInner.innerHTML = `<div class="in"><div class="gd-pt"><span class="gd-cnt">${icon('user')}<span>— / —</span></span><button class="gd-edit" type="button" disabled aria-label="Ubah guild (belum tersedia)">${icon('pencil')}</button></div>${GD_EMB}<h2 class="gd-name">Belum ada guild</h2><div class="gd-lv">${GD_SHIELD}<b>LV.<em>—</em></b><span>— / —</span><i class="gd-bar2"><u style="width:0%"></u></i></div><div class="gd-id"><span>GUILD ID</span><b>—</b></div><hr><div class="gd-bx"><h3><i>i</i>SLOGAN</h3><p>Kamu belum bergabung<br>dengan guild mana pun.</p></div><div class="gd-bx tall"><h3>${icon('mega')}BERITA</h3><p>Belum ada pengumuman guild.</p></div>${GD_TIP}</div>`;
  const pw = el('div', { class: 'gd-pw' }, [detailInner]);
  const stage = el('div', { class: 'gd-stage' });
  stage.innerHTML = `<div class="gd-scene"><img class="gd-bg" src="${asset('guild-scene.jpg')}" alt="Kastil akademi Lentera" draggable="false"><div class="gd-side"><button type="button" disabled aria-label="Statistik">${icon('bars')}</button><button type="button" disabled aria-label="Catatan">${icon('clip2')}</button><button type="button" disabled aria-label="Hadiah">${icon('giftl')}</button></div><div class="gd-barz"><div><span class="gd-cap"><small>Kapten</small><span class="gd-cap-r"><span class="gd-cav">${icon('user')}</span>${icon('male')}<b>—</b><span class="gd-lvb">—</span></span></span></div><div><small>Guild<br>Goodies</small><span class="gd-dia">${icon('giftl')}</span></div><div><small>Sign In</small><span class="gd-dia">${icon('calchk')}</span></div></div></div><div class="gd-floor"><div class="gd-chat"><button type="button" disabled aria-label="Obrolan">${icon('chat')}</button><i></i><button type="button" disabled aria-label="Kirim pesan">${icon('send')}</button></div><button class="gd-add" type="button" disabled aria-label="Undang anggota">${icon('userplus')}</button></div>`;
  detail.append(pw, stage);

  /* ---------- Daftar Member ---------- */
  const members = el('section', { class: 'gd-v m' });
  members.innerHTML = `<div class="gd-ml"><div class="gd-mh"><span>MEMBER — / —</span><button class="gd-rec" type="button" disabled>${icon('userplus')}REKRUT »</button><span class="gd-on">ONLINE —</span></div><div class="gd-tbl"><div class="gd-th"><span>NICKNAME</span><span>GLORY</span><span>STATUS</span></div><div class="gd-rows"><p class="empty">Kamu belum tergabung dalam guild. Daftar anggota akan muncul di sini.</p></div></div><div class="gd-mt"><button type="button" disabled aria-label="Obrolan">${icon('chat')}</button><button type="button" disabled aria-label="Atur member">${icon('gear')}</button><button type="button" disabled aria-label="Pengumuman">${icon('mega')}</button><button type="button" disabled aria-label="Lainnya">${icon('chevron')}</button></div></div><div class="gd-mc"><img class="gd-bg" src="${asset('guild-scene.jpg')}" alt="" draggable="false"><span class="gd-mn" id="gd-mn">—</span><img class="gd-hero" src="${asset('../mascot/leaderboard-mascot.png')}" alt="Karakter guild" draggable="false"></div>`;

  /* ---------- Tournament ---------- */
  const tournament = el('section', { class: 'gd-v t' });
  tournament.innerHTML = `<div class="gd-tp"><div class="gd-tph"><b>Jumlah Dog Tag Periode Ini</b><i class="gd-q">?</i><button class="gd-tr" type="button" disabled aria-label="Peringkat guild">${icon('trophy')}</button></div><div class="gd-total">${GD_TAG}<b>—</b></div><div class="gd-track"><span class="gd-tl"><span>GUILD REWARD</span></span><div class="gd-steps">${[400, 800, 1250, 1800].map((s) => `<div class="gd-st"><span class="gd-ch">${art.chestg ?? ''}</span><i class="gd-nd"></i><span class="gd-n">${GD_TAG}${s}</span></div>`).join('')}</div><button class="gd-recv" type="button" disabled>Belum tersedia</button></div><div class="gd-pers-w"><div class="gd-pl"><b>Personal Reward</b><small>Jumlah Dog Tag Saya</small><span class="gd-mine">${GD_TAG}<b>×—</b></span></div><div class="gd-pers"><p class="empty">Turnamen guild belum tersedia.</p></div></div></div><div class="gd-tix"><button type="button" disabled aria-label="Hadiah">${icon('giftl')}</button><button type="button" disabled aria-label="Kalender">${icon('cal')}</button></div>`;

  const note = el('p', {
    class: 'fr-note gd-note',
    text: 'Sistem Guild (gabung, anggota, obrolan, hadiah, dan tournament) belum tersedia. Halaman ini adalah pratinjau desain.',
  });

  detailInner.querySelector('.in')?.append(note);

  gd.append(rail, detail, members, tournament);

  gd.addEventListener('click', (event) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const button = target.closest<HTMLElement>('[data-gdv]');
    if (!button) return;
    const view = button.dataset.gdv ?? 'd';
    gd.dataset.view = view;
    for (const item of gd.querySelectorAll<HTMLElement>('.gd-tab')) {
      item.classList.toggle('on', item === button);
    }
  });

  const content = el('section', { class: 'content guild' }, [head, gd]);
  renderAppLayout(ctx, { active: 'guild', title: 'Guild', content });
}

export { meta, render };
