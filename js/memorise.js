// Memorising: listen and repeat, hide the words, recite to the phone, and come back to it later.
// The listening runs on the phone (Tilawa engine, files in /voice). No sound is sent anywhere.
import { h, icon, iconBtn, btn, toast, session, S, save, surahs, name, num, href, arabic, basmalaOf, latinEl, englishEl, topBar, playLoop, playBtn, stop, route, isRef } from './app.js';

const GAPS = [1, 3, 7, 14, 30, 60, 90]; // days until the next look
const today = () => session().date;
const plus = (n) => { const d = new Date(today() + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const nice = (d) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const isDue = (m) => !m.next || m.next <= today();
export const dueCount = () => S.memo.filter(isDue).length;
const label = (m) => `${name(m.s)} ${m.a}${m.b > m.a ? '–' + m.b : ''}`;
const link = (m) => `#/memorise/${m.s}/${m.a}/${m.b}`;

export function pageMemorise() {
  const list = [...S.memo].sort((x, y) => (x.next || '').localeCompare(y.next || ''));
  const pick = { s: S.last?.s || 1, a: S.last?.a || 1 };
  const max = () => surahs[pick.s - 1][4];
  const sel = (n, v, lab) => h('select', { 'aria-label': lab }, Array.from({ length: n }, (_, i) => h('option', { value: i + 1, selected: i + 1 === v }, i + 1)));
  const su = h('select', { 'aria-label': 'Surah', onchange: () => { pick.s = +su.value; pick.a = 1; fill(); } }, surahs.map((c, i) => h('option', { value: i + 1, selected: i + 1 === pick.s }, `${i + 1}. ${c[1]}`)));
  const range = h('div', { class: 'range' });
  const fill = () => { range.replaceChildren(h('label', {}, 'From verse', sel(max(), pick.a, 'From verse')), h('label', {}, 'To verse', sel(max(), Math.min(max(), pick.a + (max() <= 8 ? max() : 2)), 'To verse'))); const [f, t] = range.querySelectorAll('select'); f.onchange = () => { if (+t.value < +f.value) t.value = Math.min(max(), +f.value + 2); }; t.onchange = () => { if (+t.value < +f.value) f.value = t.value; }; };
  fill();
  return h('div', {}, topBar('Memorise', '#/quran'), h('div', { class: 'page' },
    list.length > 0 && [h('h2', {}, 'My passages'), h('ul', { class: 'list' }, list.map((m) => h('li', { class: 'r' }, h('a', { class: 'grow plain', href: link(m) }, h('b', {}, label(m)), h('br'), h('span', { class: 'soft small' }, isDue(m) ? 'Ready to revise' : 'Next look: ' + nice(m.next), m.p?.length ? ` · last score ${m.p.at(-1)}` : '')),
      iconBtn('close', 'Remove ' + label(m), () => { const old = S.memo; S.memo = S.memo.filter((x) => x !== m); save(); route(false); toast('Removed.', 'Undo', () => { S.memo = old; save(); route(false); }); }))))],
    h('h2', { class: list.length ? 'gap' : '' }, 'Choose a passage'), h('p', { class: 'soft' }, 'Three to five verses at a time is plenty.'), h('div', { class: 'pad1' }, su), range,
    h('p', { class: 'pad1' }, btn('Start', () => { const [f, t] = range.querySelectorAll('select'); location.hash = `#/memorise/${pick.s}/${f.value}/${t.value}`; })),
    h('h3', { class: 'gap' }, 'Short surahs to begin with'), h('div', { class: 'topics' }, [1, 112, 113, 114, 108, 103, 110, 111, 109, 105].map((s) => h('a', { href: `#/memorise/${s}/1/${surahs[s - 1][4]}` }, name(s))))));
}

/* ---------- the listener ---------- */
let engine = null, live = null, onLoad = null;
const SIZE = 57;
const hasFiles = async () => { try { const c = await caches.open('tilawa-models-v6'); return (await c.keys()).length >= 3; } catch { return false; } };
async function loadEngine() {
  const at = new URL('voice/', document.baseURI).href;
  const { createTilawa } = await import('./vendor/tilawa.js');
  return createTilawa({ telemetry: false, assetBase: at, threads: 1, onProgress: (p) => onLoad?.(p) });
}
export function leavePractice() {
  onLoad = null;
  if (live) { const l = live; live = null; l.cancel(); }
}

let hide = 0; // 0 all shown, 1 some hidden, 2 all hidden
export function pagePractice(s, a, b) {
  const words = []; // { el, a, w, state, peek }
  const verses = [];
  let result = null;
  const at = (r) => r.surah === s && words.find((x) => x.a === r.ayah && x.w === r.word);

  for (let n = a; n <= b; n++) {
    const p = h('p', { class: 'ar', lang: 'ar', dir: 'rtl' });
    let w = 0;
    const parts = arabic(s, n).match(/\S+(?: [\u06D6-\u06ED]+(?= |$))*/g);
    parts.forEach((t, i) => {
      const bits = /[\u0621-\u064A\u0671]/.test(t) ? { a: n, w: ++w, state: '', peek: false } : null;
      const el = bits ? h('span', { class: 'w', onclick: () => { bits.peek = !bits.peek; paint(); } }, t) : t;
      if (bits) { bits.el = el; words.push(bits); }
      if (i === parts.length - 1) p.append(h('span', { class: 'nb' }, el, h('span', { class: 'end', 'aria-hidden': 'true' }, ' \u06DD' + num(n)))); else p.append(el, ' ');
    });
    const verdict = h('div', { class: 'verdict', role: 'status' }), en = h('details', { class: 'gloss' }, h('summary', {}, S.translit ? 'Transliteration and meaning' : 'Meaning'), latinEl(s, n), englishEl(s, n));
    verses.push({ n, verdict, peek: btn('Show', () => { const ws = words.filter((x) => x.a === n), all = ws.every((x) => x.peek); ws.forEach((x) => { x.peek = !all; }); paint(); }, 'small'), art: null });
    const v = verses.at(-1);
    v.art = h('article', { class: 'verse drill' }, h('div', { class: 'vbar' }, h('a', { class: 'n', href: href(s, n) }, `${s}:${n}`), v.peek, playBtn(s, n)), basmalaOf(s, n) && h('p', { class: 'ar basmala', lang: 'ar', dir: 'rtl' }, basmalaOf(s, n)), p, verdict, en);
  }
  const reciting = () => !!live;
  function paint() {
    for (const x of words) {
      const covered = reciting() ? !x.state && !x.peek : !result && !x.peek && (hide === 2 || (hide === 1 && (x.w + x.a) % 2 === 0));
      x.el.className = 'w' + (covered ? ' hid' : '') + (x.state === 'miss' ? ' miss' : x.state === 'unheard' ? ' unheard' : '');
      if (covered) x.el.setAttribute('aria-label', 'Hidden word'); else x.el.removeAttribute('aria-label');
    }
    for (const v of verses) { v.peek.hidden = reciting() || !!result || !hide; v.peek.textContent = words.filter((x) => x.a === v.n).every((x) => x.peek) ? 'Hide' : 'Show'; }
    seg.querySelectorAll('button').forEach((x, i) => x.setAttribute('aria-pressed', String(i === hide)));
    tools.hidden = reciting();
  }
  const clear = () => { result = null; for (const x of words) { x.state = ''; x.peek = false; } for (const v of verses) v.verdict.replaceChildren(); };

  const times = h('select', { 'aria-label': 'How many times' }, [1, 3, 5, 10, 20].map((n) => h('option', { value: n, selected: n === 3 }, n === 1 ? 'Once' : `${n} times`)));
  const seg = h('div', { class: 'seg', role: 'group', 'aria-label': 'Hide the words' }, ['Show all', 'Hide some', 'Hide all'].map((l, i) => h('button', { type: 'button', onclick: () => { clear(); hide = i; bottom.replaceChildren(selfCheck()); panelIdle(); paint(); } }, l)));
  const tools = h('div', {}, h('div', { class: 'listen' }, btn('Listen and repeat', () => playLoop(s, a, b, +times.value), 'btn light grow'), times), seg);
  const panel = h('div', { class: 'recite' }), bottom = h('div', { class: 'pad' });

  /* saving and revising */
  const saved = () => S.memo.find((m) => m.s === s && m.a === a && m.b === b);
  function log(good) {
    let m = saved();
    if (!m) { m = { s, a, b, n: 0, next: null, last: null, p: [] }; S.memo.push(m); }
    if (good) { if (m.last !== today()) { m.next = plus(GAPS[m.n]); m.n = Math.min(m.n + 1, GAPS.length - 1); } } else { m.n = 0; m.next = plus(1); }
    m.last = good ? today() : null; if (result && !result.kept) keepScore(m); save();
    toast(`Saved. Next look: ${nice(m.next)}.`);
    bottom.replaceChildren(selfCheck());
  }
  function keepScore(m) { m.p = [...(m.p || []), result.score].slice(-8); result.kept = true; }
  const selfCheck = () => { const m = saved(); return h('div', {}, h('h3', {}, 'How did it go?'), h('p', { class: 'soft small' }, m?.next && !isDue(m) ? `This passage comes back on ${nice(m.next)}.` : 'I’ll bring this passage back to you when it is time to revise.'), h('div', { class: 'row pad1' }, btn('I know it', () => log(true)), btn('Not yet', () => log(false), 'btn light'))); };

  /* reciting */
  function verdict(v, done) {
    const ws = words.filter((x) => x.a === v.n), miss = ws.filter((x) => x.state === 'miss'), quiet = ws.filter((x) => !x.state || x.state === 'unheard');
    if (quiet.length === ws.length) { v.verdict.replaceChildren(...(done ? [h('span', { class: 'soft' }, 'I didn’t hear this verse.')] : [])); return; }
    const ok = ws.length - miss.length - quiet.length;
    v.verdict.replaceChildren(h('b', { class: ok === ws.length ? 'ok' : '' }, ok === ws.length && icon('check'), ok === ws.length ? 'All correct' : `${ok} of ${ws.length} words`),
      ...miss.slice(0, 6).map((x) => h('span', { class: 'fix' }, { omitted_word: 'Left out: ', skipped_passage: 'Skipped from: ' }[x.kind] || 'Should be: ', h('span', { class: 'ar', lang: 'ar', dir: 'rtl' }, x.el.textContent))), ...(done ? quiet.slice(0, 6).map((x) => h('span', { class: 'fix' }, 'Not heard: ', h('span', { class: 'ar', lang: 'ar', dir: 'rtl' }, x.el.textContent))) : []), v.extra ? h('span', { class: 'fix' }, 'You added something here that is not in the verse.') : '');
  }
  function panelIdle(note) {
    panel.replaceChildren(h('button', { type: 'button', class: 'mic', onclick: begin }, icon('mic'), h('span', {}, result ? 'Recite again' : 'Recite to me')), h('p', { class: 'soft small' }, note || 'The words stay hidden and appear as you say them.'));
  }
  const blocked = (e) => (e?.reason === 'denied' ? 'Your phone is blocking the microphone for this site. Tap the icon beside the web address, allow the microphone, then try again.' : e?.reason ? 'I can’t reach a microphone on this device.' : null);
  async function begin() {
    if (!navigator.mediaDevices?.getUserMedia) return panelIdle('This browser can’t use the microphone. Open the site in Chrome or Safari.');
    if (engine) return start();
    const ready = await hasFiles();
    if (!ready) {
      panel.replaceChildren(h('h3', {}, 'One download first'), h('p', { class: 'small' }, `To listen to you, your phone needs about ${SIZE} MB, once. Use Wi-Fi if you can. After that it works offline, and your voice never leaves your phone.`), h('div', { class: 'row pad1' }, btn('Download', load), btn('Not now', () => panelIdle(), 'btn light')));
    } else load();
  }
  async function load() {
    const bar = h('progress', { max: 100, value: 0, 'aria-label': 'Getting ready' }), t = h('p', { class: 'small', role: 'status' }, 'Getting ready…');
    panel.replaceChildren(t, bar);
    const began = Date.now();
    onLoad = (p) => { if (p.stage === 'model') { bar.value = p.fraction * 90; if (!p.fromCache) t.textContent = `Downloading… ${Math.round(p.fraction * 100)}%`; } else if (p.stage === 'warmup') { bar.value = 95; t.textContent = 'Almost ready…'; } };
    try { engine ||= await loadEngine(); } catch (e) { engine = null; if (panel.isConnected) panelIdle(navigator.onLine ? 'The download stopped before it finished. Tap to try again.' : 'You’re offline. Connect once to download the listener.'); return; }
    if (!panel.isConnected) return;
    if (Date.now() - began > 4000) panel.replaceChildren(h('p', { class: 'small' }, 'Ready when you are.'), h('p', { class: 'pad1' }, btn('Start reciting', start))); else start();
  }
  async function start() {
    stop(); clear(); bottom.replaceChildren();
    const me = { cancel: () => { me.over = true; clearTimeout(me.timer); me.lock?.release?.().catch(() => {}); me.mic?.stop().catch(() => {}); me.take?.dispose(); } };
    live = me;
    const total = words.length, last = words.at(-1), meter = h('i'), status = h('p', { class: 'small', role: 'status' }, 'Allow the microphone if your phone asks…');
    panel.replaceChildren(h('button', { type: 'button', class: 'mic live', onclick: () => finish() }, h('span', { class: 'dot' }, meter), h('span', {}, 'Finish')), status);
    paint(); verses[0].art.scrollIntoView({ block: 'center', behavior: 'smooth' });
    let seen = 0, front = null;
    const kinds = ['wrong_word', 'omitted_word', 'added_word', 'skipped_passage'];
    const on = (e) => {
      if (me.over && live !== me && !me.closing) return;
      if (e.type === 'position') {
        for (const r of e.withdrawn || []) { const x = at(r); if (x && x.state === 'ok') x.state = ''; }
        const o = e.observed[0];
        if (e.state !== 'locked' || !o || o.word.surah !== s) return;
        const lo = o.span.start.surah === s ? o.span.start : { ayah: 0, word: 0 };
        for (const x of words) if (!x.state && (x.a > lo.ayah || (x.a === lo.ayah && x.w >= lo.word)) && (x.a < o.word.ayah || (x.a === o.word.ayah && x.w <= o.word.word))) x.state = 'ok';
        const x = at(o.word);
        if (x && x !== front) { if (front && front.a !== x.a) verses[x.a - a].art.scrollIntoView({ block: 'center', behavior: 'smooth' }); front = x; seen = Date.now(); status.textContent = 'Listening…'; }
        for (const v of verses) if (v.n < o.word.ayah || (front === last && v.n === b)) verdict(v);
        if ((front === last || (o.word.surah === s && o.word.ayah > b)) && !me.timer) me.timer = setTimeout(finish, 2200);
        if (front !== last && me.timer && o.word.ayah <= b) { clearTimeout(me.timer); me.timer = null; }
      } else if (e.type === 'checker' && kinds.includes(e.errorClass)) {
        const x = at(e.location);
        if (!x) return;
        const v = verses[x.a - a];
        if (e.state === 'confirmed') { if (e.errorClass === 'added_word') v.extra = true; else { x.state = 'miss'; x.kind = e.errorClass; x.peek = false; } } else if (x.state === 'miss' && e.state === 'resolved') x.state = 'ok';
        if (v.verdict.childNodes.length || e.state === 'confirmed') verdict(v);
      }
      paint();
    };
    async function finish() {
      if (me.closing) return;
      me.closing = true; clearTimeout(me.timer); status.textContent = 'Checking…';
      try { await me.mic?.stop(); } catch { /* the take is judged on what was heard */ }
      me.lock?.release?.().catch(() => {});
      if (live !== me) return;
      me.take.dispose(); me.over = true; live = null;
      const heard = words.filter((x) => x.state).length;
      if (!heard) { panelIdle('I didn’t catch that. Hold the phone a little closer and recite at a calm pace.'); clear(); paint(); bottom.replaceChildren(selfCheck()); return; }
      for (const x of words) if (!x.state) x.state = 'unheard';
      const ok = words.filter((x) => x.state === 'ok').length, extra = verses.some((v) => v.extra);
      const all = ok === total && !extra, score = all ? 100 : Math.min(99, Math.round(ok / (total + verses.filter((v) => v.extra).length) * 100));
      result = { ok, total, score }; const past = saved(), before = past?.p?.at(-1); if (past) { keepScore(past); save(); }
      for (const v of verses) verdict(v, true);
      panelIdle(); paint();
      const first = verses.find((v) => words.some((x) => x.a === v.n && x.state !== 'ok') || v.extra);
      bottom.replaceChildren(h('div', { class: 'score' }, h('p', { class: 'big' }, h('b', {}, String(score)), ' out of 100'), h('p', {}, `${ok} of ${total} words right.${before === undefined ? '' : ` Last time: ${before}.`}`),
        h('p', { class: 'soft' }, all ? 'I heard no mistakes. MashaAllah.' : 'The marked words are the ones to look at. If I marked one you know you said, trust your teacher over me.'),
        h('div', { class: 'row pad1' }, btn(all ? 'Save and revise later' : 'Practise tomorrow', () => log(all || ok / total >= .95)), first && btn('Go to the first one', () => first.art.scrollIntoView({ block: 'center', behavior: 'smooth' }), 'btn light'))));
      bottom.scrollIntoView({ block: 'end', behavior: 'smooth' });
    }
    try {
      me.take = engine.startMemorization({ surah: s, fromAyah: a, toAyah: b }, { confirm: { after: 'next-word' } });
      me.take.subscribe(on);
      const mic = await engine.listen(me.take, { onLevel: (db) => { meter.style.transform = `scale(${Math.max(.35, Math.min(1, (db + 60) / 45))})`; }, onError: () => { if (live === me) finish(); } });
      if (live !== me) { mic.stop().catch(() => {}); return; }
      me.mic = mic; status.textContent = 'Listening. Start when you’re ready.';
      navigator.wakeLock?.request('screen').then((l) => { if (me.over) l.release(); else me.lock = l; }, () => {});
    } catch (e) {
      if (live !== me) return;
      live = null; me.cancel(); clear(); panelIdle(blocked(e) || 'Something went wrong while listening. Please try again.'); paint(); bottom.replaceChildren(selfCheck());
    }
  }
  panelIdle(); bottom.append(selfCheck()); paint();
  const more = b < surahs[s - 1][4] && isRef({ s, a: b + 1 }) && Math.min(surahs[s - 1][4], b + (b - a + 1));
  return h('div', {}, topBar(`${name(s)} ${a}${b > a ? '–' + b : ''}`, '#/memorise', 'All passages'),
    h('div', { class: 'pad top0' }, tools, panel), verses.map((v) => v.art), bottom,
    more && h('p', { class: 'pad top0' }, h('a', { class: 'btn light', href: `#/memorise/${s}/${b + 1}/${more}` }, `Next verses: ${b + 1}–${more}`)),
    h('p', { class: 'pad top0 soft small' }, 'This is a practice partner, not a teacher. The score is for getting the words right. It does not judge tajweed, and it can miss a mistake or mark a right word wrong.'));
}
