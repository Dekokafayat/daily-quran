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
const b = parse(read('quran-uthmani.txt'));
for (const x of b.filter((x) => x[1] === 1 && x[0] !== 1)) assert.equal(/^بسم ٱلله ٱلرحمن ٱلرحيم /.test(x[2].replace(/[\u064b-\u065f\u0670\u0640]/g, '')), x[0] !== 9, 'basmala ' + x[0]);
en.forEach((s, i) => { assert.equal(s.length, su[i][4]); s.forEach((v, j) => {
  assert.ok(v[0].startsWith(`(${j + 1})`) && v[0].length > 5, `${i + 1}:${j + 1}`);
  for (const m of v[0].matchAll(/\[(\d+)\]/g)) if (m[1] !== '403') /* 403 (7:143) is missing in QuranEnc's own file */ assert.ok((v[1] || '').includes(`[${m[1]}]`), `footnote ${m[1]} at ${i + 1}:${j + 1}`);
}); });
const counts = Object.fromEntries(ad.mine.map((d) => [d.id, d.count]));
assert.deepEqual(counts, { kursi: 1, ikhlas: 3, falaq: 3, nas: 3, sayyid: 1, bismillah: 3, subhan: 100, tunjina: null });
for (const d of [...ad.mine, ...ad.pool]) { assert.ok(d.source && d.translit && (d.ar || d.quran), d.id); if (d.id !== 'tunjina') assert.ok(d.quran || d.meaning, d.id); }
console.log('114 surahs, 6236 verses, Arabic and English complete;', ad.mine.length, 'adhkar and', ad.pool.length, '"give me one" texts, all with sources.');
for (const f of ['quran-uthmani.txt', 'quran-search.txt', 'quran-en.json', 'adhkar.json']) console.log(createHash('sha256').update(read(f)).digest('hex').slice(0, 16), f);
