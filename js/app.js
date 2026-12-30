// Daily Quran. Plain JavaScript, no build step, no tracking. Saved data stays in localStorage.
import { pageHub, pageSet, pageHadith, pageBook, pageChapter, pageTopics, pageTopic, hadithRow } from './library.js';
import { pageSunnah, pageAct, sunnahToday } from './sunnah.js';
import { pageCalendar, hijriLink, soonCard } from './calendar.js';
import { pageLoved, lovedCard } from './loved.js';
import { pageLearn, pageSection } from './salah.js';
import { readable } from './translit.js';
import { pageInstall, installCard, installed, keepFresh } from './install.js';
import { pageMemorise, pagePractice, leavePractice, dueCount } from './memorise.js';

const KEY = 'daily-quran';
const $ = (s) => document.querySelector(s);
const app = $('#app');

/* ---------- small helpers ---------- */
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value') el.value = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  el.append(...kids.flat(9).filter((k) => k != null && k !== false));
  return el;
}
const ICONS = {
  today: '<circle cx="12" cy="13" r="4"/><path d="M12 4v2M4.5 7.5 6 9M19.500 7.500 18 9M3 20h18M3 14h1.500M19.500 14H21"/>',
  book: '<path d="M12 6c-2.500-1.500-5.500-2-9-2v14c3.500 0 6.500.5 9 2 2.500-1.500 5.500-2 9-2V4c-3.500 0-6.500.5-9 2zM12 6v14"/>',
  beads: '<circle cx="12" cy="4.500" r="2"/><circle cx="18" cy="8" r="2"/><circle cx="18" cy="15" r="2"/><circle cx="12" cy="18.500" r="2"/><circle cx="6" cy="15" r="2"/><circle cx="6" cy="8" r="2"/>',
  mark: '<path d="M6 4h12v16l-6-4-6 4z"/>',
  play: '<path d="M8 5.500v13l10.500-6.500z"/>', pause: '<path d="M8.500 6v12M15.500 6v12"/>',
  gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  back: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', up: '<path d="M6 15l6-6 6 6"/>', down: '<path d="M6 9l6 6 6-6"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>', check: '<path d="M5 12.500l5 5 9-11"/>', more: '<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3"/>',
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
  tag: '<path d="M4 4h8l8 8-8 8-8-8z"/><path d="M8.500 8.500h.01" stroke-width="3"/>', quote: '<path d="M5 4h14v12h-8l-4 4v-4H5zM9 8.500h6M9 12h4"/>',
  eye: '<path d="M3 12s3.500-6 9-6 9 6 9 6-3.500 6-9 6-9-6-9-6z"/><circle cx="12" cy="12" r="2.500"/>',
  calendar: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M8.500 3v4M15.500 3v4"/>',
  heart: '<path d="M12 20S4 15 4 9a4.200 4.200 0 0 1 8-2 4.200 4.200 0 0 1 8 2c0 6-8 11-8 11z"/>',
  phone: '<rect x="7" y="3" width="10" height="18" rx="2.500"/><path d="M12 7.500v6M9.500 11l2.500 2.500 2.500-2.500M11 18h2"/>', moon: '<path d="M19 14.500A8 8 0 0 1 9.500 5 8 8 0 1 0 19 14.500z"/>',
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
};
function icon(name) {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = ICONS[name];
  return s;
}
const iconBtn = (name, label, onclick, extra = {}) => h('button', { type: 'button', class: 'icon', 'aria-label': label, onclick, ...extra }, icon(name));
const btn = (label, onclick, cls = 'btn') => h('button', { type: 'button', class: cls, onclick }, label);

let toastTimer;
function toast(text, action, fn) {
  const t = $('#toast');
  t.replaceChildren(h('span', { class: 'grow' }, text), action ? h('button', { type: 'button', onclick: () => { t.hidden = true; fn(); } }, action) : '');
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, action ? 8000 : 3500);
}

/* ---------- the time of day: Lagos, or wherever the phone is ---------- */
const MORNING = 4 * 60, EVENING = 15 * 60 + 30;
const zone = () => (S?.here ? undefined : 'Africa/Lagos');
function local(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: zone(), year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: p.hour * 60 + +p.minute };
}
// After midnight still belongs to the evening that began the day before.
function session() {
  const now = local();
  const period = now.min >= MORNING && now.min < EVENING ? 'm' : 'e';
  const day = now.min < MORNING ? local(new Date(Date.now() - 86400000)).date : now.date;
  return { period, day, date: now.date };
}

/* ---------- saved state ---------- */
const DEFAULTS = { v: 2, theme: 'auto', ar: 32, en: 18, translit: true, keep: true, bookmarks: [], last: null, daily: { s: 1, a: 1, done: null }, adhkar: null, counts: { day: '', m: {}, e: {} }, backup: null, hadith: [], place: null, memo: [], figure: 'w', learn: {}, juz: {}, habits: [], loved: [], did: { day: '', ids: [] }, moon: 0, here: false, noinstall: false };
const clone = (x) => JSON.parse(JSON.stringify(x));
let surahs = [];
const isRef = (r) => r && Number.isInteger(r.s) && Number.isInteger(r.a) && r.s >= 1 && r.s <= 114 && r.a >= 1 && r.a <= surahs[r.s - 1][4];
const isDate = (d) => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d);
const clamp = (n, lo, hi, d) => (Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n))) : d);
const str = (x, max = 6000) => (typeof x === 'string' ? x.slice(0, max) : undefined);

// Everything read from storage or an imported file passes through here.
function sanitise(x) {
  const o = clone(DEFAULTS);
  if (!x || typeof x !== 'object') return o;
  if (['auto', 'light', 'dark'].includes(x.theme)) o.theme = x.theme;
  o.ar = clamp(x.ar, 24, 56, 32); o.en = clamp(x.en, 16, 28, 18);
  o.translit = x.translit !== false; o.keep = x.v >= 2 ? x.keep !== false : true; // on by default since version 2
  if (Array.isArray(x.bookmarks)) {
    const seen = new Set();
    for (const b of x.bookmarks) if (isRef(b) && !seen.has(b.s + ':' + b.a)) { seen.add(b.s + ':' + b.a); o.bookmarks.push({ s: b.s, a: b.a }); }
  }
  if (isRef(x.last)) { o.last = { s: x.last.s, a: x.last.a }; if (Number.isInteger(x.last.j) && x.last.j >= 1 && x.last.j <= 30) o.last.j = x.last.j; }
  if (x.juz && typeof x.juz === 'object') for (let j = 1; j <= 30; j++) if (isDate(x.juz[j])) o.juz[j] = x.juz[j];
  if (isRef(x.daily)) o.daily = { s: x.daily.s, a: x.daily.a, done: isDate(x.daily.done) ? x.daily.done : null };
  if (Array.isArray(x.adhkar)) {
    const ids = new Set(); o.adhkar = [];
    for (const i of x.adhkar) {
      if (!i || typeof i.id !== 'string' || !/^[\w:-]{1,40}$/.test(i.id) || ids.has(i.id)) continue;
      if (!base[i.id] && !(str(i.ar) || str(i.title))) continue;
      ids.add(i.id);
      const n = { id: i.id, when: ['m', 'e', 'b'].includes(i.when) ? i.when : 'b' };
      for (const f of FIELDS) if (str(i[f]) !== undefined) n[f] = str(i[f]);
      if (i.count === null) n.count = null; else if (Number.isFinite(i.count)) n.count = clamp(i.count, 1, 100000, 1);
      if (!base[i.id] && n.count === undefined) n.count = null;
      o.adhkar.push(n);
    }
  }
  if (x.counts && isDate(x.counts.day)) {
    o.counts.day = x.counts.day;
    for (const p of ['m', 'e']) for (const [k, v] of Object.entries(x.counts[p] || {})) if (Number.isFinite(v)) o.counts[p][k] = clamp(v, 0, 1e6, 0);
  }
  if (isDate(x.backup)) o.backup = x.backup;
  const spot = (z) => z && typeof z.b === 'string' && /^[a-z]{2,20}$/.test(z.b) && Number.isInteger(z.c) && z.c > 0 && z.c < 200 && Number.isInteger(z.i) && z.i >= 0 && z.i < 2000;
  if (Array.isArray(x.hadith)) for (const z of x.hadith.slice(0, 2000)) if (spot(z) && !o.hadith.some((y) => y.b === z.b && y.c === z.c && y.i === z.i)) o.hadith.push({ b: z.b, c: z.c, i: z.i, r: str(z.r, 40) || '', t: str(z.t, 200) || '' });
  if (spot(x.place)) o.place = { b: x.place.b, c: x.place.c, i: x.place.i };
  if (Array.isArray(x.memo)) for (const z of x.memo.slice(0, 500)) if (isRef(z) && isRef({ s: z.s, a: z.b }) && z.b >= z.a && !o.memo.some((y) => y.s === z.s && y.a === z.a && y.b === z.b)) o.memo.push({ s: z.s, a: z.a, b: z.b, n: clamp(z.n, 0, 6, 0), next: isDate(z.next) ? z.next : null, last: isDate(z.last) ? z.last : null, p: (Array.isArray(z.p) ? z.p : []).filter((n) => Number.isInteger(n) && n >= 0 && n <= 100).slice(-8) });
  if (Array.isArray(x.habits)) for (const z of x.habits.slice(0, 100)) {
    if (!z || typeof z.id !== 'string' || !/^[\w-]{1,40}$/.test(z.id) || o.habits.some((y) => y.id === z.id)) continue;
    const a = library.sunnah.find((y) => y.id === z.id);
    if (!a && !(z.id.startsWith('own-') && str(z.title, 80))) continue;
    const n = { id: z.id, time: /^([01]\d|2[0-3]):[0-5]\d$/.test(z.time) ? z.time : a?.time || '08:00' };
    if (!a?.hijri) { n.days = [...new Set(Array.isArray(z.days) ? z.days : [])].filter((d) => Number.isInteger(d) && d >= 0 && d < 7).sort(); if (!n.days.length) n.days = a ? [...a.days] : [0, 1, 2, 3, 4, 5, 6]; }
    if (!a) n.title = str(z.title, 80);
    o.habits.push(n);
  }
  if (x.did && isDate(x.did.day) && Array.isArray(x.did.ids)) o.did = { day: x.did.day, ids: x.did.ids.filter((k) => typeof k === 'string').slice(0, 200) };
  if (Array.isArray(x.loved)) for (const z of x.loved.slice(0, 30)) if (z && str(z.n, 60)?.trim()) o.loved.push({ n: str(z.n, 60).trim(), g: z.g === 'm' ? 'm' : 'f' });
  if ([-1, 0, 1].includes(x.moon)) o.moon = x.moon;
  if (x.figure === 'm') o.figure = 'm';
  o.here = x.here === true; o.noinstall = x.noinstall === true;
  if (x.learn && typeof x.learn === 'object') for (const k of ['ready', 'wudu', 'adhan', 'prayer', 'count', 'after']) if (Number.isInteger(x.learn[k])) o.learn[k] = clamp(x.learn[k], 0, 40, 0);
  return o;
}
let S;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Your phone would not save that. Storage may be full or blocked.'); }
}

/* ---------- Quran and adhkar data ---------- */
const FIELDS = ['title', 'ar', 'translit', 'meaning', 'source'];
let Q = [], E = [], L = [], searchText = [], base = {}, original = [], pool = [], meta = {};
let juz = []; // [surah, verse] where each of the 30 parts begins
let library = { sets: [], occasions: [], themes: [], salah: [], sunnah: [], loved: null, calendar: [], audio: { notes: {}, clips: {} } };
const basmalaOf = (s, a) => (a === 1 && s !== 1 && s !== 9 ? Q[s][a].split(' ').slice(0, 4).join(' ') : '');
const arabic = (s, a) => (basmalaOf(s, a) ? Q[s][a].split(' ').slice(4).join(' ') : Q[s][a]);
function parseVerses(text) {
  const out = [];
  for (const line of text.split('\n')) {
    const m = /^\uFEFF?(\d+)\|(\d+)\|(.*?)\r?$/.exec(line);
    if (m) (out[+m[1]] ||= [])[+m[2]] = m[3];
  }
  return out;
}
async function get(url, type) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url);
  return r[type]();
}
async function loadData() {
  const [su, ar, en, ad, se, sets, themes, salah, jz, sunnah, tl, loved, clips, calendar] = await Promise.all([get('data/surahs.json', 'json'), get('data/quran-uthmani.txt', 'text'), get('data/quran-en.json', 'json'), get('data/adhkar.json', 'json'), get('data/quran-search.txt', 'text'), get('data/sets.json', 'json'), get('data/themes.json', 'json'), get('data/salah.json', 'json'), get('data/juz.json', 'json'), get('data/sunnah.json', 'json'), get('data/quran-translit.txt', 'text'), get('data/loved.json', 'json'), get('data/audio.json', 'json'), get('data/calendar.json', 'json')]);
  juz = jz;
  surahs = su; Q = parseVerses(ar); L = parseVerses(tl); E = [null, ...en.surahs.map((s) => [null, ...s])];
  meta = en; pool = ad.pool; original = ad.mine;
  library = { ...sets, themes, salah, sunnah, loved, audio: clips, calendar };
  // Every dhikr on the site can be added to her set, so all of them are known by id.
  const all = [...sets.occasions.flatMap((g) => g.sets), ...sets.sets].flatMap((x) => [...(x.items || []), ...(x.evening || [])]);
  base = Object.fromEntries([...all, ...pool, ...original].map((d) => [d.id, d]));
  searchText = parseVerses(se);
  // Refuse to show an incomplete Quran.
  let n = 0;
  surahs.forEach((c, i) => { for (let a = 1; a <= c[4]; a++) if (Q[i + 1]?.[a] && E[i + 1]?.[a]?.[0]) n++; });
  if (surahs.length !== 114 || n !== 6236) throw new Error('incomplete');
}
const name = (s) => surahs[s - 1][1];
const num = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]);
const href = (s, a) => `#/quran/${s}${a ? '/' + a : ''}`;

// Pause marks and the verse number stay on the same line as the word before them. The letters are untouched.
function arabicText(s, a) {
  const words = arabic(s, a).match(/\S+(?: [\u06D6-\u06ED]+(?= |$))*/g), out = [];
  words.forEach((w, i) => {
    const last = i === words.length - 1;
    if (last || w.includes(' ')) out.push(h('span', { class: 'nb' }, w, last && h('span', { class: 'end', 'aria-hidden': 'true' }, ' \u06DD' + num(a))));
    else out.push(w);
    if (!last) out.push(' ');
  });
  return out;
}
const arabicEl = (s, a) => h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, arabicText(s, a));
// Translation text is kept word for word; [12] markers become buttons that open the footnote.
function englishEl(s, a) {
  const [text, notes] = E[s][a];
  const box = h('div'), p = h('p', { class: 'en' });
  const note = h('div', { class: 'note', hidden: true });
  const found = {};
  if (notes) for (const part of notes.split(/\n(?=\[\d+\])/)) { const m = /^\[(\d+)\]/.exec(part); if (m) found[m[1]] = part; }
  for (const part of text.split(/(\[\d+\])/)) {
    const m = /^\[(\d+)\]$/.exec(part);
    if (m && found[m[1]]) {
      p.append(h('button', { type: 'button', class: 'fn', 'aria-label': 'Footnote ' + m[1], onclick: () => {
        const same = !note.hidden && note.dataset.n === m[1];
        note.hidden = same; note.dataset.n = m[1]; note.textContent = found[m[1]];
      } }, m[1]));
    } else p.append(part);
  }
  box.append(p, note);
  return box;
}
const latinEl = (s, a) => S.translit && L[s]?.[a] && h('p', { class: 'tl' }, readable(`${s}:${a}`, L[s][a]).map(([t, silent]) => (silent ? h('span', { class: 'sil' }, t) : t)));
const quranRange = (ref) => { const [s, r] = ref.split(':'); const [a, b] = r.split('-'); return { s: +s, a: +a, b: +(b || a) }; };

/* ---------- daily passage: whole verses, in order, never across a surah ---------- */
function passage({ s, a }) {
  const last = surahs[s - 1][4];
  let b = a, words = 0;
  for (; b <= last; b++) { words += arabic(s, b).split(' ').length; if (b - a + 1 >= 10 || (b - a + 1 >= 5 && words >= 60) || words >= 130) break; }
  b = Math.min(b, last);
  if (last - b <= 2) b = last;
  return { s, a, b, next: b < last ? { s, a: b + 1 } : { s: s === 114 ? 1 : s + 1, a: 1 } };
}
function today() {
  const { date } = session();
  if (S.daily.done && S.daily.done !== date) { S.daily = { ...passage(S.daily).next, done: null }; save(); }
  return passage(S.daily);
}

/* ---------- adhkar ---------- */
const starting = () => original.map((d) => ({ id: d.id, when: d.when || 'b' }));
const mine = () => (S.adhkar || starting()).map((i) => {
  const d = { ...(base[i.id] || {}), ...i };
  d.custom = !base[i.id];
  d.edited = !d.custom && FIELDS.some((f) => i[f] !== undefined && i[f] !== (base[i.id][f] || ''));
  return d;
});
const forPeriod = (p) => mine().filter((d) => d.when === 'b' || d.when === p);
const editable = () => (S.adhkar ||= starting());
function counts(p) {
  const { day } = session();
  if (S.counts.day !== day) { S.counts = { day, m: {}, e: {} }; }
  return S.counts[p];
}
let chosen = null; // a period she switched to by hand; forgotten when the time of day changes
const period = () => { const p = session().period; if (chosen && chosen.from !== p) chosen = null; return chosen ? chosen.p : p; };

// The recording of a dua, or the verses of a dhikr from the Quran, as a list the player goes through.
const HISN = 'https://raw.githubusercontent.com/YousefAsalya/Islamic-Pro-azkar-API/d793023e3b69c91674023f692425950c8ebbb64d/audio/';
const ARCHIVE = ['https://ia801801.us.archive.org/5/items/qidmatsurat', 'https://archive.org/download/qidmatsurat'];
function partsOf(d) {
  const own = d.custom || (d.ar && base[d.id] && d.ar !== base[d.id].ar); // her own words have no recording
  const clip = !own && library.audio.clips[d.id], at = { n: d.id, title: d.title };
  if (clip) return [{ ...at, by: clip[0] === 'h' ? 'Hamad al-Durayhim' : 'al-Ma’thurat', urls: clip[0] === 'h' ? [`${HISN}${clip[1]}.mp3`] : ARCHIVE.map((u) => `${u}/matsurat_ogg/Matsurat_${clip[1]}.mp3`) }];
  if (!d.quran || d.ar || !d.id) return [];
  const { s, a, b } = quranRange(d.quran), out = d.basmala ? [[1, 1]] : [];
  for (let i = a; i <= b; i++) out.push([s, i]);
  return out.map(([x, y]) => ({ ...at, by: 'Mishary Alafasy', urls: [urlOf({ s: x, a: y })] }));
}
function listenBtn(d) {
  const q = partsOf(d), note = library.audio.notes[library.audio.clips[d.id]?.[2]];
  return q.length > 0 && h('div', { class: 'hear' }, h('button', { type: 'button', class: 'btn light small', 'data-dua': d.id, onclick: () => playDuas(q, d.id) }, icon('play'), h('span', {}, 'Listen')), note && h('small', { class: 'soft' }, note));
}
const listenAll = (items) => { const q = items.flatMap(partsOf); return new Set(q.map((x) => x.n)).size > 1 && h('p', { class: 'pad1' }, h('button', { type: 'button', class: 'btn', onclick: () => playDuas(q, null) }, icon('play'), 'Listen to all of it')); };
function dhikrBody(d) {
  const out = [];
  if (d.how) out.push(h('p', { class: 'how' }, d.how));
  if (d.quran && !d.ar) {
    const { s, a, b } = quranRange(d.quran);
    if (d.basmala) out.push(h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, Q[1][1]));
    const ar = h('p', { class: 'ar', lang: 'ar', dir: 'rtl' });
    for (let i = a; i <= b; i++) ar.append(...arabicText(s, i), ' ');
    out.push(ar, listenBtn(d));
    const own = d.translit && !(/^q\d/.test(d.id) && d.translit === base[d.id]?.translit); // those were Tanzil's, without its marks
    if (own && S.translit) out.push(h('p', { class: 'tl' }, d.translit));
    if (d.meaning) { if (!own) for (let i = a; i <= b; i++) out.push(latinEl(s, i) || ''); out.push(h('p', { class: 'en' }, d.meaning)); } else for (let i = a; i <= b; i++) out.push((!own && latinEl(s, i)) || '', englishEl(s, i));
  } else {
    if (d.ar) out.push(h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, d.ar), listenBtn(d));
    if (d.translit && S.translit) out.push(h('p', { class: 'tl' }, d.translit));
    out.push(d.meaning ? h('p', { class: 'en' }, d.meaning) : h('p', { class: 'src' }, d.custom ? 'No meaning added.' : 'Meaning: left out, because no published translation could be verified. You can add one with Edit my set.'));
  }
  if (d.gloss) out.push(h('details', { class: 'gloss' }, h('summary', {}, 'Word meanings'), h('p', {}, d.gloss)));
  out.push(h('p', { class: 'src' }, d.source ? 'Source: ' + d.source : d.refs ? '' : 'No source added.', refLinks(d.refs)));
  return out;
}
const BOOKS = { nawawi: 'Nawawi', qudsi: 'Hadith Qudsi', riyadussalihin: 'Riyad as-Salihin', bukhari: 'Bukhari', muslim: 'Muslim', abudawud: 'Abu Dawud', tirmidhi: 'Tirmidhi', nasai: 'Nasa’i', ibnmajah: 'Ibn Majah', malik: 'Muwatta', adab: 'al-Adab al-Mufrad', shamail: 'Shama’il', bulugh: 'Bulugh al-Maram' };
const refLinks = (refs) => refs && h('span', { class: 'refs' }, refs.map(([b, c, i, r, g]) => h('a', { href: `#/hadith/${b}/${c}/${i}` }, `${BOOKS[b]} ${r}`, /^da'if/i.test(g) && ' (weak)')));
function dhikrTags(d) {
  return [d.tag && h('p', { class: 'tag' }, d.tag), d.custom && h('p', { class: 'tag' }, 'Added by you'), d.edited && h('p', { class: 'tag' }, 'Edited by you')];
}

function counter(d, p) {
  const box = h('div');
  const draw = () => {
    const n = counts(p)[d.id] || 0, done = d.count && n >= d.count;
    const tap = h('button', { type: 'button', class: 'tap' + (done ? ' done' : ''), 'aria-label': `${d.title}: ${n}${d.count ? ' of ' + d.count : ''}. ${done ? 'Finished' : 'Tap to count'}`, onclick: () => {
      const c = counts(p), v = c[d.id] || 0;
      if (d.count && v >= d.count) return;
      c[d.id] = v + 1; save();
      if (navigator.vibrate) navigator.vibrate(d.count && v + 1 === d.count ? [30, 60, 30] : 8);
      draw(); box.querySelector('.tap').focus({ preventScroll: true });
    } }, done ? [icon('check'), `${d.count} of ${d.count}`] : [String(n), h('small', {}, d.count ? `of ${d.count} · tap to count` : 'tap to count · no set number')]);
    box.replaceChildren(tap, h('div', { class: 'under' }, n > 0 && [
      btn('Undo one', () => { counts(p)[d.id] = n - 1; save(); draw(); }, 'small'),
      btn('Start again', () => { delete counts(p)[d.id]; save(); draw(); toast('Counter back to 0.', 'Undo', () => { counts(p)[d.id] = n; save(); draw(); }); }, 'small')]));
  };
  draw();
  return box;
}

/* ---------- audio ---------- */
const audio = new Audio(); audio.preload = 'none';
let track = null;
const pad = (n) => String(n).padStart(3, '0');
const urlOf = (t) => (t.q ? t.q[t.i].urls[t.try] : t.pre ? 'https://everyayah.com/data/Alafasy_128kbps/001001.mp3' : t.a ? `https://everyayah.com/data/Alafasy_128kbps/${pad(t.s)}${pad(t.a)}.mp3` : `https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/${pad(t.s)}.mp3`);
let loop = null; // { a, b, left } while a passage repeats
let ahead = null; // the next verse, fetched early so there is no gap
// Where the recitation may run on: a surah or juz page carries on, today's passage stops at its end, elsewhere it is one verse.
const runsOn = () => /^#\/(quran|juz)\/\d/.test(location.hash) ? 'on' : /^(#\/today|)$/.test(location.hash) ? Math.max(0, ...[...document.querySelectorAll('.passage [data-play]')].map((b) => +b.dataset.play.split(':')[1])) : 0;
function play(s, a, keepLoop) {
  if (!keepLoop) loop = null;
  if (track && track.s === s && track.a === a && !audio.error) { if (audio.paused) start(); else audio.pause(); return; }
  begin({ s, a, run: a ? runsOn() : 0 });
}
function begin(t) {
  track = t; audio.src = urlOf(t); start();
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: t.q ? t.q[t.i].title : name(t.s) + (t.a ? ` ${t.s}:${t.a}` : ''), artist: t.q ? t.q[t.i].by : 'Mishary Alafasy' });
}
function playDuas(q, id) { // one dua, or a whole set when id is null
  const now = track?.q?.[track.i].n;
  if (id && now === id && !audio.error) { if (audio.paused) start(); else audio.pause(); return; }
  loop = null; begin({ q, i: 0, try: 0, all: !id }); if (!id) toDua();
}
const toDua = () => document.getElementById('d-' + track.q[track.i].n)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
function moveDua(i) { const from = track.q[track.i].n; begin({ ...track, i, try: 0 }); if (track.all && track.q[i].n !== from) toDua(); }
function stepDua(d) { // to the start of the next or the previous dua
  const { q } = track, now = q[track.i].n; let i = track.i;
  while (q[i]?.n === now) i += d;
  if (!q[i]) return;
  while (d < 0 && q[i - 1]?.n === q[i].n) i--;
  moveDua(i);
}
function following(t) {
  if (!t?.a || !t.run) return null;
  if (t.pre) return { ...t, pre: false };
  if (!S.keep || t.a === t.run) return null;
  if (t.a < surahs[t.s - 1][4]) return { ...t, a: t.a + 1 };
  if (t.run !== 'on' || t.s === 114) return null;
  return { s: t.s + 1, a: 1, run: 'on', pre: t.s + 1 !== 9 }; // the Bismillah comes first, except before at-Tawbah
}
function follow(s, a) {
  const go = () => $(`#v${s}-${a}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  if (!$(`#v${s}-${a}`) && location.hash.startsWith(href(s - 1)) && a === 1 && $(`#v${s - 1}-1`)) { location.replace(href(s)); return; }
  go();
}
function start() {
  audio.play().catch((e) => { if (e.name === 'NotAllowedError') toast('Tap play again to start the audio.'); });
  drawPlayer();
}
function step(d) {
  if (track?.q) return stepDua(d);
  if (!track?.a) return;
  const a = track.a + d;
  if (a < 1 || a > surahs[track.s - 1][4]) return;
  begin({ ...track, a, pre: false }); follow(track.s, a);
}
function playLoop(s, a, b, times) { if (track && track.s === s && track.a === a) { track = null; } play(s, a); loop = { a, b, left: times - 1 }; drawPlayer(); }
function stop() { loop = null; audio.pause(); audio.removeAttribute('src'); track = null; drawPlayer(); }
audio.addEventListener('ended', () => {
  if (track?.q) { if (track.i + 1 < track.q.length) moveDua(track.i + 1); else { track.i = track.try = 0; track.all = false; drawPlayer(); } return; }
  if (loop && track?.a) {
    if (track.a < loop.b) return play(track.s, track.a + 1, true);
    if (loop.left > 0) { loop.left--; const t = track; if (loop.a === loop.b) return start(); return play(t.s, loop.a, true); }
    loop = null; return drawPlayer();
  }
  const next = following(track);
  if (!next) return drawPlayer();
  const moved = !track.pre; begin(next); if (moved) follow(next.s, next.a);
});
audio.addEventListener('error', () => { if (!track) return; if (track.q?.[track.i].urls[track.try + 1] && navigator.onLine) return begin({ ...track, try: track.try + 1 }); stop(); toast(navigator.onLine ? 'The recitation did not load. Please try again.' : 'Audio needs the internet. The text still works offline.'); });
audio.addEventListener('playing', () => { const n = track?.q ? track.q[track.i + 1] && { ...track, i: track.i + 1, try: 0 } : !loop && following(track); if (n) { ahead = new Audio(); ahead.preload = 'auto'; ahead.src = urlOf(n); } });
for (const e of ['play', 'playing', 'pause', 'waiting']) audio.addEventListener(e, () => drawPlayer());
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', start); navigator.mediaSession.setActionHandler('pause', () => audio.pause());
  navigator.mediaSession.setActionHandler('nexttrack', () => step(1)); navigator.mediaSession.setActionHandler('previoustrack', () => step(-1));
}
function drawPlayer() {
  const el = $('#player');
  el.hidden = !track; document.body.classList.toggle('playing', !!track);
  const on = track && !audio.paused;
  document.querySelectorAll('[data-play]').forEach((b) => {
    const me = track && !track.q && b.dataset.play === `${track.s}:${track.a || ''}`;
    b.querySelector('svg').replaceWith(icon(me && on ? 'pause' : 'play'));
    b.closest('.verse')?.classList.toggle('now', !!me);
    const l = b.querySelector('span'); if (l) l.textContent = me && on ? 'Pause' : 'Play surah';
    b.setAttribute('aria-label', (me && on ? 'Pause ' : 'Play ') + (b.dataset.play.endsWith(':') ? 'surah ' + name(+b.dataset.play.split(':')[0]) : 'verse ' + b.dataset.play));
  });
  document.querySelectorAll('[data-dua]').forEach((b) => {
    const me = track?.q?.[track.i].n === b.dataset.dua && on;
    b.querySelector('svg').replaceWith(icon(me ? 'pause' : 'play')); b.querySelector('span').textContent = me ? 'Pause' : 'Listen';
  });
  if (!track) return;
  if (track.q) {
    const { q, i, all } = track;
    return el.replaceChildren(...[iconBtn(on ? 'pause' : 'play', on ? 'Pause' : 'Play', () => (on ? audio.pause() : audio.ended ? begin({ ...track }) : start())),
      h('div', { class: 'grow' }, q[i].title, h('small', {}, on && audio.readyState < 3 ? 'Loading…' : q[i].by)),
      all && iconBtn('back', 'Previous', () => step(-1), { disabled: q[i].n === q[0].n }), all && iconBtn('next', 'Next', () => step(1), { disabled: q[i].n === q.at(-1).n }),
      iconBtn('close', 'Close player', stop)].filter(Boolean));
  }
  el.replaceChildren(...[
    iconBtn(on ? 'pause' : 'play', on ? 'Pause' : 'Play', () => (on ? audio.pause() : start())),
    h('div', { class: 'grow' }, track.a ? `Verse ${track.s}:${track.a}` : name(track.s), h('small', {}, on && audio.readyState < 3 ? 'Loading…' : loop ? (loop.left ? `${loop.left} more after this` : 'Last time') : track.a ? 'Alafasy' : 'Mishary Alafasy')),
    track.run && !loop && h('button', { type: 'button', class: 'keep', 'aria-pressed': String(S.keep), onclick: () => { S.keep = !S.keep; save(); drawPlayer(); } }, 'Keep going'),
    track.run && iconBtn('back', 'Previous verse', () => step(-1), { disabled: track.a === 1 }),
    track.run && iconBtn('next', 'Next verse', () => step(1), { disabled: track.a === surahs[track.s - 1][4] }),
    iconBtn('close', 'Close player', stop)].filter(Boolean));
}
const playBtn = (s, a) => iconBtn('play', `Play verse ${s}:${a}`, () => play(s, a), { 'data-play': `${s}:${a}` });

/* ---------- bookmarks ---------- */
const marked = (s, a) => S.bookmarks.some((b) => b.s === s && b.a === a);
function markBtn(s, a, after) {
  const b = iconBtn('mark', '', () => {
    if (marked(s, a)) { const old = S.bookmarks; S.bookmarks = old.filter((x) => x.s !== s || x.a !== a); toast('Bookmark removed.', 'Undo', () => { S.bookmarks = old; save(); paint(); after?.(); }); } else { S.bookmarks = [{ s, a }, ...S.bookmarks]; toast('Bookmarked.'); }
    save(); paint(); after?.();
  });
  const paint = () => { const on = marked(s, a); b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `Bookmark ${s}:${a}`); };
  paint();
  return b;
}

/* ---------- pages ---------- */
const sky = (night) => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('class', 'scene'); el.setAttribute('viewBox', '0 0 400 170'); el.setAttribute('preserveAspectRatio', 'xMidYMax slice'); el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `${night ? '<path class="orb" d="M322 22a30 30 0 1 0 26 46 25 25 0 0 1-26-46z" fill="#D4A84B"/>' : '<circle class="orb" cx="306" cy="92" r="32" fill="#D4A84B"/>'}<path d="M-400 120C-300 70-200 110-100 100S60 74 150 96s170 26 250-4 200 20 400-10v100H-400z" fill="var(--hill2)"/><path d="M-400 150c120-30 260 0 400-14 90-9 150-14 220 4s120 10 180-4 260 24 400 4v40H-400z" fill="var(--bg)"/>`;
  return el;
};
const gear = () => h('span', { class: 'tools' }, h('a', { class: 'icon', href: '#/saved', 'aria-label': 'Saved' }, icon('mark')), h('a', { class: 'icon', href: '#/settings', 'aria-label': 'Settings' }, icon('gear')));
const topBar = (title, back, label = 'Back') => h('div', { class: 'top' }, h('a', { class: 'icon', href: back, 'aria-label': label }, icon('back')), h('h1', {}, title), h('a', { class: 'icon', href: '#/settings', 'aria-label': 'Settings' }, icon('gear')));

function continueCard() {
  if (!S.last) return null;
  const j = S.last.j;
  return h('a', { class: 'cont', href: j ? `#/juz/${j}/${S.last.s}/${S.last.a}` : href(S.last.s, S.last.a) }, icon('book'), h('span', { class: 'grow' }, h('b', {}, 'Continue where I stopped'), h('br'), h('span', { class: 'soft' }, `${j ? `Juz ${j}: ` : ''}${name(S.last.s)}, verse ${S.last.a}`)), icon('next'));
}

let shown = null;
function giveOne(card) {
  const p = session().period;
  const from = pool.filter((d) => d.when !== 'm' || p === 'm').concat(mine().filter((d) => d.custom && d.source && d.ar));
  let d; do d = from[Math.floor(Math.random() * from.length)]; while (from.length > 1 && d.id === shown);
  shown = d.id;
  card.replaceChildren(h('div', { class: 'card dhikr-one' }, h('h3', {}, d.title), dhikrTags(d), dhikrBody(d)));
}

function pageToday() {
  const p = today(), per = session().period, night = document.documentElement.dataset.theme === 'dark';
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: zone(), weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const isDone = S.daily.done === session().date;
  const card = h('div', { 'aria-live': 'polite' });
  const give = h('button', { type: 'button', class: 'btn', onclick: () => { giveOne(card); give.textContent = 'Another one'; } }, 'Give me one');
  const items = forPeriod(per), c = counts(per), left = items.filter((d) => (d.count ? (c[d.id] || 0) >= d.count : c[d.id] > 0)).length;
  const tile = (to, i, title, sub) => h('a', { class: 'tile', href: to }, icon(i), h('b', {}, title), h('span', {}, sub));
  return [
    h('header', { class: 'sky' }, h('div', { class: 'in' }, h('div', {}, h('h1', {}, 'As-salamu alaykum'), h('p', {}, date), hijriLink()), gear()), sky(night)),
    h('section', { class: 'block first' },
      h('div', { class: 'two' },
        tile('#/mine', per === 'm' ? 'today' : 'moon', per === 'm' ? 'Morning adhkar' : 'Evening adhkar', left ? `${left} of ${items.length} done` : `${items.length} to read`),
        tile('#/memorise', 'mic', 'Memorise', dueCount() ? `${dueCount()} ready to revise` : 'Recite and get a score'),
        tile('#/learn', 'beads', 'Learn to pray', 'Wudu to salam'),
        tile('#/juz', 'book', 'Juz by juz', juzRead() ? `${juzRead()} of 30 read` : 'One a day in Ramadan')),
      soonCard(), continueCard(), lovedCard(), installCard()),
    h('section', { class: 'block' },
      h('div', { class: 'head' }, h('div', {}, h('h2', {}, 'Today’s verses'), h('p', { class: 'soft' }, `${name(p.s)} ${p.s}:${p.a}${p.b > p.a ? '–' + p.b : ''}`)), h('button', { type: 'button', class: 'btn light', onclick: () => { stop(); S.keep = true; save(); play(p.s, p.a); } }, icon('play'), 'Listen')),
      h('div', { class: 'passage' },
        p.a === 1 && p.s !== 1 && p.s !== 9 && h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, basmalaOf(p.s, 1)),
        Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i).map((a) => h('div', {}, arabicEl(p.s, a), latinEl(p.s, a), englishEl(p.s, a), h('div', { class: 'vbar' }, h('span', { class: 'n' }), playBtn(p.s, a), markBtn(p.s, a))))),
      isDone
        ? h('div', { class: 'row' }, h('p', { class: 'grow' }, 'Read for today. The next verses come tomorrow.'), btn('Read more now', () => { S.daily = { ...p.next, done: null }; save(); route(true); }, 'btn light'))
        : h('div', { class: 'row' }, btn('Done', () => { S.daily.done = session().date; save(); const y = scrollY; route(false); scrollTo(0, y); }), h('a', { class: 'btn light', href: href(p.s, p.a) }, 'Open in the Quran'))),
    sunnahToday(),
    h('section', { class: 'give' }, h('h2', {}, 'A dhikr or dua for now'), h('p', { class: 'soft' }, 'One at random, always with its source.'), h('p', { class: 'row' }, give), card),
  ];
}

const plain = (s) => s.normalize('NFD').replace(/\[\d+\]/g, '').replace(/[\u0300-\u036f\u02be\u02bf'’‘`]/g, '').toLowerCase();
const plainAr = (s) => s.normalize('NFC').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/\s+/g, ' ').trim();
let index = null, query = '';
function search(q) {
  const ref = /^\s*(\d{1,3})\s*[:.\s]\s*(\d{1,3})\s*$/.exec(q);
  if (ref && isRef({ s: +ref[1], a: +ref[2] })) return { su: [], ve: [{ s: +ref[1], a: +ref[2] }] };
  const isAr = /[\u0600-\u06ff]/.test(q), t = isAr ? plainAr(q) : plain(q).trim().replace(/\s+/g, ' ');
  const squash = (x) => x.replace(/(.)\1+/g, '$1');
  const key = (x) => plain(x).replace(/[^a-z]/g, ''), k = isAr ? '' : key(t);
  const su = surahs.map((c, i) => [c, i + 1]).filter(([c, n]) => (isAr ? plainAr(c[0]).includes(t) : String(n) === t || (k && (key(c[1]).includes(k) || (squash(k).length > 2 && squash(key(c[1])).includes(squash(k))) || plain(c[2]).includes(t)))));
  const ve = [];
  if (t.length >= 2 && !/^\d+$/.test(t)) {
    index ||= surahs.flatMap((c, i) => Array.from({ length: c[4] }, (_, j) => ({ s: i + 1, a: j + 1, en: plain(E[i + 1][j + 1][0]).replace(/\s+/g, ' '), ar: plainAr(searchText[i + 1][j + 1]) })));
    for (const v of index) if ((isAr ? v.ar : v.en).includes(t)) ve.push(v);
  }
  return { su, ve };
}
const surahRow = (c, n) => h('li', {}, h('a', { href: href(n) }, h('span', { class: 'num' }, n), h('span', { class: 'grow' }, h('b', {}, c[1]), h('br'), h('span', { class: 'soft small' }, `${c[2]} · ${c[4]} verses`)), h('span', { class: 'sura', lang: 'ar' }, c[0])));
const verseRow = (s, a, extra) => h('li', { class: 'vr' }, h('div', { class: 'vbar' }, h('a', { class: 'n', href: href(s, a) }, `${name(s)} ${s}:${a}`), extra), h('a', { class: 'vt', href: href(s, a) }, h('p', { class: 'ar small-ar', lang: 'ar', dir: 'rtl' }, arabic(s, a)), h('p', { class: 'en' }, E[s][a][0].replace(/\[\d+\]/g, ''))));

const juzEnd = (j) => (j === 30 ? [114, 6] : juz[j][1] > 1 ? [juz[j][0], juz[j][1] - 1] : [juz[j][0] - 1, surahs[juz[j][0] - 2][4]]);
const juzRead = () => Object.keys(S.juz).length;
const nextJuz = () => { for (let j = 1; j <= 30; j++) if (!S.juz[j]) return j; return 0; };
const quranSeg = (j) => h('div', { class: 'seg', role: 'group', 'aria-label': 'Browse by' }, [['#/quran', 'Surahs', !j], ['#/juz', 'Juz', j]].map(([to, l, on]) => h('button', { type: 'button', 'aria-pressed': String(!!on), onclick: () => location.replace(to) }, l)));
function pageJuzList() {
  const n = juzRead(), next = nextJuz();
  return h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Quran'), gear()), quranSeg(true),
    h('p', { class: 'pad1' }, 'Thirty parts. One a day finishes the Quran in 30 days, which suits Ramadan well.'),
    n > 0 && h('div', { class: 'plan' }, h('b', {}, n === 30 ? 'All 30 read, alhamdulillah' : `${n} of 30 read`), h('div', { class: 'cells', 'aria-hidden': 'true' }, juz.map((_, i) => h('i', { class: S.juz[i + 1] ? 'on' : null }))),
      h('div', { class: 'row pad1' }, next > 0 && h('a', { class: 'btn', href: '#/juz/' + next }, 'Open Juz ' + next), btn('Start again', () => { const old = S.juz; S.juz = {}; save(); route(false); toast('Ticks cleared.', 'Undo', () => { S.juz = old; save(); route(false); }); }, 'btn light'))),
    h('ul', { class: 'list' }, juz.map(([s, a], i) => { const [es, ea] = juzEnd(i + 1); return h('li', {}, h('a', { href: '#/juz/' + (i + 1) }, h('span', { class: 'num' }, i + 1), h('span', { class: 'grow' }, h('b', {}, `Juz ${i + 1}`), h('br'), h('span', { class: 'soft small' }, `${name(s)} ${s}:${a} to ${name(es)} ${es}:${ea}`)), S.juz[i + 1] && h('span', { class: 'count done' }, 'Read', icon('check')))); })));
}
function pageJuz(j, s, a) {
  const [s1, a1] = juz[j - 1], [s2, a2] = juzEnd(j), kids = [];
  for (let c = s1; c <= s2; c++) {
    const from = c === s1 ? a1 : 1, to = c === s2 ? a2 : surahs[c - 1][4];
    kids.push(h('header', { class: 'surahhead' }, h('p', { class: 'sura', lang: 'ar' }, surahs[c - 1][0]), h('p', {}, name(c)), h('p', { class: 'soft small' }, from === 1 && to === surahs[c - 1][4] ? `${to} verses` : `Verses ${from} to ${to}`), from === 1 && c !== 1 && c !== 9 && h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, basmalaOf(c, 1))));
    for (let n = from; n <= to; n++) kids.push(verseCard(c, n));
  }
  const end = h('div', { class: 'pad' });
  const paint = () => end.replaceChildren(h('div', { class: 'plan' }, h('b', {}, S.juz[j] ? `Juz ${j} is read. ${juzRead()} of 30.` : `The end of Juz ${j}`), h('div', { class: 'row pad1' },
    btn(S.juz[j] ? 'Mark as not read' : 'I’ve read this juz', () => { if (S.juz[j]) delete S.juz[j]; else S.juz[j] = session().date; save(); paint(); }, S.juz[j] ? 'btn light' : 'btn'), ...(j < 30 ? [h('a', { class: 'btn light', href: '#/juz/' + (j + 1) }, 'Juz ' + (j + 1))] : []))));
  paint();
  const page = h('div', {}, topBar('Juz ' + j, '#/juz', 'All juz'), kids, end);
  rememberPlace(page, j);
  page.after_ = () => { if (s && a) openAt(page, s, a); };
  return page;
}
function pageQuran() {
  const out = h('div'), cont = continueCard();
  const draw = (limit = 30) => {
    if (cont) cont.hidden = !!query.trim();
    if (!query.trim()) { out.replaceChildren(h('ul', { class: 'list' }, surahs.map((c, i) => surahRow(c, i + 1)))); return; }
    const { su, ve } = search(query);
    out.replaceChildren(
      h('p', { class: 'soft pad1', role: 'status' }, su.length || ve.length ? `${su.length ? su.length + (su.length === 1 ? ' surah' : ' surahs') : ''}${su.length && ve.length ? ' and ' : ''}${ve.length ? ve.length + (ve.length === 1 ? ' verse' : ' verses') : ''}` : 'Nothing found. Try fewer words, a surah name, or a verse like 2:255.'),
      h('ul', { class: 'list' }, su.map(([c, n]) => surahRow(c, n)), ve.slice(0, limit).map((v) => verseRow(v.s, v.a))),
      ve.length > limit ? btn('Show more', () => { const y = scrollY; draw(limit + 60); scrollTo(0, y); }, 'btn light') : '');
  };
  let t;
  const box = h('input', { id: 'q', type: 'search', class: 'search', placeholder: 'Surah, words, or 2:255', 'aria-label': 'Search the Quran', autocomplete: 'off', value: query, oninput: (e) => { query = e.target.value; clearTimeout(t); t = setTimeout(() => draw(), 160); } });
  draw();
  return h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Quran'), gear()), quranSeg(false), box, cont, h('a', { class: 'cont', href: '#/memorise' }, icon('mic'), h('b', { class: 'grow' }, 'Memorise'), icon('next')), out);
}

let watcher;
function verseCard(s, n) {
  const c = surahs[s - 1];
  const menu = h('div', { class: 'vmenu', hidden: true },
    btn('Start my daily verses here', () => { const old = S.daily; S.daily = { s, a: n, done: null }; save(); menu.hidden = true; toast(`Daily verses now start at ${s}:${n}.`, 'Undo', () => { S.daily = old; save(); }); }, 'btn light'),
    h('a', { class: 'btn light', href: `#/memorise/${s}/${n}/${Math.min(c[4], n + (c[4] <= 8 ? c[4] : 2))}` }, 'Memorise from here'),
    btn('Copy', async () => { menu.hidden = true; try { await navigator.clipboard.writeText(`${arabic(s, n)}\n\n${E[s][n][0].replace(/\[\d+\]/g, '')}\n\nQuran ${s}:${n}. Saheeh International`); toast('Copied.'); } catch { toast('Copying is blocked in this browser.'); } }, 'btn light'));
  return h('article', { class: 'verse', id: `v${s}-${n}`, 'data-a': n, 'data-s': s, 'aria-label': `Verse ${n}` },
    h('div', { class: 'vbar' }, h('span', { class: 'n' }, `${s}:${n}`), playBtn(s, n), markBtn(s, n), iconBtn('more', `More for verse ${n}`, () => { menu.hidden = !menu.hidden; })),
    menu, arabicEl(s, n), latinEl(s, n), englishEl(s, n));
}
// Remember the verse at the top of the screen once she has rested on it.
function rememberPlace(page, j) {
  let t;
  const note = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (!page.isConnected) return;
      const el = [...page.querySelectorAll('.verse')].find((v) => v.getBoundingClientRect().bottom > 130);
      if (el) { S.last = { s: +el.dataset.s, a: +el.dataset.a, ...(j && { j }) }; save(); }
    }, 900);
  };
  addEventListener('scroll', note, { passive: true }); watcher = () => { clearTimeout(t); removeEventListener('scroll', note); };
  note();
}
function openAt(page, s, a) {
  const go = () => page.querySelector(`#v${s}-${a}`)?.scrollIntoView({ block: 'start' });
  go(); requestAnimationFrame(() => { go(); setTimeout(go, 120); });
}
function pageSurah(s, a) {
  const c = surahs[s - 1];
  const all = Array.from({ length: c[4] }, (_, i) => i + 1);
  const jump = h('select', { id: 'jump', 'aria-label': 'Go to verse', onchange: (e) => { location.replace(href(s, e.target.value)); } }, h('option', { value: '' }, 'Go to verse'), all.map((n) => h('option', { value: n }, n)));
  const page = h('div', {},
    h('div', { class: 'top' }, h('a', { class: 'icon', href: '#/quran', 'aria-label': 'All surahs' }, icon('back')), h('h1', {}, c[1]), h('a', { class: 'icon', href: '#/settings', 'aria-label': 'Settings' }, icon('gear'))),
    h('header', { class: 'surahhead' }, h('p', { class: 'sura', lang: 'ar' }, c[0]), h('p', {}, c[2]), h('p', { class: 'soft small' }, `${c[4]} verses · ${c[3]}`),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', 'data-play': `${s}:`, onclick: () => play(s) }, icon('play'), h('span', {}, 'Play surah')), jump),
      s !== 1 && s !== 9 && h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, basmalaOf(s, 1))),
    all.map((n) => verseCard(s, n)),
    h('div', { class: 'pad row' }, s > 1 && h('a', { class: 'btn light', href: href(s - 1) }, name(s - 1)), h('span', { class: 'grow' }), s < 114 && h('a', { class: 'btn', href: href(s + 1) }, name(s + 1))));
  rememberPlace(page);
  page.after_ = () => { if (a) openAt(page, s, a); };
  return page;
}

function pageAdhkar(id) {
  const p = period();
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Time of day' }, [['m', 'Morning'], ['e', 'Evening']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === p), onclick: () => { chosen = { p: k, from: session().period }; route(false); } }, l)));
  const items = forPeriod(p);
  const page = h('div', {}, topBar('My daily set', '#/adhkar', 'All adhkar'), h('div', { class: 'page' }, seg, h('p', { class: 'pad1 row' }, h('a', { class: 'btn light', href: '#/edit' }, 'Edit my set')), listenAll(items),
    items.length ? items.map((d) => h('article', { class: 'dhikr', id: 'd-' + d.id }, h('h2', {}, d.title), dhikrTags(d), dhikrBody(d), counter(d, p))) : h('p', { class: 'pad' }, 'Nothing here yet. Use Edit my set to add a dhikr.')));
  page.after_ = () => { if (id) document.getElementById('d-' + id)?.scrollIntoView(); };
  return page;
}

function pageEdit() {
  const list = h('ul', { class: 'list' });
  const draw = (focus) => {
    const items = mine();
    list.replaceChildren(...items.map((d, i) => {
      const move = (by) => { const a = editable(); [a[i], a[i + by]] = [a[i + by], a[i]]; save(); draw([d.id, by]); };
      return h('li', { 'data-id': d.id }, h('div', { class: 'r' }, h('span', { class: 'grow' }, h('b', {}, d.title), h('br'), h('span', { class: 'soft small' }, `${d.count === 1 ? 'Once' : d.count ? d.count + ' times' : 'No set number'}${d.when === 'm' ? ', morning only' : d.when === 'e' ? ', evening only' : ''}`)),
        iconBtn('up', `Move ${d.title} up`, () => move(-1), { disabled: i === 0 }), iconBtn('down', `Move ${d.title} down`, () => move(1), { disabled: i === items.length - 1 }),
        h('a', { class: 'icon', href: '#/edit/' + d.id, 'aria-label': `Edit ${d.title}` }, icon('edit')),
        iconBtn('trash', `Remove ${d.title}`, () => { const old = clone(editable()); S.adhkar = old.filter((x) => x.id !== d.id); save(); draw(); toast(`${d.title} removed.`, 'Undo', () => { S.adhkar = old; save(); draw(); }); })));
    }));
    if (focus) { const b = list.querySelector(`[data-id="${CSS.escape(focus[0])}"]`)?.querySelectorAll('button'); if (b) (b[focus[1] < 0 ? 0 : 1].disabled ? b[focus[1] < 0 ? 1 : 0] : b[focus[1] < 0 ? 0 : 1]).focus(); }
  };
  draw();
  return h('div', {}, h('div', { class: 'top' }, h('a', { class: 'icon', href: '#/mine', 'aria-label': 'Back to my set' }, icon('back')), h('h1', {}, 'Edit my set'), h('span', { class: 'icon' })),
    h('div', { class: 'page' }, h('p', { class: 'soft' }, 'To add something from the site, open any set or dua and tap Add to my set.'), h('p', { class: 'pad1' }, h('a', { class: 'btn', href: '#/edit/new' }, 'Add my own')), list,
      h('p', { class: 'pad1' }, btn('Restore the original set', () => { const old = S.adhkar; const ids = new Set(original.map((d) => d.id)); const own = (old || []).filter((x) => !ids.has(x.id)); S.adhkar = own.length ? [...starting(), ...own] : null; save(); draw(); toast('Original set restored. Anything you added is kept.', 'Undo', () => { S.adhkar = old; save(); draw(); }); }, 'btn light'))));
}

function pageForm(id) {
  const isNew = id === 'new', d = isNew ? { when: 'b', count: 1, custom: true } : mine().find((x) => x.id === id);
  if (!d) { location.replace('#/edit'); return ''; }
  const f = {};
  const field = (key, label, el, hint) => { f[key] = el; el.id = 'f-' + key; return h('label', { class: 'field', for: el.id }, h('span', {}, label), el, hint && h('small', { class: 'soft' }, hint)); };
  const fromQuran = d.quran && !d.ar;
  return h('div', {}, h('div', { class: 'top' }, h('a', { class: 'icon', href: '#/edit', 'aria-label': 'Back without saving' }, icon('back')), h('h1', {}, isNew ? 'Add a dhikr' : 'Edit'), h('span', { class: 'icon' })),
    h('form', { class: 'page', onsubmit: (e) => {
      e.preventDefault();
      const v = Object.fromEntries(FIELDS.filter((k) => f[k]).map((k) => [k, f[k].value.trim()]));
      if (!v.title) { toast('Please give it a name.'); f.title.focus(); return; }
      if (f.ar && !v.ar && !v.translit && d.custom) { toast('Please add the Arabic or a transliteration.'); f.ar.focus(); return; }
      const count = f.count.value.trim() === '' ? null : clamp(Number(f.count.value), 1, 100000, 1);
      const item = { id: isNew ? 'my-' + Date.now().toString(36) : id, when: f.when.value, count };
      for (const k of FIELDS) if (k in v && (d.custom || v[k] !== (base[id][k] || ''))) item[k] = v[k];
      const a = editable();
      if (isNew) a.push(item); else a[a.findIndex((x) => x.id === id)] = item;
      save(); location.hash = '#/edit'; toast('Saved.');
    } },
      field('title', 'Name', h('input', { value: d.title || '', maxlength: 120, required: true })),
      fromQuran ? h('p', { class: 'note' }, `The Arabic and meaning come straight from Quran ${d.quran}, so they can’t be changed here.`) : field('ar', 'Arabic', h('textarea', { class: 'ar', dir: 'rtl', lang: 'ar', value: d.ar || '' }), isNew && 'Paste it from a source you trust. The site does not check it.'),
      field('translit', 'Transliteration', h('textarea', { value: d.translit || '' })),
      !fromQuran && field('meaning', 'Meaning', h('textarea', { value: d.meaning || '' })),
      field('source', 'Source', h('textarea', { value: d.source || '' })),
      field('count', 'How many times', h('input', { type: 'number', inputmode: 'numeric', min: 1, max: 100000, value: d.count ?? '' }), 'Leave empty for no set number.'),
      (() => { const s = h('select', {}, h('option', { value: 'b' }, 'Morning and evening'), h('option', { value: 'm' }, 'Morning only'), h('option', { value: 'e' }, 'Evening only')); s.value = d.when; return field('when', 'When', s); })(),
      h('div', { class: 'row pad1' }, h('button', { class: 'btn', type: 'submit' }, 'Save'), h('a', { class: 'btn light', href: '#/edit' }, 'Cancel'))));
}

function pageSaved() {
  return h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Saved'), h('a', { class: 'icon', href: '#/settings', 'aria-label': 'Settings' }, icon('gear'))), continueCard(),
    S.hadith.length > 0 && [h('h2', { class: 'pad1' }, 'Hadiths'), h('ul', { class: 'list' }, S.hadith.map(hadithRow))], S.bookmarks.length > 0 && S.hadith.length > 0 && h('h2', { class: 'pad1' }, 'Verses'),
    S.bookmarks.length ? h('ul', { class: 'list' }, S.bookmarks.map((b) => verseRow(b.s, b.a, markBtn(b.s, b.a, () => route(false))))) : !S.hadith.length && h('p', { class: 'pad1 soft' }, 'No bookmarks yet. Tap the ribbon beside any verse or hadith to keep it here.'));
}

async function exportData() {
  const file = new File([JSON.stringify({ app: KEY, exported: session().date, data: { ...S, backup: session().date } }, null, 1)], `daily-quran-backup-${session().date}.json`, { type: 'application/json' });
  const url = URL.createObjectURL(file);
  const a = h('a', { href: url, download: file.name }); document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
  S.backup = session().date; save(); route(false); toast('Backup file made. Keep it somewhere safe.');
}
async function importData(file) {
  if (!file) return;
  try {
    if (file.size > 5e6) throw 0;
    const x = JSON.parse(await file.text());
    if (x.app !== KEY || !x.data || typeof x.data !== 'object') throw 0;
    const old = S; S = sanitise(x.data); save(); applyPrefs(); route(false);
    toast('Backup restored.', 'Undo', () => { S = old; save(); applyPrefs(); route(false); });
  } catch { toast('That is not a Daily Quran backup file. Nothing was changed.'); }
}
function applyPrefs() {
  window.applyTheme(S.theme);
  document.documentElement.style.setProperty('--ar', S.ar + 'px'); document.documentElement.style.setProperty('--en', S.en + 'px');
}
function pageSettings() {
  const redo = () => { save(); applyPrefs(); const y = scrollY; route(false); scrollTo(0, y); };
  const size = (k, label, by, lo, hi) => h('div', { class: 'step' }, h('span', { class: 'grow' }, label), h('button', { type: 'button', class: 'btn light', 'aria-label': `Smaller ${label}`, disabled: S[k] <= lo, onclick: () => { S[k] = Math.max(lo, S[k] - by); redo(); } }, '−'), h('button', { type: 'button', class: 'btn light', 'aria-label': `Larger ${label}`, disabled: S[k] >= hi, onclick: () => { S[k] = Math.min(hi, S[k] + by); redo(); } }, '+'));
  const pick = h('input', { type: 'file', accept: '.json,application/json', hidden: true, id: 'import', onchange: (e) => importData(e.target.files[0]) });
  return h('div', {}, h('div', { class: 'top' }, iconBtn('back', 'Back', () => (history.length > 1 ? history.back() : (location.hash = '#/today'))), h('h1', {}, 'Settings'), h('span', { class: 'icon' })),
    h('div', { class: 'page' },
      h('a', { class: 'cont top-0', href: '#/install' }, icon('phone'), h('b', { class: 'grow' }, installed() ? 'Share this app' : 'Put this on your phone'), icon('next')),
      h('section', { class: 'set' }, h('h2', {}, 'Text size'), h('div', { class: 'note' }, h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, Q[1][1]), h('p', { class: 'en' }, E[1][1][0].replace(/\[\d+\]/g, ''))), size('ar', 'Arabic', 4, 24, 56), size('en', 'English', 2, 16, 28)),
      h('section', { class: 'set' }, h('h2', {}, 'Light and dark'), h('div', { class: 'seg' }, [['auto', 'By time'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(S.theme === k), onclick: () => { S.theme = k; redo(); } }, l))), h('p', { class: 'soft small pad1' }, 'By time is dark from 7pm to 6:30am.')),
      h('section', { class: 'set' }, h('h2', {}, 'Time of day'), h('div', { class: 'seg' }, [[false, 'Lagos'], [true, 'This phone’s time']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(S.here === k), onclick: () => { S.here = k; seen = null; redo(); } }, l))), h('p', { class: 'soft small pad1' }, 'Decides when morning, evening and a new day begin.')),
      h('section', { class: 'set' }, h('h2', {}, 'Transliteration'), h('div', { class: 'seg' }, [[true, 'Show'], [false, 'Hide']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(S.translit === k), onclick: () => { S.translit = k; redo(); } }, l))), h('p', { class: 'soft small pad1' }, 'The Arabic in English letters. In the Quran, a line over a letter makes it long, a dot under it makes it heavy, and faint letters are silent or dropped when you stop.')),
      h('section', { class: 'set' }, h('h2', {}, 'Backup'), h('p', { class: 'soft' }, 'Your bookmarks, place, counts, adhkar, sunnah plan and memorising live only in this browser. Export a file to keep a copy or move to another phone.'), h('div', { class: 'row pad1' }, btn('Export', exportData), btn('Import', () => pick.click(), 'btn light'), pick), S.backup && h('p', { class: 'soft small' }, 'Last export: ' + S.backup)),
      h('p', { class: 'pad1' }, h('a', { class: 'btn light', href: '#/about' }, 'About and sources'))));
}

function pageAbout() {
  const a = (t, u) => h('a', { href: u, rel: 'noopener noreferrer', target: '_blank' }, t);
  return h('div', {}, h('div', { class: 'top' }, h('a', { class: 'icon', href: '#/settings', 'aria-label': 'Back to settings' }, icon('back')), h('h1', {}, 'About'), h('span', { class: 'icon' })),
    h('div', { class: 'page about' },
      h('p', {}, 'A personal site for daily Quran, adhkar and hadith. No login, no tracking. The Quran, adhkar, topics and prayer guide work offline after the first visit. Hadith chapters stay on your phone once you have opened them. Audio streams.'),
      h('h2', {}, 'Quran, Arabic'),
      h('p', {}, a('Tanzil Project', 'https://tanzil.net'), ', Uthmani text, version 1.1. Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, Creative Commons Attribution 3.0. The text is unchanged. The opening Bismillah of each surah is shown on its own line. The juz divisions are from ', a('Tanzil’s metadata', 'https://tanzil.net/docs/quran_metadata'), ' (Creative Commons Attribution).'),
      h('p', {}, 'Checked: 114 surahs and 6,236 verses, none missing or empty. Every verse was compared with the King Fahd Complex Hafs text (from Quranpedia). They agree, leaving aside alif, waw, ya and vowel marks, which the two editions encode differently.'),
      h('h2', {}, 'Quran, English'),
      h('p', {}, 'Saheeh International, published by Noor International Center, from ', a('QuranEnc.com', 'https://quranenc.com/en/browse/english_saheeh'), ', version 1.1.2. Used unchanged under ', a('QuranEnc’s terms', 'https://quranenc.com/en/home/api'), '. Tap a small number in the text to read its footnote. Footnote 403, at 7:143, is missing from the source file. No translation replaces the Arabic.'),
      h('h2', {}, 'Recitation'),
      h('p', {}, 'Mishary Alafasy. Single verses stream from ', a('EveryAyah', 'https://everyayah.com'), ', whole surahs from ', a('QuranicAudio', 'https://quranicaudio.com'), ', which offers its files for personal use. EveryAyah states no terms. This site only plays them from there and keeps no copies.'),
      h('h2', {}, 'Adhkar'),
      h('ul', {},
        h('li', {}, 'Quran passages: Arabic from Tanzil, meaning from Saheeh International.'),
        h('li', {}, a('Morning and Evening Adhkar Database', 'https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB'), ' (MIT licence), based on Hisn al-Muslim: other Arabic, transliteration, meanings and source notes.'),
        h('li', {}, a('Hadith API', 'https://github.com/fawazahmed0/hadith-api'), ' (public domain dedication): used to check each hadith text, letter for letter without vowel marks, against Bukhari, Muslim, Abu Dawud, Tirmidhi and Ibn Majah.'),
        h('li', {}, 'Sayyidul Istighfar follows the wording of Bukhari 6306. The dataset had left out one word, “laka”, before “bidhanbi”.'),
        h('li', {}, 'The meaning of Bismilladhi la yadurru is from Tirmidhi 3388, because the dataset had mistranslated as-Samiʿ, the All-Hearing.'),
        h('li', {}, 'Transliteration of the whole Quran is from ', a('Tanzil', 'https://tanzil.net/trans/'), ', for non-commercial use. Its underlining is shown as marks (ā, ḥ, ṣ) and its silent letters are fainter. I compared its letters with the Arabic and corrected five typing slips: 2:119, 20:99, 26:119, 38:22 and 114:6.')),
      h('h2', {}, 'Recordings of the duas'),
      h('p', {}, 'Most are read by Hamad al-Durayhim, item by item from Hisn al-Muslim, and stream from the ', a('Islamic Pro azkar collection', 'https://github.com/YousefAsalya/Islamic-Pro-azkar-API'), ' on GitHub. The ones for al-Ma’thurat stream from the ', a('Internet Archive', 'https://archive.org/details/qidmatsurat'), ', which does not name the reciter. Neither page says who gave permission, so this site only plays them from there and keeps no copy. A computer turned each recording into text and compared it with the words here, but nobody has listened to them all. Some begin with a short introduction. A dua with no matching recording has no Listen button.'),
      h('h2', {}, 'For those who have passed'),
      h('p', {}, 'The long dua is Muslim 963, as printed in Hisn al-Muslim no. 156. The hadith is worded for a man. For a woman, this site changed only the ending of 14 words from “him” to “her”. No scholar has checked that version.'),
      h('h2', {}, 'Salatul Tunjina'),
      h('p', {}, 'This is a later salawat, not a hadith. Al-Sakhawi records it in al-Qawl al-Badiʿ from al-Fakihani, who heard it from Shaykh Musa al-Darir, who saw it in a dream. The Arabic was checked against a scan of the printed page (p. 415). The vowelled text and transliteration are from ', a('HadithAnswers', 'https://islamqa.org/hanafi/hadithanswers/154943/durud-tunjina/'), '. Other books carry slightly longer wordings. No published English translation could be verified, so the meaning is left out.'),
      h('h2', {}, 'Sets and duas'),
      h('ul', {},
        h('li', {}, 'Hisn al-Muslim, by Saʿid al-Qahtani: from ', a('Hisn-Muslim-Json', 'https://github.com/wafaaelmaandy/Hisn-Muslim-Json'), ' and ', a('hisn_almuslim_json', 'https://github.com/rn0x/hisn_almuslim_json'), ', compared with each other. The second gave the source notes. Neither states a licence for the book itself. A few corrections and shorter wordings of mine are marked where they appear.'),
        h('li', {}, 'Al-Ma’thurat, the short version by Hasan al-Banna: from ', a('Mathurat', 'https://github.com/adiman-dev/Mathurat'), ', free to use. I compared the order and the counts with a printed edition by eye. Two wordings follow the hadith where the copies differ.'),
        h('li', {}, 'Manzil: the verses collected by Muhammad Talha al-Kandhlawi, shown from Tanzil’s text.'),
        h('li', {}, 'Where it says “written for this site”, the transliteration or meaning was prepared by Claude, the AI that built the site. It has not been checked by a scholar.')),
      h('h2', {}, 'Hadith'),
      h('p', {}, 'Eleven books are from ', a('HadithsJSONFormat', 'https://github.com/CheeseWithSauce/HadithsJSONFormat'), ' and the two forties and the Muwatta are from ', a('Hadith API', 'https://github.com/fawazahmed0/hadith-api'), '. Both take their text and grades from sunnah.com. The files are offered freely, but the rights of each English translator are not stated, so this copy is for personal use.'),
      h('p', {}, 'Grades are shown as the source gives them. Some entries have none. Every hadith in Bukhari was matched by number with a second copy, and most of the other five main books were too. Entries with no text or no English were left out: 40 in the Muwatta and one in Muslim. Musnad Ahmad, ad-Darimi and Mishkat are not here because the copies I found were incomplete or mostly ungraded.'),
      h('h2', {}, 'Topics'),
      h('p', {}, 'Claude chose the verses, hadiths and duas for each topic and read each one for fit. This is not a scholar’s selection. No hadith marked weak was used, and those outside Bukhari and Muslim all carry a grade.'),
      h('h2', {}, 'Sunnah acts'),
      h('p', {}, 'Each one shows the hadith it comes from. Reciting Surah al-Kahf on Fridays is not in the list, because its narration is not in the books here and I could not check it. Reminders go into your phone’s own calendar; this site sends nothing. Islamic dates follow the Umm al-Qura calendar.'),
      h('h2', {}, 'Islamic calendar'),
      h('p', {}, 'Dates come from Saudi Arabia’s Umm al-Qura calendar, as built into your phone. The marked days link to a hadith in the books on this site. Dates people differ on, such as the Prophet’s ﷺ birthday and the Night Journey, are not marked.'),
      h('h2', {}, 'Learn to pray'),
      h('p', {}, 'Each step links to the hadith or verse it comes from. The adhan and iqamah follow Abu Dawud 499 and 500, letter for letter. The drawings were made for this site. A teacher is still the best way to check your prayer.'),
      h('h2', {}, 'Memorising'),
      h('p', {}, a('Tilawa', 'https://github.com/yazinsai/tilawa'), ' version 3.1.0 (MIT licence) with ', a('ONNX Runtime', 'https://github.com/microsoft/onnxruntime'), ' (MIT licence, ', a('text', 'voice/LICENSE-onnxruntime.txt'), ') follows your voice on your own phone. Nothing you say is recorded or sent, and its usage reports are turned off. In its makers’ test with real learners it caught 42 of 70 mistakes, and about 9 in 10 of the mistakes it reported were real. It does not support children’s voices or very fast reading. ', a('Licence', 'voice/LICENSE-tilawa.txt'), ' and ', a('notices', 'voice/NOTICE-tilawa.md'), '.'),
      h('h2', {}, 'Fonts'),
      h('p', {}, 'Amiri Quran and Source Sans 3, both under the SIL Open Font License.')));
}

/* ---------- routing ---------- */
const TABS = [['today', 'Today', 'today'], ['quran', 'Quran', 'book'], ['adhkar', 'Adhkar', 'beads'], ['hadith', 'Hadith', 'quote'], ['topics', 'Topics', 'tag']];
const UNDER = { edit: 'adhkar', mine: 'adhkar', set: 'adhkar', memorise: 'quran', juz: 'quran', learn: 'today', sunnah: 'today', loved: 'adhkar', calendar: 'today', saved: '', settings: '', about: '', install: '' };
const scrolls = {};
let current = null;
function route(fresh = true) {
  const [, page = 'today', x, y, z] = (location.hash || '#/today').split('/');
  watcher?.(); watcher = null; leavePractice();
  let el;
  if (page === 'quran' && isRef({ s: +x, a: 1 })) el = pageSurah(+x, isRef({ s: +x, a: +y }) ? +y : 0);
  else if (page === 'juz') el = +x >= 1 && +x <= 30 && Number.isInteger(+x) ? pageJuz(+x, +y, +z) : pageJuzList();
  else if (page === 'edit') el = x ? pageForm(decodeURIComponent(x)) : pageEdit();
  else if (page === 'hadith') el = y ? pageChapter(x, +y, z === undefined ? 0 : +z) : x ? pageBook(x) : pageHadith();
  else if (page === 'topics') el = x ? pageTopic(x) : pageTopics();
  else if (page === 'set') el = pageSet(x, y);
  else if (page === 'calendar') el = pageCalendar(x);
  else if (page === 'loved') el = pageLoved();
  else if (page === 'sunnah') el = x ? pageAct(x) : pageSunnah();
  else if (page === 'learn') el = x ? pageSection(x, y === undefined ? null : +y) : pageLearn();
  else if (page === 'memorise') el = isRef({ s: +x, a: +y }) && isRef({ s: +x, a: +z }) && +z >= +y ? pagePractice(+x, +y, +z) : pageMemorise();
  else el = ({ quran: pageQuran, adhkar: pageHub, mine: () => pageAdhkar(x), saved: pageSaved, settings: pageSettings, about: pageAbout, install: pageInstall }[page] || pageToday)();
  app.replaceChildren(...[el].flat());
  const tab = UNDER[page] ?? (TABS.some((t) => t[0] === page) ? page : 'today');
  $('#tabs').replaceChildren(...TABS.map(([k, l, i]) => h('a', { href: '#/' + k, 'aria-current': k === tab ? 'page' : null }, icon(i), l)));
  document.title = (app.querySelector('h1')?.textContent || 'Today') + ' · Daily Quran';
  if (fresh) { scrollTo(0, scrolls[location.hash] && !y ? scrolls[location.hash] : 0); if (current !== null) app.focus({ preventScroll: true }); }
  if (fresh) [el].flat()[0]?.after_?.();
  current = location.hash;
  drawPlayer();
}
addEventListener('scroll', () => { if (current === location.hash && /^#\/(quran|juz|saved|adhkar|topics|learn|sunnah|memorise|hadith(\/[a-z]+)?|topics\/\w+|set\/\w+)$/.test(current)) scrolls[current] = scrollY; }, { passive: true });
history.scrollRestoration = 'manual';

let seen;
const stamp = () => JSON.stringify([session(), document.documentElement.dataset.theme]);
function refresh() { // the day, or morning and evening, may have changed while the page slept
  if (!S) return;
  window.applyTheme(S.theme);
  if (stamp() === seen) return;
  seen = stamp();
  if (/^(#\/today|#\/adhkar|#\/mine.*|)$/.test(location.hash)) route(false);
}

(async () => {
  try { await loadData(); } catch (e) {
    app.replaceChildren(h('div', { class: 'pad' }, h('h1', {}, 'Not ready yet'), h('p', { class: 'pad1' }, e.message === 'incomplete' ? 'The Quran text did not arrive complete, so nothing is shown.' : 'The text could not load. Connect to the internet and try again.'), btn('Try again', () => location.reload())));
    return;
  }
  let raw = null; try { raw = JSON.parse(localStorage.getItem(KEY)); } catch {}
  S = sanitise(raw); applyPrefs(); seen = stamp(); route();
  addEventListener('hashchange', () => route());
  addEventListener('storage', (e) => { if (e.key === KEY && e.newValue) { try { S = sanitise(JSON.parse(e.newValue)); applyPrefs(); } catch {} } });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(refresh, 60000);
  navigator.storage?.persist?.().catch(() => {});
  keepFresh();
})();

export { $, h, icon, iconBtn, btn, toast, session, S, save, surahs, library, name, num, href, arabic, arabicText, arabicEl, latinEl, englishEl, quranRange, dhikrBody, dhikrTags, listenAll, refLinks, BOOKS, counter, counts, mine, forPeriod, editable, period, play, playLoop, stop, playBtn, markBtn, gear, topBar, verseRow, route, get, plain, plainAr, Q, isRef, basmalaOf, drawPlayer };
