// Checks the texts that ship with the site. Run: node tools/check-data.mjs
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const read = (f) => readFileSync(new URL('../data/' + f, import.meta.url), 'utf8');
const su = JSON.parse(read('surahs.json')), en = JSON.parse(read('quran-en.json')).surahs, ad = JSON.parse(read('adhkar.json'));
const parse = (t) => t.split('\n').map((l) => /^\uFEFF?(\d+)\|(\d+)\|(.+)$/.exec(l.trimEnd())).filter(Boolean).map((m) => [+m[1], +m[2], m[3]]);
assert.equal(su.length, 114); assert.equal(en.length, 114);
const want = su.flatMap((c, i) => Array.from({ length: c[4] }, (_, j) => `${i + 1}:${j + 1}`));
assert.equal(want.length, 6236);
for (const f of ['quran-uthmani.txt', 'quran-search.txt']) {
  const v = parse(read(f));
  assert.deepEqual(v.map((x) => `${x[0]}:${x[1]}`), want, f);
  assert.ok(v.every((x) => /[\u0621-\u064a]/.test(x[2]) && !x[2].includes('\uFFFD')), f);
  assert.ok(read(f).includes('Copyright (C) 2007'), f + ' keeps the Tanzil notice');
}
assert.deepEqual(parse(read('quran-translit.txt')).map((x) => `${x[0]}:${x[1]}`), want, 'transliteration');
const b = parse(read('quran-uthmani.txt'));
for (const x of b.filter((x) => x[1] === 1 && x[0] !== 1)) assert.equal(/^بسم ٱلله ٱلرحمن ٱلرحيم /.test(x[2].replace(/[\u064b-\u065f\u0670\u0640]/g, '')), x[0] !== 9, 'basmala ' + x[0]);
en.forEach((s, i) => { assert.equal(s.length, su[i][4]); s.forEach((v, j) => {
  assert.ok(v[0].startsWith(`(${j + 1})`) && v[0].length > 5, `${i + 1}:${j + 1}`);
  for (const m of v[0].matchAll(/\[(\d+)\]/g)) if (m[1] !== '403') /* 403 (7:143) is missing in QuranEnc's own file */ assert.ok((v[1] || '').includes(`[${m[1]}]`), `footnote ${m[1]} at ${i + 1}:${j + 1}`);
}); });
const counts = Object.fromEntries(ad.mine.map((d) => [d.id, d.count]));
for (const [k, v] of Object.entries({ kursi: 1, ikhlas: 3, falaq: 3, nas: 3, sayyid: 1, bismillah: 3, subhan: 100, tunjina: null })) assert.equal(counts[k], v, k);
for (const d of [...ad.mine, ...ad.pool]) { assert.ok(d.source && d.translit && (d.ar || d.quran), d.id); if (d.id !== 'tunjina') assert.ok(d.quran || d.meaning, d.id); }
const juz = JSON.parse(read('juz.json')); assert.equal(juz.length, 30);
const starts = juz.map((x) => want.indexOf(x.join(':'))); assert.ok(starts[0] === 0 && starts.every((x, i) => x >= 0 && (!i || x > starts[i - 1])), 'juz order');
// Hadith books: every chapter file is there, the totals match, and no entry is empty.
const books = JSON.parse(read('h/index.json')), H = {};
let total = 0;
for (const b of books) {
  H[b.id] = b.ch.map((c, i) => { const rows = JSON.parse(read(`h/${b.id}/${i + 1}.json`)); assert.equal(rows.length, c[1], `${b.id} ${i + 1}`); for (const r of rows) assert.ok(r[0] && /[\u0621-\u064a]/.test(r[2]) && r[3].trim(), `${b.id} ${r[0]}`); return rows; });
  const n = H[b.id].reduce((x, y) => x + y.length, 0); assert.equal(n, b.n, b.id); total += n;
}
// Every link to a hadith or verse lands on the right one.
const sets = JSON.parse(read('sets.json')), themes = JSON.parse(read('themes.json')), salah = JSON.parse(read('salah.json'));
const hits = ([b, c, i, ref, grade], ar) => { const r = H[b]?.[c - 1]?.[i]; assert.ok(r && r[0] === ref && r[1] === grade, `${b} ${ref}`); if (ar) assert.equal(r[2], ar, `${b} ${ref}`); };
const known = new Set(want), verse = (r) => { const m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(r); assert.ok(m, r); for (let a = +m[2]; a <= +(m[3] || m[2]); a++) assert.ok(known.has(`${m[1]}:${a}`), r); };
const occ = sets.occasions.flatMap((g) => g.sets), all = [...occ, ...sets.sets].flatMap((s) => [...(s.items || []), ...(s.evening || [])]);
const ids = {};
for (const d of all) { assert.ok(d.quran || d.ar || d.note, d.id); if (d.quran) verse(d.quran); (d.refs || []).forEach((r) => hits(r)); const k = JSON.stringify([d.quran || d.ar, d.count]); if (ids[d.id]) assert.equal(ids[d.id], k, 'same id, different text: ' + d.id); ids[d.id] = k; }
for (const t of themes) { assert.ok(t.q.length); t.q.forEach(verse); t.h.forEach((x) => { hits(x, x[5]); assert.ok(!/da'if|mawdu|munkar/i.test(x[4]) && (x[4] || ['bukhari', 'muslim'].includes(x[0])), `${t.id} ${x[0]} ${x[3]}`); }); t.d.forEach((o) => assert.ok(occ.some((s) => s.id === o), o)); }
for (const s of salah) for (const p of s.steps || []) { (p.refs || []).forEach((r) => hits(r)); (p.q || []).forEach(verse); for (const d of p.say || []) { if (d.quran) verse(d.quran); (d.refs || []).forEach((r) => hits(r)); } }
for (const x of JSON.parse(read('sunnah.json'))) { assert.ok(x.title && x.how && /^\d\d:\d\d$/.test(x.time) && (x.days || x.hijri) && x.h.length, x.id); x.h.forEach((y) => hits(y, y[5])); }
console.log(`${total} hadiths in ${books.length} books; ${occ.length} occasions, ${themes.length} topics; every link checked.`);
console.log('114 surahs, 6236 verses, Arabic and English complete;', ad.mine.length, 'adhkar and', ad.pool.length, '"give me one" texts, all with sources.');
for (const e of JSON.parse(read('calendar.json'))) { assert.ok(e.title && e.text && e.refs.length && e.on.every(([m, d]) => m >= 1 && m <= 12 && d >= 1 && d <= 30), e.id); e.refs.forEach((r) => hits(r)); }
// The duas for those who have passed, and the recordings.
const lv = JSON.parse(read('loved.json')), au = JSON.parse(read('audio.json')), every = new Set(['loved-m', 'loved-f', ...all.map((d) => d.id), ...[...ad.mine, ...ad.pool].map((d) => d.id)]);
for (const x of lv.do) hits(x[2], x[2][5]); lv.quran.forEach(([q]) => verse(q));
const bare = (t) => t.replace(/هَا(?=[ ،]|$)|(?<!الل)ه[ُِْ]?(?=[ ،]|$)/g, '#'); // her wording differs from his only in the endings
assert.equal(bare(lv.m.ar), bare(lv.f.ar)); assert.equal(lv.m.ar, all.find((d) => d.id === 'h156').ar);
for (const [k, c] of Object.entries(au.clips)) assert.ok(every.has(k) && (c[0] === 'h' ? /^\d{1,3}$/ : /^\d\d[ab]?$/).test(c[1]) && (!c[2] || au.notes[c[2]]), 'recording ' + k);
console.log(`${Object.keys(au.clips).length} duas have a recording.`);
for (const f of ['quran-uthmani.txt', 'quran-search.txt', 'quran-en.json', 'adhkar.json']) console.log(createHash('sha256').update(read(f)).digest('hex').slice(0, 16), f);
