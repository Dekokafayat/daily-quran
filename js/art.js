// Simple drawings for the prayer guide, made for this site. Faces are left blank on purpose.
const line = (pts, w, c) => `<polyline points="${pts}" fill="none" stroke="var(--${c})" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="var(--${c})"/>`;
const mat = '<path d="M22 186h196" stroke="var(--mat)" stroke-width="10" stroke-linecap="round"/><path d="M34 186h16M190 186h16" stroke="var(--gold)" stroke-width="3" stroke-linecap="round"/>';
const drop = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0-9c4 6 6 9 6 12a6 6 0 0 1-12 0c0-3 2-6 6-12z" fill="var(--water)"/>`;
const drops = (...p) => p.map(([x, y, s]) => drop(x, y, s)).join('');
const glow = (x, y, rx, ry = rx, rot = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${x} ${y})" fill="var(--gold)" opacity=".55"/>`;
const arrow = (d) => `<path d="${d}" fill="none" stroke="var(--gold)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;

// Heads. w: woman in a scarf, m: man in a cap. dir is 0 facing us, 1 facing right, -1 facing left.
function head(f, x, y, r = 17, dir = 0, tilt = 0) {
  const t = tilt ? ` transform="rotate(${tilt} ${x} ${y})"` : '';
  if (f === 'm') return `<g${t}>${dot(x, y, r, 'skin')}<path d="M${x - r - 1} ${y - 4}a${r + 1} ${r + 1} 0 0 1 ${2 * r + 2} 0q-${r + 1}-5-${2 * r + 2} 0z" fill="var(--cap)"/></g>`;
  return `<g${t}><circle cx="${x}" cy="${y}" r="${r + 5}" fill="var(--scarf)"/><ellipse cx="${x + dir * 7}" cy="${y + 1}" rx="${dir ? r - 6 : r - 4}" ry="${r - 2}" fill="var(--skin)"/></g>`;
}
const drape = (f, x, y) => (f === 'w' ? `<path d="M${x - 21} ${y}c-2 18-12 28-20 40q41 22 82 0c-8-12-18-22-20-40z" fill="var(--scarf)"/>` : '');
const robe = (x = 120) => `<path d="M${x - 24} 78q24-12 48 0l12 102q-36 6-72 0z" fill="var(--robe)"/>`;
const arms = (l, r) => line(l, 14, 'robe2') + line(r, 14, 'robe2') + [l, r].map((p) => { const [x, y] = p.split(' ').pop().split(',').map(Number); return dot(x, y, 7.5, 'skin'); }).join('');
const front = (f, l, r) => mat + (f === 'm' ? dot(120, 66, 9, 'skin') : '') + robe() + drape(f, 120, 56) + arms(l, r) + head(f, 120, 47);

function sitting(f, finger) {
  return mat + line('62,172 132,172', 20, 'robe') + line('70,158 130,160', 28, 'robe') + line('76,150 84,98', 40, 'robe') + (f === 'w' ? '<path d="M70 66q-8 22-12 44 26 18 50 6 0-28-6-48z" fill="var(--scarf)"/>' : dot(88, 76, 9, 'skin'))
    + line('88,102 96,132 126,146', 13, 'robe2') + dot(130, 147, 7.500, 'skin') + (finger ? `<path d="M134 146l15-3" stroke="var(--skin)" stroke-width="5" stroke-linecap="round"/>${arrow('M160 134l8-5M163 143h10M160 152l8 5')}` : '') + dot(56, 174, 8, 'skin') + head(f, 90, 54, 17, 1);
}
function sujud(f) {
  return mat + line('104,170 60,172', 18, 'robe') + line('102,166 82,130', 32, 'robe') + line('84,130 142,148', 38, 'robe') + (f === 'w' ? '<path d="M132 130q26 2 36 16l-14 24q-20-4-32-14z" fill="var(--scarf)"/>' : '') + line('138,150 134,172', 12, 'robe2') + dot(142, 177, 7.500, 'skin') + dot(54, 175, 8, 'skin') + head(f, 168, 160, 17, 1, 62);
}
function ruku(f) {
  return mat + line('88,116 88,172', 34, 'robe') + line('92,106 152,106', 40, 'robe') + dot(98, 180, 7, 'skin') + (f === 'w' ? '<path d="M144 84q22 0 34 6l0 34q-18 4-36 2z" fill="var(--scarf)"/>' : dot(172, 105, 9, 'skin')) + line('150,112 124,138 104,146', 13, 'robe2') + dot(102, 147, 7.500, 'skin') + head(f, 188, 106, 17, 1, 70) + arrow('M100 74h52');
}
// Washing: the upper body without a scarf, with the part being washed in gold.
const bust = (extra, l = '84,132 66,176', r = '156,132 174,176') => `<path d="M80 124q40-22 80 0l8 76H72z" fill="var(--robe)"/>${dot(120, 104, 13, 'skin')}<path d="M88 74a32 34 0 1 1 64 0z" fill="var(--hair)"/><ellipse cx="120" cy="76" rx="25" ry="30" fill="var(--skin)"/><ellipse cx="93" cy="78" rx="5" ry="8" fill="var(--skin)"/><ellipse cx="147" cy="78" rx="5" ry="8" fill="var(--skin)"/><path d="M92 66q28-22 56 0-4-30-28-30t-28 30z" fill="var(--hair)"/>${extra}${line(l, 15, 'skin')}${line(r, 15, 'skin')}`;
const palms = (x, y) => dot(x, y, 10, 'skin');
const tap = '<path d="M20 30h54q16 0 16 16v8M44 30V16M32 16h24" fill="none" stroke="var(--mat)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>';
const person = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${s})">${robe(0)}${drape(f, 0, 56)}${head(f, 0, 47)}</g>`;

const P = {
  clean: () => `${tap}${drops([90, 74], [90, 98, .8])}<path d="M66 128h108l-10 52H76z" fill="var(--robe)"/><path d="M58 126h124" stroke="var(--mat)" stroke-width="8" stroke-linecap="round"/>${drops([150, 60, 1.3], [180, 88, .9], [172, 40, .7])}`,
  dress: (f) => mat + robe() + drape(f, 120, 56) + (f === 'm' ? dot(120, 66, 9, 'skin') : '') + arms('98,88 90,134', '142,88 150,134') + head(f, 120, 47),
  clock: () => `<circle cx="120" cy="104" r="66" fill="var(--robe)"/><circle cx="120" cy="104" r="54" fill="var(--paper)"/><path d="M120 104V68M120 104l26 16" stroke="var(--scarf)" stroke-width="7" stroke-linecap="round"/><path d="M120 56v6M120 146v6M72 104h-6M174 104h6" stroke="var(--mat)" stroke-width="5" stroke-linecap="round"/>${arrow('M40 158q-20-40 0-84M34 82l6-10 9 7')}`,
  qibla: (f) => `<path d="M150 76l44-12 0 70-44 12zM150 76l-22-14 42-10 24 12z" fill="var(--kaba)"/><path d="M150 92l44-12v9l-44 12z" fill="var(--gold)"/><path d="M128 62l22 14v70l-22-16z" fill="var(--kaba)" opacity=".8"/>${mat}${person(66, 62, .66, f)}${arrow('M92 116h24M108 108l9 8-9 8')}`,
  heart: (f) => mat + robe() + drape(f, 120, 56) + (f === 'm' ? dot(120, 66, 9, 'skin') : '') + arms('98,88 90,134', '142,88 150,134') + head(f, 120, 47) + '<path d="M126 122c-9-6-14-11-14-17a7.500 7.500 0 0 1 14-4 7.500 7.500 0 0 1 14 4c0 6-5 11-14 17z" fill="var(--gold)"/>',
  bismillah: (f) => `${bust('', '84,132 74,160 102,150', '156,132 166,160 138,150')}<path d="M92 150q10-10 24-4l-4 14q-14 2-20-10zM148 150q-10-10-24-4l4 14q14 2 20-10z" fill="var(--skin)"/>${drops([40, 60], [200, 60], [28, 100, .7], [212, 100, .7])}`,
  hands: () => `${tap}${drops([90, 74, 1.1])}${glow(104, 122, 42, 30)}${line('176,190 146,152 104,120', 24, 'skin')}${line('32,190 62,156 96,128', 24, 'skin')}<path d="M104 120l-26-14M106 116l-20-18M96 128l28-12M98 134l30-6" stroke="var(--skin)" stroke-width="8" stroke-linecap="round"/><path d="M62 150l44-32" stroke="var(--paper)" stroke-width="2.500" opacity=".7"/>${drops([70, 172, .8], [128, 172, .9], [100, 158, .7])}`,
  mouth: () => bust(glow(120, 92, 13, 8), '84,132 66,176', '156,132 172,142 134,102') + palms(132, 100) + drops([110, 122, .8], [122, 134, .7]),
  nose: () => bust(glow(120, 80, 9, 13), '84,132 66,176', '156,132 174,132 132,90') + palms(131, 88) + drops([112, 106, .7], [122, 116, .7]),
  face: () => bust(glow(120, 76, 27, 33), '84,132 64,128 96,92', '156,132 176,128 144,92') + palms(98, 88) + palms(142, 88) + drops([120, 118, .9], [104, 126, .7], [138, 128, .7]),
  arms: () => `${tap}${drops([90, 76])}${line('216,124 150,140', 30, 'robe')}${glow(98, 136, 62, 20, -8)}${line('158,138 58,124', 24, 'skin')}<path d="M58 124l-26-10M58 126l-30 0M60 130l-28 10M66 118l-14-16" stroke="var(--skin)" stroke-width="8" stroke-linecap="round"/>${arrow('M60 162h92M142 154l11 8-11 8')}${drops([84, 178, .8], [120, 184, .7])}`,
  head: () => bust(glow(120, 50, 32, 18), '84,132 58,92 100,46', '156,132 182,92 140,46') + palms(102, 44) + palms(138, 44) + arrow('M70 34q50-34 100 0M160 32l11 3 1-12'),
  ears: () => bust(glow(91, 78, 13, 15) + glow(149, 78, 13, 15), '84,132 54,122 82,84', '156,132 186,122 158,84') + palms(82, 84) + palms(158, 84),
  feet: () => `${tap}${drops([90, 74], [92, 98, .8])}${glow(116, 156, 70, 28)}<path d="M128 60h44v72q2 18-6 38-4 8-16 8H62q-18 0-16-14 2-10 20-14 34-8 48-28 14-20 14-62z" fill="var(--skin)"/><path d="M122 40h56v46h-56z" fill="var(--robe)"/><path d="M60 162v10M70 160v10M80 158v8" stroke="var(--paper)" stroke-width="2.500" opacity=".7"/><circle cx="154" cy="138" r="5" fill="var(--paper)" opacity=".5"/>`,
  dua: (f) => mat + robe() + drape(f, 120, 56) + (f === 'm' ? dot(120, 66, 9, 'skin') : '') + line('98,88 86,118 108,104', 14, 'robe2') + line('142,88 154,118 132,104', 14, 'robe2') + '<path d="M100 98q8-8 19-3v14q-14 3-19-11zM140 98q-8-8-19-3v14q14 3 19-11z" fill="var(--skin)"/>' + head(f, 120, 47),
  adhan: () => `<path d="M172 186V70h30v116zM166 70h42v-9h-42zM174 61q0-20 13-27 13 7 13 27z" fill="var(--robe)"/><path d="M187 34V20" stroke="var(--gold)" stroke-width="4" stroke-linecap="round"/><path d="M184 98h6v14h-6zM184 132h6v14h-6z" fill="var(--paper)"/>${mat}<g transform="translate(-44 0)">${dot(120, 66, 9, 'skin')}${robe()}${arms('98,88 82,96 98,54', '142,88 158,96 142,54')}${head('m', 120, 47)}</g>${arrow('M112 34q10 12 0 26M126 26q16 20 0 42')}`,
  iqamah: () => mat + [48, 96, 144, 192].map((x) => person(x, 70, .6, 'm')).join(''),
  stand: (f) => front(f, '98,88 90,134', '142,88 150,134'),
  takbir: (f) => front(f, '98,90 74,104 82,58', '142,90 166,104 158,58') + arrow('M58 86V60M50 68l8-9 8 9M182 86V60M174 68l8-9 8 9'),
  qiyam: (f) => mat + (f === 'm' ? dot(120, 66, 9, 'skin') : '') + robe() + drape(f, 120, 56) + line('98,88 92,114 124,110', 14, 'robe2') + dot(128, 109, 7.500, 'skin') + line('142,88 148,114 118,104', 14, 'robe2') + dot(114, 103, 7.500, 'skin') + head(f, 120, 47),
  ruku, sujud,
  rise: (f) => front(f, '98,88 90,134', '142,88 150,134') + arrow('M196 150V84M186 95l10-12 10 12'),
  sit: (f) => sitting(f, false),
  tashahhud: (f) => sitting(f, true),
  salam: (f) => mat + [[74, -1, 'M42 58H20M28 50l-9 8 9 8'], [166, 1, 'M198 58h22M212 50l9 8-9 8']].map(([x, d, a]) => `<path d="M${x - 24} 92q24-14 48 0l16 78q4 14-10 14H${x - 30}q-14 0-10-14z" fill="var(--robe)"/>${f === 'w' ? `<path d="M${x - 20} 62c-2 18-10 26-16 36q36 20 72 0c-6-10-14-18-16-36z" fill="var(--scarf)"/>` : dot(x, 78, 9, 'skin')}${line(`${x - 22},104 ${x - 28},134 ${x - 14},154`, 12, 'robe2')}${line(`${x + 22},104 ${x + 28},134 ${x + 14},154`, 12, 'robe2')}${dot(x - 13, 156, 7, 'skin')}${dot(x + 13, 156, 7, 'skin')}${head(f, x, 58, 16, d)}${arrow(a)}`).join(''),
};
export function picture(name, f = 'w', label = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 240 200'); s.setAttribute('class', 'art');
  if (label) { s.setAttribute('role', 'img'); s.setAttribute('aria-label', label); } else s.setAttribute('aria-hidden', 'true');
  s.innerHTML = P[name](f);
  return s;
}
export const pictures = Object.keys(P);
