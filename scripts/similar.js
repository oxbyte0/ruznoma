'use strict';
/* node scripts/similar.js: finds verses that are easy to mix up, from the text in web/data/quran.json, and writes web/data/similar.json.
   Two verses are close when their words, in the same order and without vowel marks, agree for the most part, or when a
   long run of words is the same in both. Pairs from data/mutashabihat.json come first: a list by Waqar144, a hafiz, after the work
   of Qari Idrees Al Asim (github.com/Waqar144/Quran_Mutashabihat_Data, CC0). Pairs found only here carry a "~". */
const fs = require('node:fs');
const path = require('node:path');
const { words } = require('../web/js/closest');

const RUN = 4;            // words in a row that make two verses worth comparing
const SHARE = 0.62;       // how much of both verses must agree
const LONG = 6;           // a run this long is enough by itself
const EACH = 6;           // the closest ones kept for a verse
const COMMON = 60;        // a run found in more verses than this says nothing

const build = (q, list = {}) => {
  const v = q.flatMap((s, i) => s.map((t, j) => ({ s: i + 1, a: j + 1, w: words(t) }))), at = new Map();
  v.forEach((x, n) => { for (let i = 0; i + 3 <= x.w.length; i++) { const k = x.w.slice(i, i + 3).join(' '); if (!at.has(k)) at.set(k, new Set()); at.get(k).add(n); } });
  const pairs = new Map(); for (const set of at.values()) { if (set.size < 2 || set.size > COMMON) continue; const l = [...set]; for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const k = l[i] * 10000 + l[j]; pairs.set(k, (pairs.get(k) || 0) + 1); } }
  const near = v.map(() => []);
  const put = (i, j, p) => { near[i].push([p, j]); near[j].push([p, i]); };
  // whole short verses that return word for word have too few words for the runs above
  const whole = new Map(); v.forEach((x, n) => { if (x.w.length < 2) return; const k = x.w.join(' '); if (!whole.has(k)) whole.set(k, []); whole.get(k).push(n); });
  const done = new Set(); for (const l of whole.values()) if (l.length > 1 && l.length <= 12) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { done.add(l[i] * 10000 + l[j]); put(l[i], l[j], 1); }
  for (const k of pairs.keys()) {
    if (done.has(k)) continue; const i = Math.floor(k / 10000), j = k % 10000, a = v[i].w, b = v[j].w;
    const row = new Uint16Array(b.length + 1), run = new Uint16Array(b.length + 1); let best = 0;
    for (let x = 1; x <= a.length; x++) { let diag = 0, dr = 0; for (let y = 1; y <= b.length; y++) { const up = row[y], ur = run[y]; if (a[x - 1] === b[y - 1]) { row[y] = diag + 1; run[y] = dr + 1; if (run[y] > best) best = run[y]; } else { row[y] = Math.max(up, row[y - 1]); run[y] = 0; } diag = up; dr = ur; } }
    const share = (2 * row[b.length]) / (a.length + b.length), part = row[b.length] / Math.min(a.length, b.length);
    if ((share >= SHARE && best >= 3) || best >= LONG || (best >= RUN && part >= 0.7)) put(i, j, Math.min(0.99, Math.max(share, best / 20)));
  }
  // the list counts verses from 0 through the whole Quran; a group of verses in a row is paired verse by verse
  const told = v.map(() => new Set()), add = (i, j) => { if (v[i] && v[j] && i !== j) { told[i].add(j); told[j].add(i); } };
  for (const e of Object.values(list).flat()) for (const m of e.muts) { const a = [].concat(e.src.ayah), b = [].concat(m.ayah); if (a.length === b.length) a.forEach((x, i) => add(x, b[i])); else add(a[0], b[0]); }
  const out = {}, id = (j) => v[j].s + ':' + v[j].a;
  near.forEach((l, i) => { const score = new Map(l.map(([p, j]) => [j, p])), first = [...told[i]].sort((x, y) => (score.get(y) || 0) - (score.get(x) || 0) || x - y), rest = l.filter(([, j]) => !told[i].has(j)).sort((x, y) => y[0] - x[0] || x[1] - y[1]).map(([, j]) => '~' + id(j)), all = [...first.map(id), ...rest].slice(0, Math.max(EACH, Math.min(first.length, 12))); if (all.length) out[id(i)] = all; });
  return out;
};
if (require.main === module) {
  const web = path.join(__dirname, '../web/data'), t = Date.now(), r = build(JSON.parse(fs.readFileSync(path.join(web, 'quran.json'), 'utf8')), JSON.parse(fs.readFileSync(path.join(__dirname, '../data/mutashabihat.json'), 'utf8')));
  fs.writeFileSync(path.join(web, 'similar.json'), JSON.stringify(r)); console.log(`${Object.keys(r).length} verses have close ones, ${Date.now() - t} ms`);
}
module.exports = { build };
