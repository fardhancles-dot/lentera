/** Maskot Lentera SiKiko. Buku menghadap karakter (kita melihat sampul belakangnya), kertas putih terlihat di sisi atas. */
const S = 'stroke="#3a9a1c" stroke-width="3"';
/* tangan bulat tanpa jari: menggenggam tepi sampul, dengan bayangan kontak di atas sampul agar tidak menyatu */
const ARM = `<path d="M84 232Q26 226 38 264" fill="none" stroke="#3a9a1c" stroke-width="35" stroke-linecap="round"/><path d="M84 232Q26 226 38 264" fill="none" stroke="#5ccf2b" stroke-width="29" stroke-linecap="round"/><path d="M74 228Q38 228 34 254" fill="none" stroke="#a4f06f" stroke-width="5" stroke-linecap="round" opacity=".5"/>`;
const HAND = `<ellipse cx="48" cy="266" rx="26" ry="25" fill="#8a5a05" opacity=".3"/><ellipse cx="46" cy="262" rx="25" ry="24" fill="url(#mb)" ${S}/><ellipse cx="38" cy="251" rx="7" ry="4.5" transform="rotate(-30 38 251)" fill="#fff" opacity=".35"/>`;
/* Tumpukan dua buku (agak miring) yang diduduki karakter lalu terbang */
const BOOK = (x: number, y: number, w: number, c: string, d: string, r: number) =>
  `<g transform="rotate(${r} 150 ${y + 11})"><rect x="${x}" y="${y}" width="${w}" height="23" rx="6" fill="${c}" stroke="${d}" stroke-width="2.5"/><rect x="${x + 15}" y="${y + 5}" width="${w - 22}" height="12" rx="3" fill="#fff6dc" stroke="#dccb9d" stroke-width="1.5"/><path d="M${x + 22} ${y + 11}h${w - 36}" stroke="#e7d9b3" stroke-width="1.5"/><rect x="${x}" y="${y}" width="15" height="23" rx="6" fill="${d}" opacity=".55"/><path d="M${x + 7} ${y + 4}v15" stroke="#ffd34d" stroke-width="2.5" stroke-linecap="round"/></g>`;
const STACK = `<g class="m-stack">${BOOK(38, 322, 224, '#2f8fe0', '#1d5fa8', 1.5)}${BOOK(58, 299, 186, '#f08a3c', '#b9561a', -3.5)}</g>`;
/* daun kecil terbawa angin */
const LEAVES = [[46, 326, 'l1', '#6ed03a'], [70, 350, 'l2', '#9be85e'], [30, 302, 'l3', '#6ed03a'], [252, 330, 'l4', '#9be85e'], [268, 352, 'l5', '#6ed03a']]
  .map(([x, y, c, f]) => `<g class="lf ${c}"><path transform="translate(${x} ${y})" d="M0 0C3-7 12-8 17-3C13 4 5 6 0 0z" fill="${f}" stroke="#3a9a1c" stroke-width="1"/><path transform="translate(${x} ${y})" d="M2 0Q9-3 15-3" fill="none" stroke="#3a9a1c" stroke-width=".8"/></g>`).join('');

/* Halaman membalik: tepi atas halaman berputar di sekitar punggung buku sambil melengkung, tinggi puncak tidak melewati batas buku */
const PG = [[248, 208, 200, 212], [240, 206, 196, 201], [210, 206, 180, 199], [152, 208, 150, 198], [92, 206, 122, 199], [60, 206, 104, 201], [52, 208, 100, 212]];
const pd = (p: number[]) => `M150 224Q${p[2]} ${p[3]} ${p[0]} ${p[1]}L${p[0]} ${p[1] + 70}L150 296z`;
const OFF = [0, 0.9, 1.9, 3.15, 4.4, 5.4, 6.3];
const T: [number, number][] = [[0, 0]];
[6, 17, 28, 88].forEach((s) => { OFF.forEach((o, i) => T.push([(s + o) / 100, i])); T.push([(s + 6.5) / 100, 0]); });
T.push([1, 0]);
const PV = T.map(([, i]) => pd(PG[i])).join(';');
const PK = T.map(([t]) => +t.toFixed(4)).join(';');

/* Varian Toko: peti emas terbuka berisi tumpukan koin + koin besar yang bersinar */
const STAR = 'M0-5l1.5 3.4 3.7.4-2.8 2.5.8 3.7L0 2.2-3.2 4l.8-3.7-2.8-2.5 3.7-.4z';
const COIN = (x: number, y: number, s: number, t: number) =>
  `<g transform="translate(${x} ${y}) rotate(${t}) scale(${s})"><ellipse rx="15" ry="12" fill="url(#cg)" stroke="#c98a0a" stroke-width="2"/><ellipse rx="9.5" ry="7.5" fill="none" stroke="#e39f0d" stroke-width="1.5"/><path d="${STAR}" transform="scale(.8)" fill="#fff3a8"/></g>`;
const PILE = [[88, 246, 1, -12], [212, 246, 1, 10], [116, 238, 1, 6], [184, 238, 1, -8], [140, 222, .92, -10], [162, 224, .92, 12], [150, 214, .85, 0], [74, 256, .95, 8], [226, 256, .95, -8], [128, 244, 1, -4], [172, 244, 1, 5], [100, 254, 1, 14], [200, 254, 1, -14], [150, 252, 1.05, 3]]
  .sort((a, b) => a[1] - b[1]).map(([x, y, s, t]) => COIN(x, y, s, t)).join('');
const SPK = [[110, 226, 's1'], [192, 232, 's2'], [150, 204, 's3'], [24, 166, 's2'], [72, 164, 's4'], [20, 206, 's3'], [76, 198, 's1']]
  .map(([x, y, c]) => `<g transform="translate(${x} ${y})"><path class="sp ${c}" d="M0-9L2.2-2.2 9 0 2.2 2.2 0 9-2.2 2.2-9 0-2.2-2.2z" fill="#fff"/></g>`).join('');
const CHEST = `<g class="sh-chest">
  <path d="M62 258L80 212H220L238 258z" fill="url(#cb)" stroke="#9a6406" stroke-width="3" stroke-linejoin="round"/>
  <path d="M74 254L90 222H210L226 254z" fill="#8a4a08" stroke="#ffe27a" stroke-width="2" stroke-opacity=".7"/>
  <g class="sh-pile">${PILE}</g>
  <path d="M60 262h180l-4 36a8 8 0 0 1-8 7H72a8 8 0 0 1-8-7z" fill="url(#cb)" stroke="#9a6406" stroke-width="3" stroke-linejoin="round"/>
  <rect x="92" y="270" width="14" height="33" fill="#c98a0a" opacity=".8"/><rect x="194" y="270" width="14" height="33" fill="#c98a0a" opacity=".8"/>
  <rect x="56" y="254" width="188" height="14" rx="5" fill="#ffe27a" stroke="#9a6406" stroke-width="3"/>
  <rect x="136" y="266" width="28" height="26" rx="5" fill="#fff0a8" stroke="#9a6406" stroke-width="2.5"/><circle cx="150" cy="277" r="3.5" fill="#9a6406"/><path d="M150 279v8" stroke="#9a6406" stroke-width="3" stroke-linecap="round"/>
  <path d="M70 276h14M216 276h14" stroke="#fff3a8" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  <g class="hd-l">${HAND}</g>${SPK}
  <g transform="translate(44 184)"><g class="sh-coin"><circle r="46" fill="url(#cgl)" class="sh-glow"/>
   <g class="sh-spin"><circle r="25" fill="url(#cg)" stroke="#c98a0a" stroke-width="3"/><circle r="18" fill="none" stroke="#e39f0d" stroke-width="2.5"/><path d="${STAR}" transform="scale(2.3)" fill="#fff3a8" stroke="#e39f0d" stroke-width=".5"/>
    <clipPath id="cc"><circle r="25"/></clipPath><g clip-path="url(#cc)"><g transform="rotate(25)"><rect class="sh-shine" x="-9" y="-40" width="10" height="80" fill="#fff" opacity=".75"/></g></g></g></g></g>
 </g>`;

/* Varian Misi: memegang tiang bendera emas yang berkibar ke arah angin */
const FA = 'M30 60C12 52-8 70-50 58L-46 112C-8 124 12 106 34 118z';
const FB = 'M30 60C12 72-8 50-50 62L-46 108C-8 100 12 124 34 118z';
const SPL = 'calcMode="spline" keyTimes="0;.5;1" keySplines=".4 0 .6 1;.4 0 .6 1"';
const FLAG = `<g class="fl-pole">
  <path d="M46 270L28 36" stroke="#9a6406" stroke-width="9" stroke-linecap="round"/><path d="M46 270L28 36" stroke="#ffd34d" stroke-width="5" stroke-linecap="round"/>
  <circle cx="27" cy="32" r="9" fill="url(#cg)" stroke="#9a6406" stroke-width="2.5"/>
  <path d="${FA}" fill="url(#fg)" stroke="#c98a0a" stroke-width="2.5" stroke-linejoin="round"><animate attributeName="d" dur="1.8s" repeatCount="indefinite" ${SPL} values="${FA};${FB};${FA}"/></path>
  <g><path d="${STAR}" transform="translate(-6 88) scale(2.6)" fill="#fff6c0" stroke="#e09a0c" stroke-width=".6" stroke-linejoin="round"/><animateTransform attributeName="transform" type="translate" dur="1.8s" repeatCount="indefinite" ${SPL} values="0 0;0 -5;0 0"/></g>
  <g class="hd-l">${HAND}</g></g>`;

/* Varian Profil: melambai dengan tangan terangkat, tanpa tumpukan buku/efek terbang */
const WARM = `<g class="wv"><path d="M84 236Q34 226 22 128" fill="none" stroke="#3a9a1c" stroke-width="35" stroke-linecap="round"/><path d="M84 236Q34 226 22 128" fill="none" stroke="#5ccf2b" stroke-width="29" stroke-linecap="round"/><path d="M76 226Q40 218 30 140" fill="none" stroke="#a4f06f" stroke-width="5" stroke-linecap="round" opacity=".5"/></g>`;
const WHAND = `<g class="wv"><g transform="translate(-26 -136)">${HAND.replace(/<ellipse cx="48"[^>]*\/>/, '')}</g></g>`;

/* Varian Tas: tangan kanan (sisi kanan layar) terangkat setinggi dagu, kepala miring */
const PARM = `<g transform="matrix(-1 0 0 1 300 0)"><g class="wv"><path d="M84 236Q38 238 26 170" fill="none" stroke="#3a9a1c" stroke-width="35" stroke-linecap="round"/><path d="M84 236Q38 238 26 170" fill="none" stroke="#5ccf2b" stroke-width="29" stroke-linecap="round"/><path d="M76 228Q44 228 34 180" fill="none" stroke="#a4f06f" stroke-width="5" stroke-linecap="round" opacity=".5"/></g></g>`;
const PHAND = `<g transform="matrix(-1 0 0 1 300 0)"><g class="wv"><g transform="translate(-20 -92)">${HAND.replace(/<ellipse cx="48"[^>]*\/>/, '')}</g></g></g>`;

/* Varian Leaderboard: mahkota emas, mata kanan berkedip, tinju terangkat, kilau emas */
const CROWN = `<path d="M120 44L124 14L138 28L150 8L162 28L176 14L180 44z" fill="url(#cg)" stroke="#c98a0a" stroke-width="2.5" stroke-linejoin="round"/><rect x="119" y="38" width="62" height="10" rx="4" fill="#f0a914" stroke="#c98a0a" stroke-width="2"/><circle cx="124" cy="13" r="3.5" fill="#ffd23f" stroke="#c98a0a"/><circle cx="150" cy="7" r="4" fill="#ffd23f" stroke="#c98a0a"/><circle cx="176" cy="13" r="3.5" fill="#ffd23f" stroke="#c98a0a"/><circle cx="150" cy="43" r="3" fill="#ef4b4b"/><circle cx="133" cy="43" r="2.4" fill="#4aa8f5"/><circle cx="167" cy="43" r="2.4" fill="#4aa8f5"/>`;
const SPG = [[22, 150, 's1'], [282, 92, 's2'], [270, 222, 's3'], [40, 60, 's4']].map(([x, y, c]) => `<g transform="translate(${x} ${y})"><path class="sp ${c}" d="M0-10L2.4-2.4 10 0 2.4 2.4 0 10-2.4 2.4-10 0-2.4-2.4z" fill="#ffd54a"/></g>`).join('');

const base = (pr: boolean, sh = false, fg = false, wv: boolean | 'peek' | 'cheer' = false) => `
<div class="mascot${pr ? ' practice' : ''}${sh ? ' shop' : ''}${fg ? ' flag' : ''}${wv ? ' wave' : ''}${wv === 'peek' ? ' peek' : ''}${wv === 'cheer' ? ' cheer' : ''}" role="img" aria-label="Maskot Lentera SiKiko${sh ? ' memegang peti emas' : fg ? ' memegang bendera' : wv ? ' melambai' : ' membaca buku'}"><svg viewBox="0 0 300 376">
<defs>
<linearGradient id="fg" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#f29a14"/><stop offset="1" stop-color="#ffd650"/></linearGradient>
<radialGradient id="cg" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff2a0"/><stop offset=".5" stop-color="#ffd23f"/><stop offset="1" stop-color="#eaa514"/></radialGradient>
<linearGradient id="cb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe27a"/><stop offset="1" stop-color="#e8a010"/></linearGradient>
<radialGradient id="cgl"><stop offset="0" stop-color="#fff6b0" stop-opacity=".95"/><stop offset=".5" stop-color="#ffd23f" stop-opacity=".45"/><stop offset="1" stop-color="#ffd23f" stop-opacity="0"/></radialGradient>
<radialGradient id="sh"><stop offset="0" stop-color="#1c4a14" stop-opacity=".38"/><stop offset="1" stop-color="#1c4a14" stop-opacity="0"/></radialGradient>
<linearGradient id="mb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fe24a"/><stop offset="1" stop-color="#3fae1f"/></linearGradient>
<radialGradient id="mh" cx=".35" cy=".28" r=".85"><stop offset="0" stop-color="#b4f57d"/><stop offset=".55" stop-color="#63d22d"/><stop offset="1" stop-color="#3ca51d"/></radialGradient>
<linearGradient id="mf" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#e6f5da"/></linearGradient>
<linearGradient id="mc" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffe064"/><stop offset="1" stop-color="#f0a914"/></linearGradient>
<linearGradient id="mp" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#f3f3ea"/></linearGradient>
<radialGradient id="gl"><stop offset="0" stop-color="#fff7b0" stop-opacity=".95"/><stop offset="1" stop-color="#fff7b0" stop-opacity="0"/></radialGradient>
</defs>
${wv ? '' : `<g class="m-shadow"><ellipse cx="150" cy="362" rx="102" ry="12" fill="url(#sh)"/></g>
<g class="m-wind"><path d="M-6 318q22-9 46 0"/><path class="w2" d="M4 342q26-8 54 0"/><path class="w3" d="M264 332q20-8 40 0"/></g>
<g class="m-leaves">${LEAVES}</g>`}
<g class="m-body">
${wv ? '' : STACK}
 <g class="m-book">${wv ? (wv === 'peek' || wv === 'cheer' ? PARM : WARM) : `<g class="arm-l">${ARM}</g>`}</g><g class="m-arm"><g class="arm-r"><g transform="matrix(-1 0 0 1 300 0)">${ARM}</g></g></g>
 <ellipse cx="150" cy="248" rx="98" ry="58" fill="url(#mb)" ${S}/>${fg ? '<ellipse cx="150" cy="264" rx="46" ry="32" fill="#e8f9b8" opacity=".55"/>' : ''}${wv ? '<ellipse cx="150" cy="240" rx="54" ry="30" fill="#f3ec94"/>' : ''}
 <g class="m-head">
  <circle cx="70" cy="52" r="34" fill="url(#mh)" ${S}/><circle cx="230" cy="52" r="34" fill="url(#mh)" ${S}/>
  <circle cx="70" cy="52" r="18" fill="#c6f59b"/><circle cx="230" cy="52" r="18" fill="#c6f59b"/>
  <ellipse cx="150" cy="122" rx="114" ry="92" fill="url(#mh)" ${S}/>
  <ellipse cx="96" cy="64" rx="30" ry="10" transform="rotate(-28 96 64)" fill="#fff" opacity=".35"/>
  <ellipse cx="44" cy="126" rx="9" ry="14" fill="#2f9a14" opacity=".28"/><ellipse cx="256" cy="126" rx="9" ry="14" fill="#2f9a14" opacity=".28"/>
  <ellipse cx="150" cy="130" rx="86" ry="66" fill="url(#mf)" stroke="#d3ecc0" stroke-width="3"/>
  <g class="m-gaze"><g class="m-blink">
   <ellipse cx="118" cy="120" rx="13" ry="19" fill="#1d1840"/>${wv === 'cheer' ? '<path d="M168 124q14-17 28 0" fill="none" stroke="#1d1840" stroke-width="5" stroke-linecap="round"/>' : '<ellipse cx="182" cy="120" rx="13" ry="19" fill="#1d1840"/>'}
   <circle cx="123" cy="112" r="5.5" fill="#fff"/><circle cx="113" cy="128" r="2.5" fill="#fff"/>
   ${wv === 'cheer' ? '' : '<circle cx="187" cy="112" r="5.5" fill="#fff"/><circle cx="177" cy="128" r="2.5" fill="#fff"/>'}</g></g>
  <ellipse cx="94" cy="150" rx="15" ry="9" fill="#ff9fb4" opacity=".8"/><ellipse cx="206" cy="150" rx="15" ry="9" fill="#ff9fb4" opacity=".8"/>
  ${wv === 'cheer' ? CROWN : ''}${wv === 'peek' ? '<path d="M100 97q14-13 29-2M171 95q15-11 29 2" fill="none" stroke="#1d1840" stroke-width="3.5" stroke-linecap="round"/>' : ''}<path class="m-smile" d="${pr ? 'M130 147q20 18 40 0' : 'M137 150q13 11 26 0'}" fill="none" stroke="#1d1840" stroke-width="4.5" stroke-linecap="round"/>
  <g class="m-grin"><path d="M130 143q20 42 40 0z" fill="#d92f4b"/><ellipse cx="150" cy="157" rx="8" ry="5" fill="#ff8fa6"/></g>
 </g>
 <ellipse cx="150" cy="204" rx="92" ry="34" fill="url(#gl)"/>
 ${sh ? CHEST : fg ? FLAG : wv ? (wv === 'peek' || wv === 'cheer' ? PHAND : WHAND) : `<g class="m-book">
  <path class="bk-sl" d="M52 208L150 224V240L46 224z" fill="url(#mp)" stroke="#d6d9c6" stroke-width="2"/>
  <path class="bk-sr" d="M248 208L150 224V240L254 224z" fill="url(#mp)" stroke="#d6d9c6" stroke-width="2"/>
  ${pr ? '' : `<path class="m-page" d="${pd(PG[0])}" fill="url(#mp)" stroke="#d3d6c2" stroke-width="2"><animate attributeName="d" dur="18s" repeatCount="indefinite" values="${PV}" keyTimes="${PK}"/></path>
  <ellipse cx="150" cy="229" rx="4" ry="13" fill="#7d846a" opacity=".28"/>`}
  <path class="bk-th" d="M46 282L150 298L254 282V289L150 305L46 289z" fill="#b8790a"/>${pr ? '<path class="bk-th2" d="M98 298H202V305H98z" fill="#b8790a"/>' : ''}
  <path class="bk-cl" d="M46 224L150 240V298L46 282z" fill="url(#mc)" stroke="#c98a0a" stroke-width="3" stroke-linejoin="round"/>
  <path class="bk-cr" d="M254 224L150 240V298L254 282z" fill="url(#mc)" stroke="#c98a0a" stroke-width="3" stroke-linejoin="round"/>
  <path class="bk-fi" d="M60 238l76 13M240 238l-76 13" stroke="#fff3a0" stroke-width="3" stroke-linecap="round" opacity=".6"/>
  <path class="bk-fi" d="M150 240V298" stroke="#c98a0a" stroke-width="5" stroke-linecap="round"/>
  <path d="M150 242L155 255.1L169 255.8L158.1 264.6L161.8 278.2L150 270.5L138.2 278.2L141.9 264.6L131 255.8L145 255.1z" fill="#fff6c0" stroke="#e09a0c" stroke-width="2.5" stroke-linejoin="round"/>
  <g class="hd-l">${HAND}</g>
 </g>`}
 <g class="m-arm"><g class="hd-r"><g transform="matrix(-1 0 0 1 300 0)">${HAND}</g></g></g>
${wv === 'cheer' ? SPG : ''}</g></svg></div>`;
/* varian Latihan/Toko memakai id gradien sendiri agar tidak bentrok dengan maskot Beranda */
export const Mascot = (v: boolean | 'shop' | 'flag' | 'wave' | 'peek' | 'cheer' = false) => {
  const p = v === 'shop' ? 's' : v === 'flag' ? 'f' : v === 'wave' ? 'w' : v === 'peek' ? 'k' : v === 'cheer' ? 'c' : v ? 'p' : '';
  const html = base(v === true, v === 'shop', v === 'flag', v === 'wave' ? true : v === 'peek' ? 'peek' : v === 'cheer' ? 'cheer' : false);
  return p ? html.replace(/id="(\w+)"/g, `id="${p}$1"`).replace(/url\(#(\w+)\)/g, `url(#${p}$1)`) : html;
};

export const face = () => `<svg class="face" viewBox="0 0 100 100" aria-hidden="true"><circle cx="26" cy="22" r="12" fill="#5fd135"/><circle cx="74" cy="22" r="12" fill="#5fd135"/><ellipse cx="50" cy="55" rx="40" ry="36" fill="#5fd135"/><ellipse cx="50" cy="58" rx="29" ry="24" fill="#fff"/><ellipse cx="40" cy="55" rx="4.5" ry="6" fill="#1d1840"/><ellipse cx="60" cy="55" rx="4.5" ry="6" fill="#1d1840"/><ellipse cx="33" cy="65" rx="5" ry="3" fill="#ff9db3"/><ellipse cx="67" cy="65" rx="5" ry="3" fill="#ff9db3"/><path d="M44 66q6 6 12 0" fill="none" stroke="#1d1840" stroke-width="2.5" stroke-linecap="round"/></svg>`;
