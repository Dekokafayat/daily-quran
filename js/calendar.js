// The Islamic calendar: today's date, month by month, and the days to look out for.
// Dates are the Umm al-Qura ones built into the phone, moved a day either way if the moon was sighted differently.
import { h, icon, iconBtn, btn, session, S, save, library, topBar, route, refLinks } from './app.js';
import { download } from './sunnah.js';

export const MONTHS = ['Muharram', 'Safar', 'Rabiʿ al-Awwal', 'Rabiʿ al-Thani', 'Jumada al-Ula', 'Jumada al-Akhirah', 'Rajab', 'Shaʿban', 'Ramadan', 'Shawwal', 'Dhul Qaʿdah', 'Dhul Hijjah'];
const SACRED = [1, 7, 11, 12], WD = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const at = (d) => new Date(d + 'T12:00:00Z');
const add = (d, n) => { const x = at(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const show = (d, o) => at(d).toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
let islamic, arabic;
export function hijri(date) { // [month, day, year]
  islamic ||= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', year: 'numeric', month: 'numeric', day: 'numeric' });
  const p = Object.fromEntries(islamic.formatToParts(at(add(date, -S.moon))).map((x) => [x.type, x.value]));
  return [+p.month, +p.day, parseInt(p.year || p.relatedYear, 10)];
}
export const hijriText = (date) => { const [m, d, y] = hijri(date); return `${d} ${MONTHS[m - 1]} ${y}`; };
const arabicMonth = (first) => { arabic ||= new Intl.DateTimeFormat('ar-u-ca-islamic-umalqura', { timeZone: 'UTC', month: 'long' }); return arabic.format(at(add(first, 9 - S.moon))); };
const eventsOn = (date) => { const [m, d] = hijri(date); return library.calendar.filter((e) => e.on.some(([a, b]) => a === m && b === d)); };
const white = (date) => { const [m, d] = hijri(date); return d >= 13 && d <= 15 && m !== 9 && !(m === 12 && d === 13); };
function upcoming(from, days = 385) { // the first day of each event
  const out = [];
  for (let i = 0; i < days; i++) { const d = add(from, i), [m, n] = hijri(d); for (const e of library.calendar) if (e.on[0][0] === m && e.on[0][1] === n && !out.some((x) => x.e === e)) out.push({ e, d, i }); }
  return out;
}
const away = (i) => (i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : `In ${i} days`);

export const hijriLink = () => h('p', {}, h('a', { class: 'hijri', href: '#/calendar' }, hijriText(session().date), icon('next')));
export function soonCard() { // only when something is close
  const x = upcoming(session().date, 11)[0];
  return x && h('a', { class: 'cont', href: '#/calendar/' + x.d }, icon('calendar'), h('span', { class: 'grow' }, h('b', {}, x.e.title), h('br'), h('span', { class: 'soft' }, x.i ? 'Expected ' + away(x.i).toLowerCase() : 'Today')), icon('next'));
}

export function pageCalendar(picked) {
  const today = session().date, ok = /^\d{4}-\d\d-\d\d$/.test(picked || '') && !Number.isNaN(+at(picked)) && picked >= '1900-01-01' && picked <= '2076-12-31';
  let day = ok ? picked : today, first;
  const box = h('div'), about = h('div', { class: 'daybox', 'aria-live': 'polite' });
  const pick = h('input', { type: 'date', min: '1900-01-01', max: '2076-12-31', value: day, 'aria-label': 'Go to a date', onchange: () => { if (pick.value && pick.validity.valid) { day = pick.value; draw(); } } });
  const found = h('p', { class: 'big', role: 'status' }), back = h('p', { class: 'pad1' }, btn('Back to today', () => { day = today; draw(); }, 'btn light'));
  const start = (d) => add(d, 1 - hijri(d)[1]);
  function choose(d) { day = d; draw(); box.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); }
  function turn(n) { const d = n < 0 ? start(add(first, -1)) : start(add(first, 32)); if (d < '1900-02-01' || d > '2076-11-30') return; day = hijri(d)[0] === hijri(today)[0] && hijri(d)[2] === hijri(today)[2] ? today : d; draw(); }
  function draw() {
    first = start(day);
    const [m, , y] = hijri(first), days = []; for (let d = first; hijri(d)[0] === m; d = add(d, 1)) days.push(d);
    const long = { month: 'long', year: 'numeric' }, a = show(first, long), z = show(days.at(-1), long);
    box.replaceChildren(
      h('div', { class: 'monthbar' }, iconBtn('back', 'Previous month', () => turn(-1)), h('div', {}, h('h2', {}, `${MONTHS[m - 1]} ${y}`), h('p', { class: 'ar', lang: 'ar', dir: 'rtl' }, arabicMonth(first)), h('p', { class: 'soft small' }, a === z ? a : `${show(first, { month: 'long', ...(a.slice(-4) !== z.slice(-4) && { year: 'numeric' }) })} to ${z}`)), iconBtn('next', 'Next month', () => turn(1))),
      SACRED.includes(m) && h('p', { class: 'sacred small' }, 'One of the four sacred months. ', refLinks(library.calendar[0].refs)) || '',
      h('div', { class: 'cal', role: 'group', 'aria-label': `${MONTHS[m - 1]} ${y}` }, WD.map((w) => h('span', { class: 'wd', 'aria-hidden': 'true' }, w)),
        days.map((d, i) => { const ev = eventsOn(d), c = h('button', { type: 'button', class: (d === today ? 'now ' : '') + (ev.length ? 'ev' : white(d) ? 'wh' : ''), 'aria-pressed': String(d === day), 'aria-label': `${i + 1} ${MONTHS[m - 1]}, ${show(d, { weekday: 'long', day: 'numeric', month: 'long' })}${d === today ? ', today' : ''}${ev.map((e) => ', ' + e.title).join('')}`, onclick: () => choose(d) }, h('b', {}, String(i + 1)), h('small', {}, d === first || d.endsWith('-01') ? show(d, { day: 'numeric', month: 'short' }) : String(+d.slice(8)))); if (!i) c.style.gridColumnStart = ((at(d).getUTCDay() + 6) % 7) + 1; return c; })),
      h('p', { class: 'key soft small' }, h('span', { class: 'ev' }, 'Special day'), h('span', { class: 'wh' }, 'White days, for fasting')));
    pick.value = day; found.textContent = hijriText(day); back.hidden = day === today;
    const ev = eventsOn(day);
    about.replaceChildren(h('h3', {}, hijriText(day)), h('p', { class: 'soft' }, show(day, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + (day === today ? ', today' : '')),
      ...ev.map((e) => h('div', { class: 'pad1' }, h('b', {}, e.title), h('p', {}, e.text), h('p', { class: 'src' }, refLinks(e.refs)), (e.act || e.link) && h('p', { class: 'pad0' }, h('a', { class: 'btn light', href: e.act ? '#/sunnah/' + e.act : e.link[0] }, e.act ? 'Remind me to fast' : e.link[1])))),
      ...(white(day) ? [h('p', { class: 'pad1' }, 'One of the white days, a good day to fast. ', h('a', { href: '#/sunnah/white' }, 'Source and reminder'))] : []));
  }
  draw();
  const moon = h('select', { onchange: () => { S.moon = +moon.value; save(); route(false); } }, [[-1, 'A day earlier'], [0, 'As calculated'], [1, 'A day later']].map(([v, l]) => h('option', { value: v, selected: v === S.moon }, l)));
  const soon = upcoming(today);
  return h('div', {}, topBar('Islamic calendar', '#/today'), h('div', { class: 'page' }, box, about,
    back,
    h('h2', { class: 'gap' }, 'Coming up'),
    h('ul', { class: 'list' }, soon.map(({ e, d, i }) => h('li', {}, h('button', { type: 'button', class: 'comingup', onclick: () => { choose(d); scrollTo({ top: 0, behavior: 'smooth' }); } }, h('span', { class: 'grow' }, h('b', {}, e.title), h('br'), h('span', { class: 'soft small' }, show(d, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' }))), h('span', { class: 'soft small nb' }, away(i)))))),
    h('p', { class: 'pad1' }, btn('Add these to my phone’s calendar', () => download(library.calendar.map((e) => ({ id: 'day-' + e.id, title: e.title, how: e.text + ' The date can move a day with the moon.', hijri: [e.on[0]], days: [], time: '08:00' })), 'islamic-days.ics'), 'btn light')),
    h('label', { class: 'field gap' }, h('span', {}, 'Find the Islamic date of any day'), pick), found,
    h('label', { class: 'field' }, h('span', {}, 'If the moon is sighted differently where you are'), moon),
    h('p', { class: 'note' }, 'These are calculated dates from Saudi Arabia’s Umm al-Qura calendar. For Ramadan and both Eids, follow the moon-sighting announcement where you live, then set it here if it differs by a day. The Islamic day begins at sunset, so after Maghrib it is already the next date.')));
}
