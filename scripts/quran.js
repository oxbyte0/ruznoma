'use strict';
/* npm run quran: takes the newest translations of the Quran from QuranEnc.com, unchanged and with their footnotes. Its terms ask for
   exactly that: no change to the text, the source and the version named, and the latest version used. npm run release needs it. */
const fs = require('node:fs'), path = require('node:path');
const API = 'https://quranenc.com/api/v1/', file = path.join(__dirname, '..', 'web', 'data', 'quran-tr.json'), quran = require('../web/data/quran.json');
// Russian: the site shows a text by Abu Adel but names no version for it in this list, so its terms cannot be kept yet. It is taken when it appears
const WANT = { en: 'english_saheeh', tg: 'tajik_arifi', ru: 'russian_aboadel' }, NEEDED = ['en', 'tg'];
const get = async (u) => { for (let n = 0; ; n++) { try { const r = await fetch(API + u, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`${r.status} for ${u}`); return await r.json(); } catch (e) { if (n > 3) throw e; await new Promise((x) => setTimeout(x, 2000 * 2 ** n)); } } };
// one surah as the site gives it, or an error when a verse is missing
const take = (l, s, count) => { const rows = l.map((x) => ({ a: +x.aya, t: String(x.translation), f: String(x.footnotes || '').trim() })); if (rows.length !== count || rows.some((x, i) => x.a !== i + 1 || !x.t.trim())) throw new Error(`surah ${s} is not whole`); return rows; };
const main = async () => {
  const out = { about: {}, notes: {} }, all = (await get('translations/list')).translations;
  for (const [k, key] of Object.entries(WANT)) {
    const t = all.find((x) => x.key === key); if (!t?.version) { if (NEEDED.includes(k)) throw new Error('no translation for ' + k); console.log(`${key} is not offered with a version`); continue; }
    out.about[k] = { key: t.key, title: t.title, version: String(t.version) }; out[k] = []; out.notes[k] = {};
    for (let s = 1; s <= 114; s++) { const rows = take((await get(`translation/sura/${t.key}/${s}`)).result, s, quran[s - 1].length); out[k].push(rows.map((x) => x.t)); for (const x of rows) if (x.f) out.notes[k][`${s}:${x.a}`] = x.f; process.stdout.write(`\r${t.title} ${t.version}: ${s} of 114`); await new Promise((r) => setTimeout(r, 300)); }
    process.stdout.write('\n');
  }
  fs.writeFileSync(file + '.tmp', JSON.stringify(out)); fs.renameSync(file + '.tmp', file);
};
module.exports = { take };
if (require.main === module) main().catch((e) => { console.error('Nothing was changed: ' + e.message); process.exit(1); });
