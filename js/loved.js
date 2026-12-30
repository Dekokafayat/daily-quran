// Daily duas for people who have passed away. The names stay on this phone.
import { h, icon, btn, toast, session, S, save, library, topBar, route, dhikrBody, listenAll } from './app.js';
import { hadithInline } from './library.js';

const list = () => S.loved;
const names = (l) => (l.length < 2 ? l[0].n : l.slice(0, -1).map((x) => x.n).join(', ') + ' and ' + l.at(-1).n);
const prayed = () => { if (S.did.day !== session().date) S.did = { day: session().date, ids: [] }; return S.did.ids.includes('loved'); };
const mark = () => { if (prayed()) S.did.ids.splice(S.did.ids.indexOf('loved'), 1); else S.did.ids.push('loved'); save(); };
const tick = () => {
  const b = h('button', { type: 'button', class: 'btn wide', onclick: () => { mark(); draw(); } });
  const draw = () => { const on = prayed(); b.classList.toggle('light', on); b.setAttribute('aria-pressed', on); b.replaceChildren(...(on ? [icon('check'), 'Prayed today'] : ['I have prayed today'])); };
  draw(); return b;
};
export function lovedCard() {
  const l = list(), on = l.length > 0 && prayed();
  return h('a', { class: 'cont', href: '#/loved' }, icon(on ? 'check' : 'heart'), h('span', { class: 'grow' }, h('b', {}, l.length ? 'Pray for ' + names(l) : 'Pray for someone who has passed away'), h('br'), h('span', { class: 'soft' }, on ? 'Prayed today' : l.length ? 'Today’s duas' : 'Duas you can say for them every day')), icon('next'));
}

let who = null; // the wording chosen by hand
export function pageLoved() {
  const l = list(), t = library.loved, w = who || (l.length && l.every((x) => x.g === 'm') ? 'm' : 'f');
  const verses = t.quran.map(([q, title]) => ({ id: 'loved-' + q.replace(':', '-'), title, quran: q, source: 'Quran ' + q }));
  const living = library.occasions.flatMap((g) => g.sets).flatMap((x) => x.items).find((d) => d.id === 'h157');
  const items = [t[w], ...verses, living].filter(Boolean);
  const name = h('input', { maxlength: 60, placeholder: 'For example, Mum', autocomplete: 'off', id: 'f-loved' });
  const sex = h('select', { 'aria-label': 'Woman or man' }, h('option', { value: 'f' }, 'Woman'), h('option', { value: 'm' }, 'Man'));
  const add = (e) => { e.preventDefault(); const n = name.value.trim(); if (!n) { toast('Please type a name.'); name.focus(); return; } S.loved = [...l, { n, g: sex.value }].slice(0, 30); who = null; save(); route(false); };
  const form = h('form', { class: 'lovedform', onsubmit: add }, h('label', { class: 'field', for: 'f-loved' }, h('span', {}, 'Their name'), name), h('div', { class: 'row' }, sex, h('button', { class: 'btn', type: 'submit' }, 'Add')), h('p', { class: 'soft small' }, 'Kept only on this phone, and in your backup file.'));
  return h('div', {}, topBar('For those who have passed', '#/adhkar', 'All adhkar'), h('div', { class: 'page' },
    l.length > 0 && [h('h2', { class: 'big' }, 'For ' + names(l)), h('ul', { class: 'chips' }, l.map((x) => h('li', {}, x.n, h('button', { type: 'button', class: 'icon', 'aria-label': 'Remove ' + x.n, onclick: () => { const old = S.loved; S.loved = old.filter((y) => y !== x); save(); route(false); toast('Removed.', 'Undo', () => { S.loved = old; save(); route(false); }); } }, icon('close')))))],
    l.length ? h('details', { class: 'fold' }, h('summary', {}, h('span', { class: 'grow' }, 'Add another name')), form) : form,
    h('p', { class: 'pad1' }, 'Say these at any time of day. You can also ask Allah for them in your own words, in any language.'),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Wording' }, [['f', 'For a woman'], ['m', 'For a man']].map(([k, x]) => h('button', { type: 'button', 'aria-pressed': String(k === w), onclick: () => { who = k; route(false); } }, x))),
    listenAll(items),
    items.map((d) => h('article', { class: 'dhikr', id: 'd-' + d.id }, h('h2', {}, d === living ? 'For the living and the dead' : d.title), dhikrBody(d), d.note2 && h('p', { class: 'soft small pad1' }, d.note2))),
    h('p', { class: 'pad' }, tick()),
    h('ul', { class: 'list' }, [['#/sunnah/loved', S.habits.some((x) => x.id === 'loved') ? 'Change my daily reminder' : 'Remind me every day'], ['#/set/o60', 'Visiting the grave'], ['#/set/o55', 'The funeral prayer']].map(([to, x]) => h('li', {}, h('a', { href: to }, h('span', { class: 'grow' }, x), icon('next'))))),
    h('h2', { class: 'gap' }, 'What still reaches them'),
    t.do.map(([title, text, ref]) => h('details', { class: 'fold' }, h('summary', {}, h('span', { class: 'grow' }, title), icon('down')), h('p', {}, text), hadithInline(ref)))));
}
