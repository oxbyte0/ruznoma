'use strict';
/* Whole folders in and out: notes of Obsidian or Notion come in, and notes go out as Markdown or as a small website.
   The person picks the folder in a window of the system. Links that lead out of it are not followed. */
const fs = require('node:fs');
const path = require('node:path');

const fail = (code) => Object.assign(new Error(code), { code });
const MOST = { notes: 10000, text: 2e6, file: 5e7, all: 1e9, deep: 16 };
const FILE = /\.(png|jpe?g|gif|webp|svg|bmp|avif|pdf|mp3|m4a|ogg|wav|mp4|webm|zip|docx?|xlsx?|pptx?|csv|txt)$/i;

const read = async (root, put) => {
  const notes = [], files = {}; let all = 0, left = 0;
  const walk = async (dir, deep) => {
    if (deep > MOST.deep) return;
    for (const e of (await fs.promises.readdir(dir, { withFileTypes: true })).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.name.startsWith('.')) continue; const at = path.join(dir, e.name), rel = path.relative(root, at).split(path.sep).join('/');
      if (e.isDirectory()) { await walk(at, deep + 1); continue; } if (!e.isFile()) continue;              // a link is neither
      const s = await fs.promises.stat(at), md = /\.(md|markdown)$/i.test(e.name); if (s.size > (md ? MOST.text : MOST.file) || all + s.size > MOST.all || (md && notes.length >= MOST.notes)) { if (md || FILE.test(e.name)) left++; continue; }
      if (md) { all += s.size; notes.push({ path: rel, text: await fs.promises.readFile(at, 'utf8'), at: Math.round(s.mtimeMs) }); } else if (FILE.test(e.name) && s.size) { all += s.size; files[rel] = { ...(await put(await fs.promises.readFile(at))), name: e.name }; }
    }
  };
  await walk(root, 0); return { notes, files, left };
};

const PART = /^[^\\/:*?"<>|\u0000-\u001f]{1,120}$/;
// names that a folder may get: no way up, no hidden files, nothing that a system runs
const check = (l) => {
  if (!Array.isArray(l) || !l.length || l.length > 20000) throw fail('empty');
  return l.map((x) => { if (typeof x?.name !== 'string') throw fail('badFile'); const parts = x.name.split('/'); if (parts.length > 12 || !parts.every((p) => PART.test(p) && !p.startsWith('.') && !/[. ]$/.test(p)) || !/\.(md|html|css|js|xml|json|png|jpe?g|gif|webp|svg|bmp|avif|pdf|mp3|m4a|ogg|wav|mp4|webm|zip|docx?|xlsx?|pptx?|csv|txt)$/i.test(parts.at(-1)) || !(typeof x.text === 'string' ? x.text.length < 2e7 : /^[a-f0-9]{64}$/.test(x.file))) throw fail('badFile'); return { parts, text: x.text, file: x.file }; });
};
// into a new folder inside the chosen one; an older folder of the same name is not touched
const write = async (root, name, files, get) => {
  const base = PART.test(name) && !name.startsWith('.') ? name : 'Notes'; let to = path.join(root, base); for (let i = 2; fs.existsSync(to); i++) to = path.join(root, `${base} ${i}`);
  await fs.promises.mkdir(to);
  for (const f of files) { const at = path.join(to, ...f.parts); await fs.promises.mkdir(path.dirname(at), { recursive: true }); await fs.promises.writeFile(at, f.file ? await get(f.file) : f.text); }
  return { name: path.basename(to), n: files.length };
};

module.exports = { read, check, write };
