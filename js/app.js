// Daily Quran. Plain JavaScript, no build step, no tracking. Saved data stays in localStorage.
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

/* ---------- Lagos time ---------- */
const MORNING = 4 * 60, EVENING = 15 * 60 + 30;
function lagos(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, min: p.hour * 60 + +p.minute };
}
// After midnight still belongs to the evening that began the day before.
function session() {
  const now = lagos();
  const period = now.min >= MORNING && now.min < EVENING ? 'm' : 'e';
  const day = now.min < MORNING ? lagos(new Date(Date.now() - 86400000)).date : now.date;
  return { period, day, date: now.date };
}

/* ---------- saved state ---------- */
const DEFAULTS = { v: 1, theme: 'auto', ar: 32, en: 18, translit: true, keep: false, bookmarks: [], last: null, daily: { s: 1, a: 1, done: null }, adhkar: null, counts: { day: '', m: {}, e: {} }, backup: null };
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
  o.translit = x.translit !== false; o.keep = x.keep === true;
  if (Array.isArray(x.bookmarks)) {
    const seen = new Set();
    for (const b of x.bookmarks) if (isRef(b) && !seen.has(b.s + ':' + b.a)) { seen.add(b.s + ':' + b.a); o.bookmarks.push({ s: b.s, a: b.a }); }
  }
  if (isRef(x.last)) o.last = { s: x.last.s, a: x.last.a };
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
  return o;
}
let S;
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch { toast('Your phone would not save that. Storage may be full or blocked.'); }
}

/* ---------- Quran and adhkar data ---------- */
const FIELDS = ['title', 'ar', 'translit', 'meaning', 'source'];
let Q = [], E = [], searchText = [], base = {}, original = [], pool = [], meta = {};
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
  const [su, ar, en, ad, se] = await Promise.all([get('data/surahs.json', 'json'), get('data/quran-uthmani.txt', 'text'), get('data/quran-en.json', 'json'), get('data/adhkar.json', 'json'), get('data/quran-search.txt', 'text')]);
  surahs = su; Q = parseVerses(ar); E = [null, ...en.surahs.map((s) => [null, ...s])];
  meta = en; pool = ad.pool; original = ad.mine;
  base = Object.fromEntries(ad.mine.map((d) => [d.id, d]));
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
const mine = () => (S.adhkar || original.map((d) => ({ id: d.id, when: 'b' }))).map((i) => {
  const d = { ...(base[i.id] || {}), ...i };
  d.custom = !base[i.id];
  d.edited = !d.custom && FIELDS.some((f) => i[f] !== undefined && i[f] !== (base[i.id][f] || ''));
  return d;
});
const forPeriod = (p) => mine().filter((d) => d.when === 'b' || d.when === p);
const editable = () => (S.adhkar ||= original.map((d) => ({ id: d.id, when: 'b' })));
function counts(p) {
  const { day } = session();
  if (S.counts.day !== day) { S.counts = { day, m: {}, e: {} }; }
  return S.counts[p];
}
let chosen = null; // a period she switched to by hand; forgotten when the time of day changes
const period = () => { const p = session().period; if (chosen && chosen.from !== p) chosen = null; return chosen ? chosen.p : p; };

function dhikrBody(d) {
  const out = [];
  if (d.quran && !d.ar) {
    const { s, a, b } = quranRange(d.quran);
    if (d.basmala) out.push(h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, Q[1][1]));
    const ar = h('p', { class: 'ar', lang: 'ar', dir: 'rtl' });
    for (let i = a; i <= b; i++) ar.append(...arabicText(s, i), ' ');
    out.push(ar);
    if (d.translit && S.translit) out.push(h('p', { class: 'tl' }, d.translit));
    if (d.meaning) out.push(h('p', { class: 'en' }, d.meaning));
    else for (let i = a; i <= b; i++) out.push(englishEl(s, i));
  } else {
    if (d.ar) out.push(h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, d.ar));
    if (d.translit && S.translit) out.push(h('p', { class: 'tl' }, d.translit));
    out.push(d.meaning ? h('p', { class: 'en' }, d.meaning) : h('p', { class: 'src' }, d.custom ? 'No meaning added.' : 'Meaning: left out, because no published translation could be verified. You can add one with Edit my set.'));
  }
  out.push(h('p', { class: 'src' }, d.source ? 'Source: ' + d.source : 'No source added.'));
  return out;
}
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
const urlOf = (t) => (t.a ? `https://everyayah.com/data/Alafasy_128kbps/${pad(t.s)}${pad(t.a)}.mp3` : `https://download.quranicaudio.com/quran/mishaari_raashid_al_3afaasee/${pad(t.s)}.mp3`);
function play(s, a) {
  if (track && track.s === s && track.a === a && !audio.error) { if (audio.paused) start(); else audio.pause(); return; }
  track = { s, a }; audio.src = urlOf(track); start();
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: name(s) + (a ? ` ${s}:${a}` : ''), artist: 'Mishary Alafasy' });
}
function start() {
  audio.play().catch((e) => { if (e.name === 'NotAllowedError') toast('Tap play again to start the audio.'); });
  drawPlayer();
}
function step(d) {
  if (!track?.a) return;
  const a = track.a + d;
  if (a < 1 || a > surahs[track.s - 1][4]) return;
  play(track.s, a);
  $(`#v${a}`)?.closest(`[data-s="${track.s}"]`) && $(`#v${a}`).scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function stop() { audio.pause(); audio.removeAttribute('src'); track = null; drawPlayer(); }
audio.addEventListener('ended', () => { if (track?.a && S.keep && track.a < surahs[track.s - 1][4]) step(1); else drawPlayer(); });
audio.addEventListener('error', () => { if (!track) return; stop(); toast(navigator.onLine ? 'The recitation did not load. Please try again.' : 'Audio needs the internet. The text still works offline.'); });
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
    const me = track && b.dataset.play === `${track.s}:${track.a || ''}`;
    b.querySelector('svg').replaceWith(icon(me && on ? 'pause' : 'play'));
    b.closest('.verse')?.classList.toggle('now', !!me);
    const l = b.querySelector('span'); if (l) l.textContent = me && on ? 'Pause' : 'Play surah';
    b.setAttribute('aria-label', (me && on ? 'Pause ' : 'Play ') + (b.dataset.play.endsWith(':') ? 'surah ' + name(+b.dataset.play.split(':')[0]) : 'verse ' + b.dataset.play));
  });
  if (!track) return;
  el.replaceChildren(...[
    iconBtn(on ? 'pause' : 'play', on ? 'Pause' : 'Play', () => (on ? audio.pause() : start())),
    h('div', { class: 'grow' }, track.a ? `Verse ${track.s}:${track.a}` : name(track.s), h('small', {}, on && audio.readyState < 3 ? 'Loading…' : track.a ? 'Alafasy' : 'Mishary Alafasy')),
    track.a && h('button', { type: 'button', class: 'keep', 'aria-pressed': String(S.keep), onclick: () => { S.keep = !S.keep; save(); drawPlayer(); } }, 'Keep going'),
    track.a && iconBtn('back', 'Previous verse', () => step(-1), { disabled: track.a === 1 }),
    track.a && iconBtn('next', 'Next verse', () => step(1), { disabled: track.a === surahs[track.s - 1][4] }),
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
const gear = () => h('a', { class: 'icon', href: '#/settings', 'aria-label': 'Settings' }, icon('gear'));

function continueCard() {
  if (!S.last) return null;
  return h('a', { class: 'cont', href: href(S.last.s, S.last.a) }, icon('book'), h('span', { class: 'grow' }, h('b', {}, 'Continue where I stopped'), h('br'), h('span', { class: 'soft' }, `${name(S.last.s)}, verse ${S.last.a}`)), icon('next'));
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
  const date = new Intl.DateTimeFormat('en-GB', { timeZone: 'Africa/Lagos', weekday: 'long', day: 'numeric', month: 'long' }).format(new Date());
  const isDone = S.daily.done === session().date;
  const card = h('div', { 'aria-live': 'polite' });
  const give = h('button', { type: 'button', class: 'btn', onclick: () => { giveOne(card); give.textContent = 'Another one'; } }, 'Give me one');
  const items = forPeriod(per), c = counts(per);
  return [
    h('header', { class: 'sky' }, h('div', { class: 'in' }, h('div', {}, h('h1', {}, 'As-salamu alaykum'), h('p', {}, date)), gear()), sky(night)),
    h('section', { class: 'block' },
      h('h2', {}, 'Today’s verses'),
      h('p', { class: 'soft' }, `${name(p.s)} ${p.s}:${p.a}${p.b > p.a ? '–' + p.b : ''}`),
      h('div', { class: 'passage' },
        p.a === 1 && p.s !== 1 && p.s !== 9 && h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, basmalaOf(p.s, 1)),
        Array.from({ length: p.b - p.a + 1 }, (_, i) => p.a + i).map((a) => h('div', {}, arabicEl(p.s, a), englishEl(p.s, a), h('div', { class: 'vbar' }, h('span', { class: 'n' }), playBtn(p.s, a), markBtn(p.s, a))))),
      isDone
        ? h('div', { class: 'row' }, h('p', { class: 'grow' }, 'Read for today. The next verses come tomorrow.'), btn('Read more now', () => { S.daily = { ...p.next, done: null }; save(); route(true); }, 'btn light'))
        : h('div', { class: 'row' }, btn('Done', () => { S.daily.done = session().date; save(); const y = scrollY; route(false); scrollTo(0, y); }), h('a', { class: 'btn light', href: href(p.s, p.a) }, 'Open in the Quran')),
      continueCard()),
    h('section', { class: 'block' },
      h('h2', {}, per === 'm' ? 'Morning adhkar' : 'Evening adhkar'),
      h('ul', { class: 'list' }, items.map((d) => {
        const n = c[d.id] || 0, done = d.count ? n >= d.count : n > 0;
        return h('li', {}, h('a', { href: '#/adhkar/' + d.id }, h('span', { class: 'grow' }, d.title), h('span', { class: 'count' + (done ? ' done' : '') }, d.count ? `${n} of ${d.count}` : String(n || 'any number'), done && icon('check'))));
      })),
      h('p', { class: 'pad0' }, h('a', { class: 'btn', href: '#/adhkar' }, 'Open adhkar'))),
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
  return h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Quran'), gear()), box, cont, out);
}

let watcher;
function pageSurah(s, a) {
  const c = surahs[s - 1];
  const verse = (n) => {
    const menu = h('div', { class: 'vmenu', hidden: true },
      btn('Start my daily verses here', () => { const old = S.daily; S.daily = { s, a: n, done: null }; save(); menu.hidden = true; toast(`Daily verses now start at ${s}:${n}.`, 'Undo', () => { S.daily = old; save(); }); }, 'btn light'),
      btn('Copy', async () => { menu.hidden = true; try { await navigator.clipboard.writeText(`${arabic(s, n)}\n\n${E[s][n][0].replace(/\[\d+\]/g, '')}\n\nQuran ${s}:${n}. Saheeh International`); toast('Copied.'); } catch { toast('Copying is blocked in this browser.'); } }, 'btn light'));
    return h('article', { class: 'verse', id: 'v' + n, 'data-a': n, 'data-s': s, 'aria-label': `Verse ${n}` },
      h('div', { class: 'vbar' }, h('span', { class: 'n' }, `${s}:${n}`), playBtn(s, n), markBtn(s, n), iconBtn('more', `More for verse ${n}`, () => { menu.hidden = !menu.hidden; })),
      menu, arabicEl(s, n), englishEl(s, n));
  };
  const all = Array.from({ length: c[4] }, (_, i) => i + 1);
  const jump = h('select', { id: 'jump', 'aria-label': 'Go to verse', onchange: (e) => { location.replace(href(s, e.target.value)); } }, h('option', { value: '' }, 'Go to verse'), all.map((n) => h('option', { value: n }, n)));
  const page = h('div', {},
    h('div', { class: 'top' }, h('a', { class: 'icon', href: '#/quran', 'aria-label': 'All surahs' }, icon('back')), h('h1', {}, c[1]), gear()),
    h('header', { class: 'surahhead' }, h('p', { class: 'sura', lang: 'ar' }, c[0]), h('p', {}, c[2]), h('p', { class: 'soft small' }, `${c[4]} verses · ${c[3]}`),
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn', 'data-play': `${s}:`, onclick: () => play(s) }, icon('play'), h('span', {}, 'Play surah')), jump),
      s !== 1 && s !== 9 && h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, basmalaOf(s, 1))),
    all.map(verse),
    h('div', { class: 'pad row' }, s > 1 && h('a', { class: 'btn light', href: href(s - 1) }, name(s - 1)), h('span', { class: 'grow' }), s < 114 && h('a', { class: 'btn', href: href(s + 1) }, name(s + 1))));
  // Remember the verse at the top of the screen once she has rested on it.
  let t;
  const note = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      if (!page.isConnected) return;
      const el = [...page.querySelectorAll('.verse')].find((v) => v.getBoundingClientRect().bottom > 130);
      if (el) { S.last = { s, a: +el.dataset.a }; save(); }
    }, 900);
  };
  addEventListener('scroll', note, { passive: true }); watcher = () => { clearTimeout(t); removeEventListener('scroll', note); };
  note();
  page.after_ = () => {
    if (!a) return;
    const go = () => page.querySelector('#v' + a)?.scrollIntoView({ block: 'start' });
    go(); requestAnimationFrame(() => { go(); setTimeout(go, 120); });
  };
  return page;
}

function pageAdhkar(id) {
  const p = period();
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Time of day' }, [['m', 'Morning'], ['e', 'Evening']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === p), onclick: () => { chosen = { p: k, from: session().period }; route(false); } }, l)));
  const items = forPeriod(p);
  const page = h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Adhkar'), h('a', { class: 'btn light', href: '#/edit' }, 'Edit my set')), seg,
    items.length ? items.map((d) => h('article', { class: 'dhikr', id: 'd-' + d.id }, h('h2', {}, d.title), dhikrTags(d), dhikrBody(d), counter(d, p))) : h('p', { class: 'pad' }, 'Nothing here yet. Use Edit my set to add a dhikr.'));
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
  return h('div', {}, h('div', { class: 'top' }, h('a', { class: 'icon', href: '#/adhkar', 'aria-label': 'Back to adhkar' }, icon('back')), h('h1', {}, 'Edit my set'), h('span', { class: 'icon' })),
    h('div', { class: 'page' }, h('a', { class: 'btn', href: '#/edit/new' }, 'Add a dhikr'), list,
      h('p', { class: 'pad1' }, btn('Restore the original set', () => { const old = S.adhkar; const own = (old || []).filter((x) => !base[x.id]); S.adhkar = own.length ? [...original.map((d) => ({ id: d.id, when: 'b' })), ...own] : null; save(); draw(); toast('Original set restored. Anything you added is kept.', 'Undo', () => { S.adhkar = old; save(); draw(); }); }, 'btn light'))));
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
  return h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Saved'), gear()), continueCard(),
    S.bookmarks.length ? h('ul', { class: 'list' }, S.bookmarks.map((b) => verseRow(b.s, b.a, markBtn(b.s, b.a, () => route(false))))) : h('p', { class: 'pad1 soft' }, 'No bookmarks yet. Tap the ribbon beside any verse to keep it here.'));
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
      h('section', { class: 'set' }, h('h2', {}, 'Text size'), h('div', { class: 'note' }, h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, Q[1][1]), h('p', { class: 'en' }, E[1][1][0].replace(/\[\d+\]/g, ''))), size('ar', 'Arabic', 4, 24, 56), size('en', 'English', 2, 16, 28)),
      h('section', { class: 'set' }, h('h2', {}, 'Light and dark'), h('div', { class: 'seg' }, [['auto', 'By time'], ['light', 'Light'], ['dark', 'Dark']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(S.theme === k), onclick: () => { S.theme = k; redo(); } }, l))), h('p', { class: 'soft small pad1' }, 'By time is dark from 7pm to 6:30am in Lagos.')),
      h('section', { class: 'set' }, h('h2', {}, 'Transliteration'), h('div', { class: 'seg' }, [[true, 'Show'], [false, 'Hide']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(S.translit === k), onclick: () => { S.translit = k; redo(); } }, l)))),
      h('section', { class: 'set' }, h('h2', {}, 'Backup'), h('p', { class: 'soft' }, 'Your bookmarks, place, counts and adhkar live only in this browser. Export a file to keep a copy or move to another phone.'), h('div', { class: 'row pad1' }, btn('Export', exportData), btn('Import', () => pick.click(), 'btn light'), pick), S.backup && h('p', { class: 'soft small' }, 'Last export: ' + S.backup)),
      h('p', { class: 'pad1' }, h('a', { class: 'btn light', href: '#/about' }, 'About and sources'))));
}

function pageAbout() {
  const a = (t, u) => h('a', { href: u, rel: 'noopener noreferrer', target: '_blank' }, t);
  return h('div', {}, h('div', { class: 'top' }, h('a', { class: 'icon', href: '#/settings', 'aria-label': 'Back to settings' }, icon('back')), h('h1', {}, 'About'), h('span', { class: 'icon' })),
    h('div', { class: 'page about' },
      h('p', {}, 'A personal site for daily Quran and adhkar. No login, no tracking. Text works offline after the first visit; audio streams.'),
      h('h2', {}, 'Quran, Arabic'),
      h('p', {}, a('Tanzil Project', 'https://tanzil.net'), ', Uthmani text, version 1.1. Tanzil Quran Text, Copyright (C) 2007-2021 Tanzil Project, Creative Commons Attribution 3.0. The text is unchanged. The opening Bismillah of each surah is shown on its own line.'),
      h('p', {}, 'Checked: 114 surahs and 6,236 verses, none missing or empty. Every verse was compared with the King Fahd Complex Hafs text (from Quranpedia). They agree, leaving aside alif, waw, ya and vowel marks, which the two editions encode differently.'),
      h('h2', {}, 'Quran, English'),
      h('p', {}, 'Saheeh International, published by Noor International Center, from ', a('QuranEnc.com', 'https://quranenc.com/en/browse/english_saheeh'), ', version 1.1.2. Used unchanged under ', a('QuranEnc’s terms', 'https://quranenc.com/en/home/api'), '. Tap a small number in the text to read its footnote. Footnote 403, at 7:143, is missing from the source file. No translation replaces the Arabic.'),
      h('h2', {}, 'Recitation'),
      h('p', {}, 'Mishary Alafasy. Single verses stream from ', a('EveryAyah', 'https://everyayah.com'), ', whole surahs from ', a('QuranicAudio', 'https://quranicaudio.com'), '. I found no written licence for these recordings, so this site only links to them and keeps no copies.'),
      h('h2', {}, 'Adhkar'),
      h('ul', {},
        h('li', {}, 'Quran passages: Arabic from Tanzil, meaning from Saheeh International.'),
        h('li', {}, a('Morning and Evening Adhkar Database', 'https://github.com/Seen-Arabic/Morning-And-Evening-Adhkar-DB'), ' (MIT licence), based on Hisn al-Muslim: other Arabic, transliteration, meanings and source notes.'),
        h('li', {}, a('Hadith API', 'https://github.com/fawazahmed0/hadith-api'), ' (public domain dedication): used to check each hadith text, letter for letter without vowel marks, against Bukhari, Muslim, Abu Dawud, Tirmidhi and Ibn Majah.'),
        h('li', {}, 'Sayyidul Istighfar follows the wording of Bukhari 6306. The dataset had left out one word, “laka”, before “bidhanbi”.'),
        h('li', {}, 'The meaning of Bismilladhi la yadurru is from Tirmidhi 3388, because the dataset had mistranslated as-Samiʿ, the All-Hearing.'),
        h('li', {}, 'Transliteration of Quran duas under “Give me one” is from ', a('Tanzil', 'https://tanzil.net/trans/'), ', for non-commercial use, with its formatting removed.')),
      h('h2', {}, 'Salatul Tunjina'),
      h('p', {}, 'This is a later salawat, not a hadith. Al-Sakhawi records it in al-Qawl al-Badiʿ from al-Fakihani, who heard it from Shaykh Musa al-Darir, who saw it in a dream. The Arabic was checked against a scan of the printed page (p. 415). The vowelled text and transliteration are from ', a('HadithAnswers', 'https://islamqa.org/hanafi/hadithanswers/154943/durud-tunjina/'), '. Other books carry slightly longer wordings. No published English translation could be verified, so the meaning is left out.'),
      h('h2', {}, 'Fonts'),
      h('p', {}, 'Amiri Quran and Source Sans 3, both under the SIL Open Font License.')));
}

/* ---------- routing ---------- */
const TABS = [['today', 'Today', 'today'], ['quran', 'Quran', 'book'], ['adhkar', 'Adhkar', 'beads'], ['saved', 'Saved', 'mark']];
const scrolls = {};
let current = null;
function route(fresh = true) {
  const [, page = 'today', x, y] = (location.hash || '#/today').split('/');
  watcher?.(); watcher = null;
  let el;
  if (page === 'quran' && isRef({ s: +x, a: 1 })) el = pageSurah(+x, isRef({ s: +x, a: +y }) ? +y : 0);
  else if (page === 'edit') el = x ? pageForm(decodeURIComponent(x)) : pageEdit();
  else el = ({ quran: pageQuran, adhkar: () => pageAdhkar(x), saved: pageSaved, settings: pageSettings, about: pageAbout }[page] || pageToday)();
  app.replaceChildren(...[el].flat());
  const tab = page === 'edit' ? 'adhkar' : page;
  $('#tabs').replaceChildren(...TABS.map(([k, l, i]) => h('a', { href: '#/' + k, 'aria-current': k === tab || (k === 'today' && !['quran', 'adhkar', 'saved', 'settings', 'about'].includes(tab)) ? 'page' : null }, icon(i), l)));
  document.title = (app.querySelector('h1')?.textContent || 'Today') + ' · Daily Quran';
  if (fresh) { scrollTo(0, scrolls[location.hash] && !y ? scrolls[location.hash] : 0); if (current !== null) app.focus({ preventScroll: true }); }
  if (fresh) el.after_?.();
  current = location.hash;
  drawPlayer();
}
addEventListener('scroll', () => { if (current === location.hash && ['#/quran', '#/saved'].includes(current)) scrolls[current] = scrollY; }, { passive: true });
history.scrollRestoration = 'manual';

let seen;
const stamp = () => JSON.stringify([session(), document.documentElement.dataset.theme]);
function refresh() { // the day, or morning and evening, may have changed while the page slept
  if (!S) return;
  window.applyTheme(S.theme);
  if (stamp() === seen) return;
  seen = stamp();
  if (/^(#\/today|#\/adhkar.*|)$/.test(location.hash)) route(false);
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
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
