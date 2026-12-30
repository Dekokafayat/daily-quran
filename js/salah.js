// The beginner's guide to prayer. Words come from data/salah.json, drawings from art.js.
import { h, icon, btn, S, save, library, dhikrBody, refLinks, name, href, quranRange, arabicEl, latinEl, englishEl, topBar, play, route, drawPlayer } from './app.js';
import { picture } from './art.js';

const ORDER = () => library.salah;
const steps = (s) => s.steps.length + (s.notes ? 1 : 0) + (s.table ? 1 : 0);
export function pageLearn() {
  const who = h('div', { class: 'seg', role: 'group', 'aria-label': 'Who to show in the pictures' }, [['w', 'Show a woman'], ['m', 'Show a man']].map(([k, l]) => h('button', { type: 'button', 'aria-pressed': String(S.figure === k), onclick: () => { S.figure = k; save(); route(false); } }, l)));
  const face = { ready: 'clean', wudu: 'hands', adhan: 'adhan', prayer: 'takbir', count: 'tashahhud', after: 'dua' };
  return h('div', {}, topBar('Learn to pray', '#/today'), h('div', { class: 'page' },
    h('p', {}, 'One small step at a time, from wudu to the final salam.'), who,
    h('div', { class: 'lessons' }, ORDER().map((s, i) => h('a', { href: s.link ? '#/set/' + s.link : '#/learn/' + s.id }, picture(face[s.id], S.figure), h('b', {}, `${i + 1}. ${s.title}`), h('span', { class: 'soft small' }, s.link ? 'What to say' : `${steps(s)} step${steps(s) === 1 ? '' : 's'}`)))),
    h('p', { class: 'note' }, 'The schools of law differ on small details, and most people in Nigeria follow the Maliki way. If your imam or teacher shows you something slightly different, follow them.')));
}
function say(d) {
  const { source, ...body } = d;
  const whole = d.quran && { '1:1-7': 1, '112:1-4': 112 }[d.quran];
  return h('div', { class: 'say' }, d.opt && h('p', { class: 'tag' }, 'Optional'), dhikrBody({ ...body, source: ' ' }).slice(0, -1), d.count > 1 && h('p', { class: 'times' }, `${d.count} times`), whole && h('button', { type: 'button', class: 'btn light', 'data-play': `${whole}:`, onclick: () => play(whole) }, icon('play'), h('span', {}, 'Play surah')),
    source || d.refs ? h('p', { class: 'src' }, source && 'Source: ' + source, refLinks(d.refs)) : '');
}
export function pageSection(id, n) {
  const list = ORDER(), at = list.findIndex((s) => s.id === id), s = list[at];
  if (!s || s.link) return pageLearn();
  const cards = [...s.steps, ...(s.table ? [{ table: s.table, title: s.intro }] : []), ...(s.notes ? [{ notes: s.notes, title: 'Good to know', refs: s.nrefs }] : [])];
  if (s.table) cards.unshift(cards.splice(s.steps.length, 1)[0]);
  if (n === null) n = Math.min(S.learn[id] ? S.learn[id] - 1 : 0, cards.length - 1);
  n = Math.min(Math.max(0, n), cards.length - 1);
  S.learn[id] = n + 1 === cards.length ? 1 : n + 1; save();
  const c = cards[n], after = list[at + 1];
  const go = (k) => { location.replace(`#/learn/${id}/${k}`); };
  const next = n + 1 < cards.length ? btn('Next', () => go(n + 1), 'btn grow') : h('a', { class: 'btn grow', href: after ? (after.link ? '#/set/' + after.link : `#/learn/${after.id}/0`) : '#/learn' }, after ? 'Next: ' + after.title : 'Finish');
  const page = h('div', { class: 'lesson' }, topBar(s.title, '#/learn', 'All lessons'),
    h('div', { class: 'dots', role: 'progressbar', 'aria-label': `Step ${n + 1} of ${cards.length}`, 'aria-valuemin': 1, 'aria-valuemax': cards.length, 'aria-valuenow': n + 1 }, cards.map((_, i) => h('i', { class: i <= n ? 'on' : null }))),
    h('div', { class: 'page' }, c.pic && picture(c.pic, S.figure, c.title),
      n === 0 && !s.table && h('p', { class: 'soft pad1' }, s.intro),
      h('h2', { class: 'steph' }, c.title), c.times && h('p', { class: 'times' }, c.times === 1 ? 'Once' : `${c.times} times`), c.do && h('p', { class: 'big' }, c.do),
      c.table && h('table', { class: 'rakat' }, h('thead', {}, h('tr', {}, ['Prayer', 'Rakʿahs', 'Al-Fatihah and surah'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', {}, c.table.map((r) => h('tr', {}, h('th', { scope: 'row' }, r[0]), h('td', {}, h('span', { class: 'rk' }, Array.from({ length: +r[1] }, () => h('i'))), ' ' + r[1]), h('td', {}, r[2]))))),
      c.notes && h('ul', { class: 'tips' }, c.notes.map((x) => h('li', {}, x))),
      (c.say || []).map(say),
      c.lines && h('div', { class: 'lines' }, c.lines.map((l) => h('div', { class: 'say' }, l.only && h('p', { class: 'tag' }, l.only), h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, l.ar), S.translit && h('p', { class: 'tl' }, l.translit), h('p', { class: 'en' }, l.meaning), h('p', { class: 'times' }, l.count === 1 ? 'Once' : `${l.count} times`)))),
      c.tag && h('p', { class: 'note' }, c.tag),
      c.q && h('details', { class: 'gloss' }, h('summary', {}, 'The verse behind this'), c.q.map((r) => { const { s: su, a } = quranRange(r); return h('div', {}, arabicEl(su, a), latinEl(su, a), englishEl(su, a), h('p', { class: 'src' }, h('a', { href: href(su, a) }, `${name(su)} ${r}`))); })),
      c.refs && h('p', { class: 'src' }, 'From: ', refLinks(c.refs)),
      h('div', { class: 'nav' }, n > 0 && btn('Back', () => go(n - 1), 'btn light'), next)));
  page.after_ = drawPlayer;
  return page;
}
