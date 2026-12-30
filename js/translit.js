// Tanzil's transliteration, shown with one mark per sound in place of its underlining:
// ā long a, ḥ ح, ḍ ض, ṣ ص, ṭ ط, dh ذ, ẓ ظ, ʿ ع. Its bold letters are the silent ones, shown fainter.
const MARK = { a: 'ā', h: 'ḥ', d: 'ḍ', s: 'ṣ', t: 'ṭ', A: 'Ā', H: 'Ḥ', D: 'Ḍ', S: 'Ṣ', T: 'Ṭ' };
// Five typing slips in the source file, found by comparing its letters with the Arabic.
const SLIPS = { '2:119': ['Aaan', 'AAan'], '20:99': ['thikra', '<u>th</u>ikra'], '26:119': ['almashhoon', 'almash<u>h</u>oon'], '38:22': ['Ith ', 'I<u>th</u> '], '114:6': ['<b>m</b>', '<b>i</b>'] };
export function readable(ref, raw) { // [[text, silent], ...]
  if (SLIPS[ref]) raw = raw.replace(...SLIPS[ref]);
  const on = { u: false, i: false, b: false }, out = [];
  for (const p of raw.replace(/AA/g, 'ʿ').match(/<[^>]*>|[^<]+/g) || []) {
    const tag = /^<(\/?)([a-z]+)>$/i.exec(p);
    if (tag) { on[tag[2].toLowerCase()] = !tag[1]; continue; }
    const t = on.u ? p.replace(/th|[ahdst]/gi, (c) => (c.length > 1 ? (on.i ? 'ẓ' : 'dh') : MARK[c])) : p, last = out.at(-1);
    if (last && last[1] === on.b) last[0] += t; else out.push([t, on.b]);
  }
  return out;
}
