/* DEMO desain rank (state lokal, tidak terhubung ke sistem rank/poin/matchmaking asli):
   Master = emblem + 5 bintang (emas/gelap, nilai 0-5), Legend = emblem megah + ikon bintang khusus ×jumlah. */
export type Kind = 'asli' | 'master' | 'legend';
export const demo = { kind: 'master' as Kind, stars: 3, legend: 100 };

/* gradien dipakai bersama (disematkan sekali di luar halaman agar tetap valid saat halaman lain disembunyikan) */
export const RankDefs = `<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>
<linearGradient id="g-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff6b8"/><stop offset=".45" stop-color="#ffd23f"/><stop offset="1" stop-color="#e08a08"/></linearGradient>
<linearGradient id="g-dark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4262"/><stop offset="1" stop-color="#17121f"/></linearGradient>
<linearGradient id="g-vio" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a66cf5"/><stop offset="1" stop-color="#4f26b8"/></linearGradient>
<linearGradient id="g-leg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e86af0"/><stop offset=".5" stop-color="#9a35d8"/><stop offset="1" stop-color="#4a168f"/></linearGradient>
<linearGradient id="g-ruby" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb0d4"/><stop offset=".55" stop-color="#ee3f86"/><stop offset="1" stop-color="#a8185a"/></linearGradient>
<linearGradient id="g-crim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8406e"/><stop offset="1" stop-color="#9a1c48"/></linearGradient>
<linearGradient id="g-rib" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9a5cf0"/><stop offset="1" stop-color="#6a38c8"/></linearGradient>
<radialGradient id="g-aura"><stop offset="0" stop-color="#ff9ae0" stop-opacity=".9"/><stop offset=".6" stop-color="#b24ee8" stop-opacity=".35"/><stop offset="1" stop-color="#b24ee8" stop-opacity="0"/></radialGradient>
</defs></svg>`;

/* ---------- bintang rank Master ---------- */
const SKP = 'M24 5L29.3 18.7L44 19.5L32.6 28.8L36.3 43L24 35L11.7 43L15.4 28.8L4 19.5L18.7 18.7Z';
export const starSvg = (on: boolean, pop = false) => `<svg class="sk ${on ? 'on' : 'off'}${pop ? ' pop' : ''}" viewBox="0 0 48 48" aria-hidden="true"><path d="${SKP}" fill="url(#${on ? 'g-gold' : 'g-dark'})" stroke="${on ? '#a8680a' : '#0f0b18'}" stroke-width="2.6" stroke-linejoin="round"/>${on
  ? '<path d="M24 9.5l3.8 8.6 9 1.3-6.4 6" fill="none" stroke="#fff7cf" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>'
  : '<path d="M24 11l3.6 8 8.4 1.2-6 5.6" fill="none" stroke="#5a5075" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" opacity=".6"/>'}</svg>`;
export const starsRow = (n: number, pop = -1, interactive = true) =>
  `<span class="sk-row" role="img" aria-label="${n} dari 5 bintang">${[0, 1, 2, 3, 4].map((i) => interactive
    ? `<button class="sk-b" data-star="${i}" tabindex="-1" aria-label="Bintang ${i + 1}">${starSvg(i < n, i === pop)}</button>`
    : `<span class="sk-b">${starSvg(i < n, i === pop)}</span>`).join('')}</span>`;

/* ---------- ikon bintang khusus Legend ---------- */
export const LGSTAR = `<svg class="lgs" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="url(#g-aura)"/><circle cx="32" cy="33" r="28" fill="none" stroke="#ffd23f" stroke-width="1.5" stroke-dasharray="2 4" opacity=".7"/><path d="M32 7L38.8 24.7L57.7 25.7L42.9 37.6L47.9 55.8L32 45.5L16.1 55.8L21.1 37.6L6.3 25.7L25.2 24.7Z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="2.4" stroke-linejoin="round"/><circle cx="32" cy="32" r="7" fill="url(#g-ruby)" stroke="#fff" stroke-width="1.6"/><circle cx="29.5" cy="29.5" r="2" fill="#fff" opacity=".85"/></svg>`;

/* ---------- emblem Master (perisai ungu bersayap emas) ---------- */
const MW = 'M78 112C60 76 30 66 4 52C8 88 22 116 46 130C34 132 22 130 10 124C24 154 50 170 82 168C72 174 60 178 48 178C72 200 104 198 120 176L112 120z';
const mWing = `<path d="${MW}" fill="url(#g-gold)" stroke="#b8780a" stroke-width="3" stroke-linejoin="round"/><path d="M20 70q30 18 56 46M24 110q30 14 54 40" fill="none" stroke="#fff" stroke-width="2.5" opacity=".5"/>`;
export const masterEmblem = () => `<svg class="emb" viewBox="0 0 300 272" role="img" aria-label="Rank Master">${mWing}<g transform="matrix(-1 0 0 1 300 0)">${mWing}</g>
<path d="M150 66L230 94V150C230 198 196 228 150 246C104 228 70 198 70 150V94Z" fill="#f5c542" stroke="#b8780a" stroke-width="4" stroke-linejoin="round"/>
<path d="M150 80L216 103V150C216 190 188 216 150 232C112 216 84 190 84 150V103Z" fill="url(#g-vio)"/><path d="M150 84L212 106V150C212 188 186 212 150 227" fill="none" stroke="#c9a6ff" stroke-width="2" opacity=".6"/>
<path d="M150 116L178 158L150 204L122 158Z" fill="#e6d4ff" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M122 158H178M150 116V204" stroke="#b894f5" stroke-width="1.5"/>
<path d="M116 74L122 40L137 56L150 30L163 56L178 40L184 74Z" fill="url(#g-gold)" stroke="#b8780a" stroke-width="3" stroke-linejoin="round"/><rect x="114" y="70" width="72" height="11" rx="4" fill="#f0a914" stroke="#b8780a" stroke-width="2.5"/>
<circle cx="122" cy="38" r="4" fill="#ffd23f" stroke="#b8780a"/><circle cx="150" cy="28" r="5" fill="#ffd23f" stroke="#b8780a"/><circle cx="178" cy="38" r="4" fill="#ffd23f" stroke="#b8780a"/><circle cx="150" cy="76" r="3.5" fill="#ef4b4b"/>
<path d="M26 226L66 216V256L26 262L42 242Z" fill="#5a2fa8" stroke="#3e1f80" stroke-width="2.5" stroke-linejoin="round"/><path d="M274 226L234 216V256L274 262L258 242Z" fill="#5a2fa8" stroke="#3e1f80" stroke-width="2.5" stroke-linejoin="round"/>
<path d="M54 214H246L238 254H62Z" fill="url(#g-rib)" stroke="#3e1f80" stroke-width="3" stroke-linejoin="round"/>
<text x="150" y="242" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="26" letter-spacing="2" fill="#fff" stroke="#3e1f80" stroke-width=".6">MASTER</text></svg>`;

/* ---------- emblem Legend (lebih tinggi, megah: mahkota menjulang, sayap besar, permata merah muda) ---------- */
const LW = 'M108 190C74 130 34 96 2 36C8 88 22 134 48 168C34 168 20 162 8 152C22 196 56 224 98 224C82 232 66 236 50 236C78 262 118 258 136 232L128 176z';
const lWing = `<path d="${LW}" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="3" stroke-linejoin="round"/><path d="M14 56q36 26 70 78M22 120q36 22 66 66M40 182q30 16 54 22" fill="none" stroke="#fff6c8" stroke-width="2.5" stroke-linecap="round" opacity=".6"/>`;
const lSpike = '<path d="M64 102L40 60L86 86z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="3" stroke-linejoin="round"/>';
export const legendEmblem = () => `<svg class="emb" viewBox="0 0 300 316" role="img" aria-label="Rank Legend">${lWing}<g transform="matrix(-1 0 0 1 300 0)">${lWing}</g>${lSpike}<g transform="matrix(-1 0 0 1 300 0)">${lSpike}</g>
<path d="M150 70L222 90L236 154C236 224 200 268 150 304C100 268 64 224 64 154L78 90Z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="4" stroke-linejoin="round"/>
<path d="M150 84L210 101L222 154C222 212 192 250 150 280C108 250 78 212 78 154L90 101Z" fill="url(#g-leg)"/><path d="M150 90L204 106L215 154C215 204 188 240 150 268" fill="none" stroke="#ffe0ff" stroke-width="2" opacity=".55"/>
<path d="M150 92V272M96 128Q150 152 204 128M92 170Q150 196 208 170" fill="none" stroke="#ffd23f" stroke-width="2" opacity=".45"/>
<path d="M150 120L186 164L150 224L114 164Z" fill="url(#g-ruby)" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M114 164H186M150 120V224M132 142L150 164L168 142" fill="none" stroke="#fff" stroke-width="1.6" opacity=".6"/>
<path d="M108 84L112 44L130 64L142 26L150 4L158 26L170 64L188 44L192 84Z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="3" stroke-linejoin="round"/><rect x="106" y="78" width="88" height="12" rx="5" fill="#f0a914" stroke="#9a5a08" stroke-width="2.5"/>
<circle cx="112" cy="40" r="4.5" fill="#ffd23f" stroke="#9a5a08"/><circle cx="150" cy="6" r="5" fill="#ffd23f" stroke="#9a5a08"/><circle cx="188" cy="40" r="4.5" fill="#ffd23f" stroke="#9a5a08"/><circle cx="150" cy="52" r="5.5" fill="url(#g-ruby)" stroke="#fff" stroke-width="1.2"/><circle cx="128" cy="71" r="3" fill="#cfeaff"/><circle cx="172" cy="71" r="3" fill="#cfeaff"/>
<path d="M22 262L72 250V298L22 306L44 280Z" fill="url(#g-crim)" stroke="#5a0f2c" stroke-width="3" stroke-linejoin="round"/><path d="M278 262L228 250V298L278 306L256 280Z" fill="url(#g-crim)" stroke="#5a0f2c" stroke-width="3" stroke-linejoin="round"/>
<path d="M66 246H234L224 304H76Z" fill="url(#g-crim)" stroke="#5a0f2c" stroke-width="3.5" stroke-linejoin="round"/><path d="M72 254H228" stroke="#ffd23f" stroke-width="2.5" opacity=".85"/>
<text x="150" y="288" text-anchor="middle" font-family="Nunito,sans-serif" font-weight="900" font-size="32" letter-spacing="2" fill="url(#g-gold)" stroke="#5a0f2c" stroke-width="1.2">LEGEND</text>
<path class="eb-sp" d="M262 120L265 129L274 132L265 135L262 144L259 135L250 132L259 129Z" fill="#fff6c8"/><path class="eb-sp s2" d="M36 110L38.5 117L45.5 119.5L38.5 122L36 129L33.5 122L26.5 119.5L33.5 117Z" fill="#ffd6f4"/><path class="eb-sp s3" d="M244 40L246 46L252 48L246 50L244 56L242 50L236 48L242 46Z" fill="#fff6c8"/></svg>`;

/* ---------- emblem + indikator kecil (Leaderboard) ---------- */
const MIW = 'M21 19C13 12 6 13 1 6c0 8 4 14 10 17-3 0-5-1-8-3 3 7 9 10 16 9z';
export const MINI_M = `<svg class="mi" viewBox="0 0 48 46" aria-hidden="true"><path d="${MIW}" fill="url(#g-gold)" stroke="#b8780a" stroke-width="1.3" stroke-linejoin="round"/><g transform="matrix(-1 0 0 1 48 0)"><path d="${MIW}" fill="url(#g-gold)" stroke="#b8780a" stroke-width="1.3" stroke-linejoin="round"/></g><path d="M24 11L38 16V26C38 34 32 40 24 44C16 40 10 34 10 26V16Z" fill="url(#g-vio)" stroke="#f5c542" stroke-width="3" stroke-linejoin="round"/><path d="M24 20L29 27L24 35L19 27Z" fill="#e6d4ff"/><path d="M18 13L19 5L22 9L24 2L26 9L29 5L30 13Z" fill="url(#g-gold)" stroke="#b8780a" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
const MLW = 'M20 26C10 16 4 14 0 4c1 10 4 17 10 21-3 0-5-1-8-3 3 8 10 12 17 11z';
export const MINI_L = `<svg class="mi" viewBox="0 0 48 56" aria-hidden="true"><path d="${MLW}" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="1.3" stroke-linejoin="round"/><g transform="matrix(-1 0 0 1 48 0)"><path d="${MLW}" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="1.3" stroke-linejoin="round"/></g><path d="M24 15L36 19L39 29C39 41 32 48 24 55C16 48 9 41 9 29L12 19Z" fill="url(#g-leg)" stroke="#f5c542" stroke-width="3" stroke-linejoin="round"/><path d="M24 25L31 32L24 44L17 32Z" fill="url(#g-ruby)" stroke="#fff" stroke-width="1"/><path d="M16 17L17 8L21 12L23 3L24 1L25 3L27 12L31 8L32 17Z" fill="url(#g-gold)" stroke="#9a5a08" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
/* sisi kanan kartu pemain di Leaderboard. kode: 'm0'..'m5' = Master dengan n bintang, 'l100' = Legend ×100 */
export const rankSide = (c: string) => c[0] === 'm'
  ? `${MINI_M}<span class="rs-stars">${[0, 1, 2, 3, 4].map((i) => starSvg(i < +c.slice(1))).join('')}</span>`
  : `${MINI_L}<span class="rs-leg">${LGSTAR}<b>×${c.slice(1)}</b></span>`;
export const demoKey = () => demo.kind === 'master' ? 'm' + demo.stars : demo.kind === 'legend' ? 'l' + demo.legend : '';

/* ---------- tampilan di halaman Ranked/Leaderboard + kontrol demo ---------- */
export const rankViews = (asli: string, interactive = true, aCls = 'rk-emb') => `<div class="rkv m"><div class="emb-w m">${masterEmblem()}</div><span class="js-stars" data-int="${interactive ? 1 : 0}">${starsRow(demo.stars, -1, interactive)}</span></div>
<div class="rkv l"><div class="emb-w l">${legendEmblem()}</div><div class="lg-ind">${LGSTAR}<b>×${demo.legend}</b></div></div>
<div class="rkv a"><div class="${aCls}">${asli}</div></div>`;
/* baris rank di kartu profil Ranked: Master = emblem + 5 bintang, Legend = emblem + ikon ×100, Asli = tampilan Bronze semula */
let asliRow = '';
export const rankRowHtml = (asli?: string) => {
  if (asli !== undefined) asliRow = asli;
  return demo.kind === 'master'
    ? `${MINI_M}<div><b>Master</b><span class="rr-stars">${[0, 1, 2, 3, 4].map((i) => starSvg(i < demo.stars)).join('')}</span></div>`
    : demo.kind === 'legend'
      ? `${MINI_L}<div><b>Legend</b><span class="rr-leg">${LGSTAR}<b>×${demo.legend}</b></span></div>`
      : asliRow;
};
export const demoControl = () => `<div class="rk-demo" data-kind="${demo.kind}" role="group" aria-label="Demo Rank"><span class="dm-l">Demo Rank</span>
 <span class="dm-seg">${(['asli', 'master', 'legend'] as Kind[]).map((k) => `<button data-rkkind="${k}"${k === demo.kind ? ' class="on"' : ''}>${k === 'asli' ? 'Asli' : k === 'master' ? 'Master' : 'Legend'}</button>`).join('')}</span>
 <span class="dm-step"><button data-rkstep="-1" aria-label="Kurangi bintang">−</button><b class="js-sn">${demo.stars}</b><small>/ 5</small><button data-rkstep="1" aria-label="Tambah bintang">+</button></span></div>`;

const listeners: (() => void)[] = [];
export const onDemo = (f: () => void) => { listeners.push(f); };
const renderDemo = (prev = -1) => {
  document.querySelectorAll<HTMLElement>('[data-rk]').forEach((e) => { e.dataset.kind = demo.kind; });
  document.querySelectorAll<HTMLElement>('.rk-demo').forEach((ctl) => {
    ctl.dataset.kind = demo.kind;
    ctl.querySelectorAll<HTMLElement>('[data-rkkind]').forEach((b) => b.classList.toggle('on', b.dataset.rkkind === demo.kind));
  });
  document.querySelectorAll<HTMLElement>('.js-stars').forEach((el) => {
    el.innerHTML = starsRow(demo.stars, prev >= 0 && demo.stars > prev ? demo.stars - 1 : -1, el.dataset.int === '1');
  });
  document.querySelectorAll('.js-sn').forEach((n) => { n.textContent = String(demo.stars); });
  const rr = document.getElementById('rk-rank');
  if (rr) rr.innerHTML = rankRowHtml();
  listeners.forEach((f) => f());
};
export const setKind = (k: Kind) => { demo.kind = k; renderDemo(); };
export const setStars = (n: number) => { const p = demo.stars; demo.stars = Math.max(0, Math.min(5, n)); renderDemo(p); };
export const stepStars = (d: number) => setStars(demo.stars + d);
export const pickStar = (i: number) => setStars(demo.stars === i + 1 ? i : i + 1);
