// Sunnah acts to keep up, with reminders that go into the phone's own calendar.
// A website cannot ring while it is closed, so the calendar does the ringing.
import { h, icon, btn, toast, session, S, save, library, topBar, route } from './app.js';
import { hadithInline } from './library.js';

const WD = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], BY = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const add = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const dow = (d) => new Date(d + 'T12:00:00Z').getUTCDay();
const nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const clock = (t) => { const [a, b] = t.split(':').map(Number); return `${a % 12 || 12}${b ? ':' + String(b).padStart(2, '0') : ''}${a < 12 ? 'am' : 'pm'}`; };
let islamic;
// Umm al-Qura calendar, shifted by the day or two that local moon sighting can differ.
function hijri(date) {
  islamic ||= new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', { timeZone: 'UTC', month: 'numeric', day: 'numeric' });
  const p = Object.fromEntries(islamic.formatToParts(new Date(add(date, -S.moon) + 'T12:00:00Z')).map((x) => [x.type, x.value]));
  return [+p.month, +p.day];
}
const act = (id) => library.sunnah.find((x) => x.id === id);
const full = (x) => ({ ...(act(x.id) || { id: x.id, title: x.title, how: '', h: [] }), ...x });
const mine = () => S.habits.map(full);
// The monthly fasts skip Ramadan, and 13 Dhul Hijjah, when fasting is not allowed.
const falls = (x, d) => (x.hijri ? (([m, n]) => x.hijri.some(([a, b]) => (a ? a === m : m !== 9 && !(m === 12 && n === 13)) && b === n))(hijri(d)) : x.days.includes(dow(d)));
function coming(x, from = session().date, days = 385) { const out = []; for (let i = 0; i < days; i++) { const d = add(from, i); if (falls(x, d)) out.push(d); } return out; }
const daysText = (x) => (x.hijri ? '' : x.days.length === 7 ? 'Every day' : x.days.length === 1 ? WD[x.days[0]] + 's' : [...x.days].map((d) => WD[d].slice(0, 3)).join(', '));
function when(x) {
  const n = coming(x, session().date, x.hijri ? 385 : 8)[0];
  return `${x.hijri ? 'Next: ' + (n ? nice(n) : '') : daysText(x)} · reminder ${clock(x.time)}${x.eve ? ' the evening before' : ''}`;
}

/* ---------- today ---------- */
const did = () => { if (S.did.day !== session().date) S.did = { day: session().date, ids: [] }; return S.did.ids; };
export function sunnahToday() {
  const t = session().date, list = mine(), ul = h('ul', { class: 'list' });
  const rows = [...list.filter((x) => falls(x, t)).map((x) => [x, x.id, x.title]), ...list.filter((x) => x.eve && falls(x, add(t, 1))).map((x) => [x, x.id + '+', 'Tomorrow: ' + x.title])].sort((a, b) => a[0].time.localeCompare(b[0].time));
  for (const [x, k, title] of rows) {
    const eve = k.endsWith('+'), b = h('button', { type: 'button', class: 'tickbox', onclick: () => { const l = did(); if (l.includes(k)) l.splice(l.indexOf(k), 1); else l.push(k); save(); paint(); } });
    const paint = () => { const on = did().includes(k); b.replaceChildren(...(on ? [icon('check')] : [])); b.setAttribute('aria-pressed', on); b.setAttribute('aria-label', `Done: ${x.title}`); };
    paint(); ul.append(h('li', { class: 'r' }, h('a', { class: 'grow plain', href: '#/sunnah/' + x.id }, h('b', {}, eve || !x.eve ? title : 'Today: ' + title), h('br'), h('span', { class: 'soft small' }, eve ? 'Plan suhoor and make your intention' : x.eve ? 'Fasting day' : clock(x.time))), eve ? '' : b));
  }
  return h('section', { class: 'block' }, h('h2', {}, 'Sunnah acts'),
    list.length ? (rows.length ? ul : h('p', { class: 'soft' }, 'Nothing planned for today.')) : h('p', { class: 'soft' }, 'Fasting Mondays, Shafʿ and Witr, charity, Tahajjud. Pick what you want to keep up and get reminders.'),
    h('p', { class: 'pad0' }, h('a', { class: 'btn' + (list.length ? ' light' : ''), href: '#/sunnah' }, list.length ? 'My plan' : 'Choose')));
}

/* ---------- the calendar file ---------- */
const esc = (t) => t.replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n');
const stamp = (d, t) => d.replace(/-/g, '') + 'T' + t.replace(':', '') + '00';
// iCalendar lines may hold 75 bytes; longer ones continue on the next line.
function fold(l) { const out = []; let cur = '', n = 0; for (const ch of l) { const k = new TextEncoder().encode(ch).length; if (n + k > 73) { out.push(cur); cur = ' '; n = 1; } cur += ch; n += k; } return [...out, cur].join('\r\n'); }
export function calendar(list) {
  const now = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Daily Quran//Sunnah reminders//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  const event = (x, d, uid, rule) => {
    const day = x.eve ? add(d, -1) : d, title = (x.eve ? 'Tomorrow: ' : '') + x.title;
    const [a, b] = x.time.split(':').map(Number), late = a * 60 + b + 15 >= 1440, end = late ? '23:59' : `${String(Math.floor((a * 60 + b + 15) / 60)).padStart(2, '0')}:${String((b + 15) % 60).padStart(2, '0')}`;
    L.push('BEGIN:VEVENT', `UID:${uid}@daily-quran`, `DTSTAMP:${now}`, `DTSTART:${stamp(day, x.time)}`, `DTEND:${stamp(day, end)}`, ...(rule ? ['RRULE:' + rule] : []), 'SUMMARY:' + esc(title), ...(x.how ? ['DESCRIPTION:' + esc(x.how)] : []), 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'TRIGGER:PT0M', 'DESCRIPTION:' + esc(title), 'END:VALARM', 'END:VEVENT');
  };
  for (const x of list) {
    if (x.hijri) for (const d of coming(x)) event(x, d, `${x.id}-${d}`); // the evening before may already be past; calendars ignore that
    else event(x, coming(x, add(session().date, x.eve ? 1 : 0), 8)[0], x.id, rule(x));
  }
  return [...L, 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';
}
const rule = (x) => (x.days.length === 7 ? 'FREQ=DAILY' : 'FREQ=WEEKLY;BYDAY=' + x.days.map((d) => BY[(d + (x.eve ? 6 : 0)) % 7]).join(','));
function download(list) {
  const u = URL.createObjectURL(new Blob([calendar(list)], { type: 'text/calendar' }));
  h('a', { href: u, download: list.length === 1 ? `sunnah-${list[0].id}.ics` : 'sunnah-reminders.ics' }).click();
  setTimeout(() => URL.revokeObjectURL(u), 60000);
  toast('Open the downloaded file and choose your calendar.');
}
function google(x) {
  const d = coming(x, add(session().date, x.eve ? 1 : 0), 385)[0], day = x.eve ? add(d, -1) : d, title = (x.eve ? 'Tomorrow: ' : '') + x.title;
  const q = new URLSearchParams({ action: 'TEMPLATE', text: title, details: x.how || '', dates: `${stamp(day, x.time)}/${stamp(day, x.time)}`, ctz: S.here ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'Africa/Lagos' });
  if (!x.hijri) q.set('recur', 'RRULE:' + rule(x));
  return 'https://calendar.google.com/calendar/render?' + q;
}

/* ---------- pages ---------- */
export function pageSunnah() {
  const list = mine(), has = new Set(list.map((x) => x.id)), rest = library.sunnah.filter((x) => !has.has(x.id));
  const row = (x, sub) => h('li', {}, h('a', { href: '#/sunnah/' + x.id }, h('span', { class: 'grow' }, h('b', {}, x.title), sub && [h('br'), h('span', { class: 'soft small' }, sub)]), icon('next')));
  return h('div', {}, topBar('Sunnah acts', '#/today'), h('div', { class: 'page' },
    list.length > 0 && [h('h2', {}, 'My plan'), h('ul', { class: 'list' }, list.map((x) => row(x, when(x)))),
      h('div', { class: 'plan' }, h('b', {}, 'Reminders on your phone'), h('p', { class: 'pad0' }, 'This puts everything above into your phone’s calendar, which rings even when this site is closed. After changing your plan, add it again and delete the old ones from your calendar.'), h('p', { class: 'pad1' }, btn('Add all to my calendar', () => download(mine()))))],
    h('h2', { class: list.length ? 'gap' : '' }, 'Choose what to keep up'), h('p', { class: 'soft' }, 'Start with one or two. The Prophet ﷺ loved deeds done regularly, even if small (', h('a', { href: '#/hadith/bukhari/81/53' }, 'Bukhari 6465'), ').'),
    h('ul', { class: 'list' }, rest.map((x) => row(x, x.how.split('. ')[0].replace(/\.$/, '') + '.'))),
    h('p', { class: 'pad1' }, h('a', { class: 'btn light', href: '#/sunnah/new' }, 'Add my own'))));
}
export function pageAct(id) {
  const own = id === 'new' || id.startsWith('own-'), saved = S.habits.find((x) => x.id === id), known = act(id);
  if (!known && !saved && id !== 'new') return pageSunnah();
  const base = known || { id, title: '', how: '', days: [0, 1, 2, 3, 4, 5, 6], time: '08:00', h: [] };
  const x = { ...base, ...saved, days: [...((saved || base).days || [])] };
  const title = own && h('input', { value: x.title, maxlength: 80, placeholder: 'For example, read one juz', 'aria-label': 'What do you want to do?' });
  const time = h('input', { type: 'time', value: x.time, 'aria-label': 'Reminder time' });
  const days = !x.hijri && h('div', { class: 'days', role: 'group', 'aria-label': 'Days' }, [1, 2, 3, 4, 5, 6, 0].map((d) => h('button', { type: 'button', 'aria-label': WD[d], 'aria-pressed': String(x.days.includes(d)), onclick: (e) => { x.days = x.days.includes(d) ? x.days.filter((y) => y !== d) : [...x.days, d].sort(); e.currentTarget.setAttribute('aria-pressed', x.days.includes(d)); } }, WD[d].slice(0, 3))));
  const moon = x.hijri && h('select', { 'aria-label': 'Moon sighting', onchange: () => { S.moon = +moon.value; save(); paintDates(); } }, [[-1, 'A day earlier'], [0, 'As calculated'], [1, 'A day later']].map(([v, l]) => h('option', { value: v, selected: v === S.moon }, l)));
  const dates = h('p', { class: 'soft small', role: 'status' }), paintDates = () => { if (x.hijri) dates.textContent = 'Coming up: ' + coming(x).slice(0, 3).map(nice).join(', ') + '. Worked out from the Umm al-Qura calendar, so check it against the moon sighting where you are.'; };
  paintDates();
  function keep() {
    if (own && !title.value.trim()) { toast('Give it a name first.'); title.focus(); return; }
    if (!x.hijri && !x.days.length) { toast('Pick at least one day.'); return; }
    if (!/^\d\d:\d\d$/.test(time.value)) { toast('Pick a time.'); return; }
    const n = { id: id === 'new' ? 'own-' + Date.now().toString(36) : id, time: time.value, ...(!x.hijri && { days: x.days }), ...(own && { title: title.value.trim() }) };
    const i = S.habits.findIndex((y) => y.id === n.id); if (i < 0) S.habits.push(n); else S.habits[i] = n;
    save(); toast('Saved to my plan.');
    if (id === 'new') location.replace('#/sunnah/' + n.id); else route(false);
  }
  return h('div', {}, topBar(known ? 'Sunnah acts' : 'My own', '#/sunnah'), h('div', { class: 'page' },
    own ? h('label', { class: 'field top-0' }, h('span', {}, 'What do you want to do?'), title) : h('h2', {}, x.title), x.how && h('p', { class: 'big' }, x.how), x.link && h('p', { class: 'pad0' }, h('a', { class: 'btn light', href: x.link }, x.linkText)),
    days && h('div', { class: 'field' }, h('span', {}, x.eve ? 'Days to fast' : 'Days'), days),
    h('label', { class: 'field' }, h('span', {}, x.eve ? 'Remind me the evening before, at' : 'Remind me at'), time),
    moon && h('label', { class: 'field' }, h('span', {}, 'If the moon is sighted differently'), moon), dates,
    h('div', { class: 'row pad1' }, btn(saved ? 'Save changes' : 'Add to my plan', keep), saved && btn('Remove', () => { const old = S.habits; S.habits = old.filter((y) => y.id !== id); save(); location.hash = '#/sunnah'; toast('Removed. Delete it from your calendar too.', 'Undo', () => { S.habits = old; save(); route(false); }); }, 'btn light')),
    saved && h('div', { class: 'plan' }, h('b', {}, 'Reminder on your phone'), h('p', { class: 'pad0' }, 'Send it to your calendar once, and your phone will ring at the time you chose.'), h('div', { class: 'row pad1' }, btn('Add to my calendar', () => download([full(saved)])), !x.hijri && h('a', { class: 'btn light', href: google(full(saved)), target: '_blank', rel: 'noopener noreferrer' }, 'Open in Google Calendar')), !x.hijri && h('p', { class: 'soft small pad0' }, 'With the Google button, check the alert is set to “at time of event” before you save.')),
    ), x.h.length > 0 && [h('h2', { class: 'part' }, 'Where it comes from'), x.h.map(hadithInline)]);
}
