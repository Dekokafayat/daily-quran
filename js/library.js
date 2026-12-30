// Adhkar sets, duas by occasion, the hadith books and the topics.
import { h, icon, iconBtn, btn, toast, session, S, save, library, name, href, arabicEl, latinEl, englishEl, quranRange, dhikrBody, dhikrTags, listenAll, counter, counts, mine, forPeriod, editable, period, playBtn, markBtn, gear, topBar, route, get, plain, plainAr, basmalaOf } from './app.js';

/* ---------- adhkar ---------- */
const occasions = () => library.occasions.flatMap((g) => g.sets);
const findSet = (id) => { const s = library.sets.find((x) => x.id === id), o = occasions().find((x) => x.id === id); return s?.items ? s : o && { ...o, ...s, items: o.items }; };
const row = (link, title, sub, extra) => h('li', {}, h('a', { href: link }, h('span', { class: 'grow' }, h('b', {}, title), sub && [h('br'), h('span', { class: 'soft small' }, sub)]), extra, icon('next')));
let duaQuery = '';
export function pageHub() {
  const p = period(), items = forPeriod(p), c = counts(p);
  const done = items.filter((d) => (c[d.id] || 0) >= (d.count || 1)).length;
  const out = h('div');
  const draw = () => {
    const q = plain(duaQuery).trim();
    const groups = library.occasions.map((g) => ({ ...g, sets: g.sets.filter((s) => !q || plain(s.title + ' ' + g.title).includes(q) || s.items.some((d) => plain((d.meaning || '') + ' ' + (d.translit || '')).includes(q))) })).filter((g) => g.sets.length);
    out.replaceChildren(...(groups.length ? groups.map((g) => h('details', { class: 'fold', open: !!q }, h('summary', {}, h('span', { class: 'grow' }, g.title), icon('down')), h('ul', { class: 'list' }, g.sets.map((s) => row('#/set/' + s.id, s.title, s.items.length > 1 ? s.items.length + ' duas' : ''))))) : [h('p', { class: 'soft pad1' }, 'Nothing found. Try one word, like “travel” or “debt”.')]));
  };
  draw();
  return h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Adhkar'), gear()),
    h('a', { class: 'hero', href: '#/mine' }, h('span', { class: 'grow' }, h('b', {}, 'My daily set'), h('span', {}, `${p === 'm' ? 'Morning' : 'Evening'} · ${done} of ${items.length} done`)), icon('next')),
    h('h2', { class: 'gap' }, 'Sets'),
    h('ul', { class: 'list' }, library.sets.map((s) => { const x = findSet(s.id); return row('#/set/' + s.id, s.title, `${x.items.length} to read`); })),
    h('ul', { class: 'list' }, row('#/loved', 'For those who have passed away', 'Duas to say for them every day')),
    h('h2', { class: 'gap' }, 'Duas for every occasion'),
    h('input', { type: 'search', class: 'search', placeholder: 'Travel, debt, sleep…', 'aria-label': 'Search duas', autocomplete: 'off', value: duaQuery, oninput: (e) => { duaQuery = e.target.value; draw(); } }), out);
}
function addBtn(d) {
  const has = () => mine().some((x) => x.id === d.id);
  const b = btn('', () => {
    if (has()) { location.hash = '#/mine/' + d.id; return; }
    editable().push({ id: d.id, when: d.when || 'b' }); save(); paint();
    toast('Added to my daily set.', 'Undo', () => { S.adhkar = S.adhkar.filter((x) => x.id !== d.id); save(); paint(); });
  }, 'small');
  const paint = () => { b.textContent = has() ? 'In my set' : 'Add to my set'; };
  paint();
  return b;
}
let half = null; // morning or evening wording, when she switches by hand
export function pageSet(id, at) {
  const set = findSet(id);
  if (!set) return pageHub();
  const occasion = id.startsWith('o'), p = session().period;
  const time = set.evening ? (half || p) : null;
  const items = time === 'e' ? set.evening : set.items;
  const seg = time && h('div', { class: 'seg', role: 'group', 'aria-label': 'Time of day' }, [['m', 'Morning'], ['e', 'Evening']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(k === time), onclick: () => { half = k; route(false); } }, l)));
  const counted = items.filter((d) => !d.note && (!occasion || d.count > 1));
  const page = h('div', {}, topBar(set.title, '#/adhkar', 'All adhkar'), h('div', { class: 'page' }, set.about && h('p', { class: 'soft' }, set.about), seg, listenAll(items),
    items.map((d, i) => h('article', { class: 'dhikr', id: 'd-' + d.id }, (d.title !== set.title || items.length > 1) && h('h2', {}, d.title !== set.title ? d.title : `${i + 1} of ${items.length}`), dhikrTags(d), dhikrBody(d), counted.includes(d) && counter(d, p), !d.note && h('div', { class: 'under' }, addBtn(d)))),
    counted.length > 0 && h('p', { class: 'pad1' }, btn('Start this set again', () => { const c = counts(p), old = { ...c }; for (const d of counted) delete c[d.id]; save(); route(false); scrollTo(0, 0); toast('Counters back to 0.', 'Undo', () => { Object.assign(counts(p), old); save(); route(false); }); }, 'btn light'))));
  page.after_ = () => { if (at) document.getElementById('d-' + at)?.scrollIntoView(); };
  return page;
}

/* ---------- hadith ---------- */
let books = null;
const loadBooks = async () => (books ||= await get('data/h/index.json', 'json'));
const chapter = (b, c) => get(`data/h/${b}/${c}.json`, 'json');
const offline = () => h('div', { class: 'pad1' }, h('p', {}, 'This part is not on your phone yet. Connect to the internet and open it once, then it works offline.'), h('p', { class: 'pad1' }, btn('Try again', () => route(false))));
// Shows the page straight away and fills it when the text arrives.
function later(box, job) {
  box.append(h('p', { class: 'soft pad1' }, 'Opening…'));
  return job().then((kids) => box.replaceChildren(...[kids].flat(9).filter(Boolean))).catch(() => box.replaceChildren(offline()));
}
const refName = (book, r) => `${book.name} ${/^\d+:/.test(r) ? r.replace(/^(\d+):(.*)$/, 'Book $1, Hadith $2') : r}`;
const isKept = (b, c, i) => S.hadith.some((x) => x.b === b && x.c === c && x.i === i);
export function hadithBtns(b, c, i, ref, ar, en) {
  const k = iconBtn('mark', '', () => {
    if (isKept(b, c, i)) { S.hadith = S.hadith.filter((x) => !(x.b === b && x.c === c && x.i === i)); toast('Removed from Saved.'); } else { S.hadith = [{ b, c, i, r: ref, t: en.replace(/^.{0,140}?(said|narrated|reported)[^A-Za-z"'“‘]{0,3}\s*/i, '').slice(0, 120) }, ...S.hadith]; toast('Saved.'); }
    save(); paint();
  });
  const paint = () => { const on = isKept(b, c, i); k.classList.toggle('on', on); k.setAttribute('aria-pressed', on); k.setAttribute('aria-label', 'Save ' + ref); };
  paint();
  return [btn('Copy', async () => { try { await navigator.clipboard.writeText(`${ar}\n\n${en}\n\n${ref}`); toast('Copied.'); } catch { toast('Copying is blocked in this browser.'); } }, 'small'), k];
}
export const hadithRow = (x) => h('li', {}, h('a', { href: `#/hadith/${x.b}/${x.c}/${x.i}` }, h('span', { class: 'grow' }, h('b', {}, x.r || 'Hadith'), x.t && [h('br'), h('span', { class: 'soft small' }, x.t + '…')]), icon('next')));
const trusted = { bukhari: 'Sahih', muslim: 'Sahih' };
function grade(b, g) {
  if (g) return h('p', { class: 'tag' + (/da'if|mawdu|munkar|weak|fabricat/i.test(g) ? ' weak' : '') }, g.replace(/Da'if/g, 'Weak (daʿif)').replace(/Mawdu'?/g, 'Fabricated (mawduʿ)'));
  return trusted[b] ? null : h('p', { class: 'tag none' }, b === 'nawawi' || b === 'qudsi' || b === 'riyadussalihin' ? 'Source and grade are in the text' : 'No grade given in this source');
}
const hadithCard = (book, c, i, [ref, g, ar, en]) => { const r = refName(book, ref); return h('article', { class: 'verse hadith', id: 'h' + i }, h('div', { class: 'vbar' }, h('span', { class: 'n' }, r), hadithBtns(book.id, c, i, r, ar, en)), grade(book.id, g), h('p', { class: 'ar small-ar', lang: 'ar', dir: 'rtl' }, ar), h('p', { class: 'en' }, en)); };

export function pageHadith() {
  const box = h('div');
  later(box, async () => { const b = await loadBooks(); return [
    S.place && (() => { const x = b.find((y) => y.id === S.place.b); return x?.ch[S.place.c - 1] && h('a', { class: 'cont', href: `#/hadith/${S.place.b}/${S.place.c}/${S.place.i}` }, icon('book'), h('span', { class: 'grow' }, h('b', {}, 'Continue where I stopped'), h('br'), h('span', { class: 'soft' }, `${x.name}, ${x.ch[S.place.c - 1][0]}`)), icon('next')); })(),
    h('ul', { class: 'list' }, b.map((x) => row(x.ch.length > 1 ? '#/hadith/' + x.id : `#/hadith/${x.id}/1`, x.name, `${x.about} · ${x.n.toLocaleString('en')}`)))]; });
  return h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Hadith'), gear()), h('p', { class: 'soft pad1' }, 'New to hadith? Start with the forty of an-Nawawi.'), box);
}

export function pageBook(id) {
  const box = h('div'), page = h('div', {}, h('div', {}), h('div', { class: 'page' }, box));
  later(box, async () => {
    const book = (await loadBooks()).find((x) => x.id === id);
    if (!book) throw 0;
    page.firstChild.replaceWith(topBar(book.name, '#/hadith', 'All books'));
    if (book.ch.length === 1) { location.replace(`#/hadith/${id}/1`); return []; }
    const out = h('div'), input = h('input', { type: 'search', class: 'search', placeholder: 'Chapter, hadith number or words', 'aria-label': 'Search ' + book.name, autocomplete: 'off' });
    let stopNow = 0;
    const list = (chs) => h('ul', { class: 'list' }, chs.map(([c, i]) => row(`#/hadith/${id}/${i}`, c[0], `${c[1]} hadith${c[1] === 1 ? '' : 's'}`)));
    const all = book.ch.map((c, i) => [c, i + 1]);
    const draw = () => {
      stopNow++;
      const q = input.value.trim();
      if (!q) { out.replaceChildren(list(all)); return; }
      const hits = all.filter(([c]) => plain(c[0]).includes(plain(q)));
      const number = /^\d+\w?$/.test(q);
      out.replaceChildren(h('p', { class: 'pad1' }, btn(number ? `Find hadith ${q}` : `Search every hadith for “${q}”`, () => deep(q, number))), number || !hits.length ? '' : list(hits));
    };
    const deep = async (q, number) => {
      const me = ++stopNow, found = [], status = h('p', { class: 'soft pad1', role: 'status' }, 'Searching…'), ul = h('ul', { class: 'list' });
      out.replaceChildren(status, ul);
      const isAr = /[\u0600-\u06ff]/.test(q), t = isAr ? plainAr(q) : plain(q);
      const like = (r) => (number ? r === q || r.replace(/[a-z]$/, '') === q || r.split(',').includes(q) || r.split(':')[1] === q : false);
      const n = parseInt(q, 10), near = number ? all.filter(([c]) => { const a = parseInt(c[2], 10), z = parseInt(c[3], 10); return !(n < a || n > z) || /:/.test(c[2]); }) : all;
      const todo = number && near.length ? near : all;
      try {
        for (let k = 0; k < todo.length; k += 4) {
          if (me !== stopNow || !out.isConnected) return;
          const got = await Promise.all(todo.slice(k, k + 4).map(([, i]) => chapter(id, i).then((rows) => [i, rows])));
          for (const [i, rows] of got) rows.forEach((r, j) => { if (number ? like(r[0]) : (isAr ? plainAr(r[2]) : plain(r[3])).includes(t)) { found.push(j); if (found.length <= 100) ul.append(h('li', {}, h('a', { href: `#/hadith/${id}/${i}/${j}` }, h('span', { class: 'grow' }, h('b', {}, refName(book, r[0])), h('br'), h('span', { class: 'soft small' }, snippet(r[3], isAr ? '' : t))), icon('next')))); } });
          status.textContent = `Searching… ${Math.min(k + 4, todo.length)} of ${todo.length} chapters`;
        }
        status.textContent = found.length ? `${found.length} found${found.length > 100 ? ', showing the first 100' : ''}` : 'Nothing found. Try a single word.';
      } catch { status.replaceWith(offline()); }
    };
    input.oninput = draw; input.onkeydown = (e) => { if (e.key === 'Enter' && input.value.trim()) deep(input.value.trim(), /^\d+\w?$/.test(input.value.trim())); };
    draw();
    return [h('p', { class: 'soft' }, `${book.about}. ${book.n.toLocaleString('en')} hadiths.`), input, out];
  });
  return page;
}
function snippet(en, t) { const i = t ? plain(en).indexOf(t) : 0, a = Math.max(0, i - 60); return (a ? '…' : '') + en.slice(a, a + 170) + '…'; }

const STEP = 20;
export function pageChapter(id, c, at = 0) {
  const box = h('div'), page = h('div', {}, topBar('Hadith', '#/hadith/' + id, 'Chapters'), box);
  later(box, async () => {
    const [bs, rows] = await Promise.all([loadBooks(), chapter(id, c)]);
    const book = bs.find((x) => x.id === id), one = book.ch.length === 1;
    page.firstChild.replaceWith(topBar(one ? book.name : book.ch[c - 1][0], one ? '#/hadith' : '#/hadith/' + id, 'Back'));
    document.title = (one ? book.name : book.ch[c - 1][0]) + ' · Daily Quran';
    at = Math.min(Math.max(0, at || 0), rows.length - 1);
    S.place = { b: id, c, i: at }; save();
    let from = at, to = Math.min(rows.length, at + STEP);
    const list = h('div', {}, rows.slice(from, to).map((r, k) => hadithCard(book, c, from + k, r)));
    const up = h('div', { class: 'pad row' }), down = h('div', { class: 'pad row' });
    const paint = () => {
      up.replaceChildren(from > 0 ? btn('Show earlier', () => { const a = Math.max(0, from - STEP), first = list.firstChild, y = first.getBoundingClientRect().top; list.prepend(...rows.slice(a, from).map((r, k) => hadithCard(book, c, a + k, r))); from = a; paint(); scrollBy(0, first.getBoundingClientRect().top - y); }, 'btn light') : '');
      down.replaceChildren(...(to < rows.length ? [btn(`Show more (${rows.length - to} left)`, () => { const b = Math.min(rows.length, to + STEP); list.append(...rows.slice(to, b).map((r, k) => hadithCard(book, c, to + k, r))); S.place = { b: id, c, i: to }; save(); to = b; paint(); }, 'btn light')] : c < book.ch.length ? [h('a', { class: 'btn', href: `#/hadith/${id}/${c + 1}` }, 'Next: ' + book.ch[c][0])] : []));
      up.hidden = from === 0;
    };
    paint();
    if (at === 0) scrollTo(0, 0);
    return [up, list, down];
  }).then(() => { if (at) requestAnimationFrame(() => page.querySelector('#h' + at)?.scrollIntoView({ block: 'start' })); });
  return page;
}

/* ---------- topics ---------- */
export function pageTopics() {
  return h('div', { class: 'page' }, h('div', { class: 'head' }, h('h1', {}, 'Topics'), gear()), h('p', { class: 'soft pad1' }, 'Verses, hadiths and duas for what is on your mind.'),
    h('div', { class: 'topics' }, library.themes.map((t) => h('a', { href: '#/topics/' + t.id }, t.title))),
    h('a', { class: 'cont', href: '#/learn' }, icon('beads'), h('b', { class: 'grow' }, 'Learn to pray, with pictures'), icon('next')));
}
export function pageTopic(id) {
  const t = library.themes.find((x) => x.id === id);
  if (!t) return pageTopics();
  const duas = t.d.map(findSet).filter(Boolean);
  const jump = (to) => btn(to, () => page.querySelector(`[data-part="${to}"]`).scrollIntoView({ behavior: 'smooth' }), 'btn light');
  const page = h('div', {}, topBar(t.title, '#/topics', 'All topics'), h('div', { class: 'pad row' }, jump('Verses'), t.h.length > 0 && jump('Hadiths'), duas.length > 0 && jump('Duas')),
    h('h2', { class: 'part', 'data-part': 'Verses' }, 'Verses'),
    t.q.map((r) => { const { s, a, b } = quranRange(r); return h('article', { class: 'verse' }, h('div', { class: 'vbar' }, h('a', { class: 'n', href: href(s, a) }, `${name(s)} ${r.replace('-', '–')}`), playBtn(s, a), markBtn(s, a)), basmalaOf(s, a) && h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, basmalaOf(s, a)), Array.from({ length: b - a + 1 }, (_, i) => a + i).map((n) => [arabicEl(s, n), latinEl(s, n), englishEl(s, n)])); }),
    t.h.length > 0 && [h('h2', { class: 'part', 'data-part': 'Hadiths' }, 'Hadiths'), t.h.map(hadithInline)],
    duas.length > 0 && [h('h2', { class: 'part', 'data-part': 'Duas' }, 'Duas'), h('div', { class: 'pad0 side' }, h('ul', { class: 'list' }, duas.map((s) => row('#/set/' + s.id, s.title, s.items.length > 1 ? s.items.length + ' duas' : ''))))],
    h('p', { class: 'pad soft small' }, 'Chosen for this site to help you find a starting place. It is not a scholar’s ruling, and each verse has more context in its surah.'));
  return page;
}
const NAMES = { bukhari: 'Sahih al-Bukhari', muslim: 'Sahih Muslim', abudawud: 'Abu Dawud', tirmidhi: 'Tirmidhi', nasai: 'Nasa’i', ibnmajah: 'Ibn Majah' };
// A hadith whose text travels with the page, so it works offline.
export const hadithInline = ([b, c, i, r, g, ar, en]) => { const full = `${NAMES[b]} ${r}`; return h('article', { class: 'verse hadith' }, h('div', { class: 'vbar' }, h('a', { class: 'n', href: `#/hadith/${b}/${c}/${i}` }, full), hadithBtns(b, c, i, full, ar, en)), grade(b, g), h('p', { class: 'ar small-ar', lang: 'ar', dir: 'rtl' }, ar), h('p', { class: 'en' }, en)); };
