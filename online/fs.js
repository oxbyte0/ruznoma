'use strict';
/* The part of node:fs that the program uses, kept in memory and written to IndexedDB in the order of the changes.
   A change of several files that belong together (write to a temporary name, then rename) reaches the disk in one transaction. */
const { Buffer } = require('buffer');
const files = new Map(), dirs = new Set(['/']); let db = null, dirty = new Set(), line = Promise.resolve(), planned = null, failed = null;
const SCRATCH = /^\/scratch\//;                        // folders that were picked for one import or export; never kept
const LAZY = /\/files\/[a-f0-9]{64}$/;                 // files of notes are read when they are asked for
const err = (code, p) => Object.assign(new Error(`${code}: ${p}`), { code }), up = (p) => p.replace(/\/[^/]*$/, '') || '/';
const need = (p) => { const f = files.get(p); if (!f) throw err(dirs.has(p) ? 'EISDIR' : 'ENOENT', p); return f; };
const bytes = (x) => (typeof x === 'string' ? Buffer.from(x, 'utf8') : Buffer.from(x)), touch = (p) => { if (!SCRATCH.test(p)) dirty.add(p); plan(); };
const plan = () => (planned ||= new Promise((ok, no) => { const go = () => { planned = null; const l = [...dirty]; dirty = new Set(); commit(l).then(ok, no); }; line = line.then(() => new Promise((r) => queueMicrotask(() => { go(); r(); }))); }));
const commit = (l) => (last = last.catch(() => {}).then(() => new Promise((ok, no) => {
  if (!l.length) return ok(); const t = db.transaction('files', 'readwrite', { durability: 'strict' }), s = t.objectStore('files');
  for (const p of l) { const f = files.get(p); if (!f) s.delete(p); else if (f.data) s.put({ data: f.data, at: f.at }, p); else if (f.from) { const g = s.get(f.from); const to = p; g.onsuccess = () => g.result && s.put(g.result, to); } }
  t.oncomplete = () => { failed = null; ok(); }; t.onabort = t.onerror = () => { for (const p of l) dirty.add(p); failed = err(t.error?.name === 'QuotaExceededError' ? 'ENOSPC' : 'EIO', l[0]); no(failed); };
})));
let last = Promise.resolve();
const done = async () => { while (planned || dirty.size) await (planned || plan()); await last; if (failed) throw failed; };
const quiet = () => { plan().catch(() => {}); };

const fs = {
  mkdirSync(p, o) { if (o?.recursive) { for (let q = p; q !== '/'; q = up(q)) dirs.add(q); return; } if (dirs.has(p)) throw err('EEXIST', p); dirs.add(p); },
  existsSync: (p) => files.has(p) || dirs.has(p),
  readFileSync(p, e) { const f = need(p); if (!f.data) throw err('EAGAIN', p); const b = Buffer.from(f.data); return e ? b.toString(typeof e === 'string' ? e : e.encoding) : b; },
  writeFileSync(p, x) { if (!dirs.has(up(p))) throw err('ENOENT', p); files.set(p, { data: Uint8Array.from(bytes(x)), at: Date.now() }); touch(p); quiet(); },
  copyFileSync(a, b) { const f = need(a); files.set(b, { ...f, at: Date.now(), ...(f.data ? {} : { from: f.from || a, size: f.size }) }); touch(b); quiet(); },
  renameSync(a, b) {
    if (files.has(a)) { const f = need(a); files.set(b, f.data ? f : { ...f, from: f.from || a }); files.delete(a); touch(b); touch(a); return quiet(); }
    if (!dirs.has(a)) throw err('ENOENT', a); for (const p of [...files.keys()]) if (p.startsWith(a + '/')) { files.set(b + p.slice(a.length), files.get(p)); files.delete(p); touch(b + p.slice(a.length)); touch(p); } for (const d of [...dirs]) if (d === a || d.startsWith(a + '/')) { dirs.delete(d); dirs.add(b + d.slice(a.length)); } quiet();
  },
  rmSync(p, o) { if (files.delete(p)) { touch(p); return quiet(); } if (!dirs.has(p)) { if (o?.force) return; throw err('ENOENT', p); } for (const q of [...files.keys()]) if (q.startsWith(p + '/')) { files.delete(q); touch(q); } for (const d of [...dirs]) if (d === p || d.startsWith(p + '/')) dirs.delete(d); quiet(); },
  unlinkSync: (p) => fs.rmSync(p), rm: (p, o, cb) => { fs.rmSync(p, o); cb?.(); },
  readdirSync(p, o) { if (!dirs.has(p)) throw err('ENOENT', p); const at = p === '/' ? '/' : p + '/', out = new Map(); for (const q of files.keys()) if (q.startsWith(at) && !q.slice(at.length).includes('/')) out.set(q.slice(at.length), false); for (const d of dirs) if (d !== p && d.startsWith(at) && !d.slice(at.length).includes('/')) out.set(d.slice(at.length), true); return [...out].map(([name, dir]) => (o?.withFileTypes ? { name, isDirectory: () => dir, isFile: () => !dir, isSymbolicLink: () => false } : name)); },
  statSync(p, o) { const f = files.get(p), dir = dirs.has(p); if (!f && !dir) { if (o?.throwIfNoEntry === false) return undefined; throw err('ENOENT', p); } return { size: f ? f.data?.length ?? f.size : 0, mtimeMs: f?.at || 0, isDirectory: () => dir, isFile: () => !!f }; },
  openSync(p) { fs.writeFileSync(p, ''); return p; }, writeSync(h, x) { fs.writeFileSync(h, x); }, fsyncSync() {}, closeSync() {},
};
// these say when the change is on the disk
fs.promises = {
  readFile: async (p, e) => { const f = need(p); if (!f.data) f.data = await fetch_(f.from || p); return fs.readFileSync(p, e); },
  writeFile: async (p, x) => { fs.writeFileSync(p, x); await done(); }, rename: async (a, b) => { fs.renameSync(a, b); await done(); }, rm: async (p, o) => { fs.rmSync(p, o); await done(); }, mkdir: async (p, o) => fs.mkdirSync(p, o), stat: async (p) => fs.statSync(p), readdir: async (p, o) => fs.readdirSync(p, o),
  open: async (p) => ({ writeFile: async (x) => fs.writeFileSync(p, x), sync: async () => {}, close: async () => {} }),
};
const fetch_ = (p) => new Promise((ok, no) => { const g = db.transaction('files').objectStore('files').get(p); g.onsuccess = () => (g.result ? ok(g.result.data) : no(err('ENOENT', p))); g.onerror = () => no(err('EIO', p)); });
fs.start = async (name = 'ruznoma') => {
  db = await new Promise((ok, no) => { const r = indexedDB.open(name, 1); r.onupgradeneeded = () => r.result.createObjectStore('files'); r.onsuccess = () => ok(r.result); r.onerror = () => no(err('EIO', name)); });
  await new Promise((ok, no) => { const c = db.transaction('files').objectStore('files').openCursor(); c.onerror = () => no(err('EIO', name)); c.onsuccess = () => { const x = c.result; if (!x) return ok(); const lazy = LAZY.test(x.key); files.set(x.key, { data: lazy ? null : x.value.data, size: x.value.data.length, at: x.value.at }); fs.mkdirSync(up(x.key), { recursive: true }); x.continue(); }; });
};
fs.all = async (dir) => { for (const [p, f] of files) if (!f.data && p.startsWith(dir)) f.data = await fetch_(f.from || p); };      // before a backup, which reads without waiting
fs.done = done;
module.exports = fs;
