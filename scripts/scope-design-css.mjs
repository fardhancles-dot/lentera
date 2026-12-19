// Scope salinan main.css desain baru ke `.dk-ref` agar tidak bentrok dengan stylesheet lama.
import fs from 'node:fs';

const src = fs.readFileSync('D:/asset lenteraa/lentera-sikiko/src/styles/main.css', 'utf8');

function splitSelectors(text) {
  const out = [];
  let cur = '';
  let depth = 0;
  let quote = null;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (quote) {
      cur += ch;
      if (ch === quote && text[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
    if (ch === '(' || ch === '[') depth += 1;
    if (ch === ')' || ch === ']') depth -= 1;
    if (ch === ',' && depth === 0) { out.push(cur); cur = ''; continue; }
    cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out;
}

function mapSelector(raw) {
  // Komentar di dalam prelude selectors dibuang agar tidak ikut ter-scope.
  let s = raw.replace(/\/\*[\s\S]*?\*\//g, '').trim();
  // Buang kurung tutup nyasar di sumber (main.css punya satu `}` berlebih setelah @media Guild).
  while (s.startsWith('}')) s = s.slice(1).trim();
  s = s.replace(/\s+/g, ' ').trim();
  if (!s) return null;
  if (s === ':root') return '.dk-ref';
  if (s === '*') return '.dk-ref, .dk-ref *';
  if (s === 'html' || s === 'body' || s === 'html,body' || s === 'html, body') return null;
  let mapped = null;
  if (/^body(?=[\[.:\s>+~]|$)/.test(s)) {
    mapped = '.dk-ref' + s.slice(4);
  } else if (/^html\s+body(?=[\[.:\s>+~]|$)/.test(s)) {
    mapped = '.dk-ref' + s.slice(9);
  } else if (s.startsWith('.drawer-open ')) {
    mapped = '.dk-ref.drawer-open ' + s.slice('.drawer-open '.length);
  } else if (/(^|[\s>+~,(])body(?=[\[.:\s>+~]|$)/.test(s)) {
    mapped = s.replace(/(^|[\s>+~,(])body(?=[\[.:\s>+~]|$)/g, '$1.dk-ref');
  } else {
    mapped = '.dk-ref ' + s;
  }
  return mapped;
}

function scopePrelude(prelude) {
  const list = splitSelectors(prelude).map(mapSelector).filter(Boolean);
  // dedupe consecutive duplicate produced by `*` map in a list
  return [...new Set(list)].join(', ');
}

function processBlock(css) {
  let out = '';
  let i = 0;
  while (i < css.length) {
    // copy whitespace / comments between rules
    const ws = css.slice(i).match(/^(\s+|\/\*[\s\S]*?\*\/)+/);
    if (ws) { out += ws[0]; i += ws[0].length; continue; }
    // find next '{' or ';' at top level (respect strings)
    let j = i;
    let quote = null;
    while (j < css.length) {
      const ch = css[j];
      if (quote) { if (ch === quote && css[j - 1] !== '\\') quote = null; j += 1; continue; }
      if (ch === '"' || ch === "'") { quote = ch; j += 1; continue; }
      if (ch === '{' || ch === ';') break;
      j += 1;
    }
    if (j >= css.length) { out += css.slice(i); break; }
    const prelude = css.slice(i, j).trim();
    if (css[j] === ';') { out += css.slice(i, j + 1); i = j + 1; continue; }
    // find matching '}'
    let depth = 0;
    let k = j;
    quote = null;
    while (k < css.length) {
      const ch = css[k];
      if (quote) { if (ch === quote && css[k - 1] !== '\\') quote = null; k += 1; continue; }
      if (ch === '"' || ch === "'") { quote = ch; k += 1; continue; }
      if (ch === '{') depth += 1;
      else if (ch === '}') { depth -= 1; if (depth === 0) break; }
      k += 1;
    }
    const body = css.slice(j + 1, k);
    if (prelude.startsWith('@')) {
      if (/^@(media|supports|layer)\b/.test(prelude)) {
        out += prelude + '{' + processBlock(body) + '}';
      } else {
        // keyframes, font-face, etc. biarkan apa adanya
        out += prelude + '{' + body + '}';
      }
    } else {
      const scoped = scopePrelude(prelude);
      if (scoped) out += scoped + '{' + body + '}';
    }
    i = k + 1;
  }
  return out;
}

const scoped = processBlock(src);
const header = `/*
 * SALINAN APA ADANYA dari folder desain:
 *   D:\\asset lenteraa\\lentera-sikiko\\src\\styles\\main.css
 * Satu-satunya perubahan: setiap selector diberi scope \`.dk-ref\` supaya tidak
 * bentrok dengan stylesheet lama, dan \`body[data-page=x]\` menjadi
 * \`.dk-ref[data-page=x]\`. Nilai, ukuran, warna, dan layout tidak diubah.
 */
`;
fs.writeFileSync('frontend/src/styles/design-reference.css', header + scoped);
const leftovers = [...scoped.matchAll(/(^|})\s*([^{}]*\bbody\b[^{}]*)\{/g)].map((m) => m[2].trim()).filter(Boolean);
console.log('written', header.length + scoped.length, 'bytes; rules', (scoped.match(/\{/g) || []).length);
console.log('selectors containing body left:', leftovers.slice(0, 10));
