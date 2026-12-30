// Run before publishing: gives the offline copy a new name when any file changed.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const root = new URL('../', import.meta.url), sw = readFileSync(new URL('sw.js', root), 'utf8');
const files = [...sw.match(/FILES = \[(.*?)\]/s)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]).filter((f) => f !== './');
const h = createHash('sha256'); for (const f of files) h.update(readFileSync(new URL(f, root)));
writeFileSync(new URL('sw.js', root), sw.replace(/daily-quran-[\w]+'/, `daily-quran-${h.digest('hex').slice(0, 10)}'`));
