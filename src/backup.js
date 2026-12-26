'use strict';
/* Encrypted copies of an account in a folder the person picks.
   A copy holds the account's own files as they are on the disk, so it is encrypted from the start and opens with the same
   password or the recovery key. The files of an account:
     account.json   the locks (salts and wrapped keys), no items
     data, vault    the items and the passwords, sealed
     channels.bin   where alerts are sent, sealed */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const { copyMissing, ID: FILE_ID } = require('./files');

const EMBED = 1e8;              // files of notes up to this size go into a single backup file
const HEAD = 'RUZNOMA-BACKUP-1\n';
const MAX = 4e8;
const EVERY = 864e5;
const LOOK = 30 * 864e5;
const KEEP = 14;
const PARTS = { data: path.join('data', 'ruznoma.json'), vault: path.join('vault', 'ruznoma.json'), channels: 'channels.bin' };
const fail = (code) => Object.assign(new Error(code), { code });
const sum = (b) => crypto.createHash('sha256').update(b).digest('base64');

// text of one file with everything in it
const pack = (folder, now, files = false) => {
  const meta = JSON.parse(fs.readFileSync(path.join(folder, 'account.json'), 'utf8')), parts = {};
  for (const [k, f] of Object.entries(PARTS)) if (fs.existsSync(path.join(folder, f))) { const b = fs.readFileSync(path.join(folder, f)); parts[k] = { sum: sum(b), b: b.toString('base64') }; }
  if (!parts.data) throw fail('empty');
  const extra = {}; let left = 0, size = 0;
  if (files) for (const f of fs.existsSync(path.join(folder, 'files')) ? fs.readdirSync(path.join(folder, 'files')).filter((x) => FILE_ID.test(x)) : []) { const at = path.join(folder, 'files', f); size += fs.statSync(at).size; if (size > EMBED) left++; else extra[f] = fs.readFileSync(at).toString('base64'); }
  return HEAD + JSON.stringify({ id: path.basename(folder), made: now, meta, parts, ...(Object.keys(extra).length ? { files: extra } : {}), ...(left ? { left } : {}) });
};
// gives back { id, made, meta, parts: { data: Buffer, ... } }; anything that is not whole is refused
const unpack = (text) => {
  let j; try { if (typeof text !== 'string' || text.length > MAX || !text.startsWith(HEAD)) throw 0; j = JSON.parse(text.slice(HEAD.length)); } catch { throw fail('badBackup'); }
  const b64 = (x) => typeof x === 'string' && /^[A-Za-z0-9+/]*={0,2}$/.test(x), m = j?.meta, k = m?.kdf;
  if (!j || typeof j.id !== 'string' || !/^[a-f0-9]{16}$/.test(j.id) || !Number.isFinite(j.made) || !m || m.v !== 1 || typeof m.name !== 'string' || !m.name.trim() || m.name.length > 100 || !k || ![k.N, k.r, k.p].every(Number.isInteger) || k.N > 2 ** 20 || k.N < 2 || k.r > 32 || k.r < 1 || k.p > 16 || k.p < 1 || ![k.salt, m.secret, m.keys, m.recovery?.salt, m.recovery?.keys].every(b64) || !m.factors || !j.parts?.data) throw fail('badBackup');
  const parts = {}; for (const n of Object.keys(PARTS)) { const x = j.parts[n]; if (!x) continue; if (!b64(x.b)) throw fail('badBackup'); const b = Buffer.from(x.b, 'base64'); if (sum(b) !== x.sum) throw fail('badBackup'); parts[n] = b; }
  const files = {}; for (const [n, x] of Object.entries(j.files && typeof j.files === 'object' ? j.files : {})) { if (!FILE_ID.test(n) || !b64(x)) throw fail('badBackup'); files[n] = Buffer.from(x, 'base64'); }
  // only what an account needs, each with its type
  const meta = { v: 1, name: m.name, colour: Number.isInteger(m.colour) ? m.colour : 0, created: Number.isFinite(m.created) ? m.created : 0, last: 0, factors: { keyFile: m.factors.keyFile === true, device: m.factors.device === true }, kdf: { N: k.N, r: k.r, p: k.p, salt: k.salt }, secret: m.secret, keys: m.keys, recovery: { salt: m.recovery.salt, keys: m.recovery.keys }, ...(m.options && typeof m.options === 'object' ? { options: m.options } : {}) };
  return { id: j.id, made: j.made, meta, parts, files };
};
// puts the account of a backup into its own folder. The folder appears complete or not at all.
const filesOf = (dir, id) => path.join(dir, `Ruznoma-files-${id.slice(0, 6)}`);
const place = (accounts, b, near = '') => {
  const to = path.join(accounts, b.id), tmp = to + '.new'; if (fs.existsSync(to)) throw fail('here');
  fs.rmSync(tmp, { recursive: true, force: true }); fs.mkdirSync(tmp, { recursive: true, mode: 0o700 });
  for (const [k, f] of Object.entries(PARTS)) if (b.parts[k]) { fs.mkdirSync(path.dirname(path.join(tmp, f)), { recursive: true, mode: 0o700 }); fs.writeFileSync(path.join(tmp, f), b.parts[k], { mode: 0o600 }); }
  const to_ = path.join(tmp, 'files'); if (Object.keys(b.files || {}).length) { fs.mkdirSync(to_, { recursive: true, mode: 0o700 }); for (const [n, x] of Object.entries(b.files)) fs.writeFileSync(path.join(to_, n), x, { mode: 0o600 }); } if (near) copyMissing(filesOf(near, b.id), to_);
  fs.writeFileSync(path.join(tmp, 'account.json'), JSON.stringify(b.meta), { mode: 0o600 }); fs.renameSync(tmp, to);
};

const nameOf = (id, ms) => `Ruznoma-backup-${id.slice(0, 6)}-${new Date(ms).toISOString().slice(0, 10)}.ruznoma`;
class Keeper {
  // o: { id, folder, codec, load() and save(x) for its own settings, now, log }
  constructor(o) { Object.assign(this, o); const s = o.load() || {}; this.s = { dir: typeof s.dir === 'string' ? s.dir : '', last: +s.last || 0, looked: +s.looked || 0, bad: typeof s.bad === 'string' ? s.bad : '', since: +s.since || 0, tried: 0 }; }
  about() { const { dir, last, looked, bad, since } = this.s; return { dir, last, looked, bad, since, name: dir ? path.basename(dir) || dir : '' }; }
  put(x) { Object.assign(this.s, x); const { tried: _t, ...s } = this.s; this.save(s); }
  files() { const re = new RegExp(`^Ruznoma-backup-${this.id.slice(0, 6)}-\\d{4}-\\d\\d-\\d\\d\\.ruznoma$`); return fs.readdirSync(this.s.dir).filter((f) => re.test(f)).sort().map((f) => path.join(this.s.dir, f)); }
  // opens a copy in memory and reads the items in it; returns how many there are
  look(file) { const b = unpack(fs.readFileSync(file, 'utf8')); if (b.id !== this.id) throw fail('otherAccount'); let j; try { j = JSON.parse(this.codec.decode(b.parts.data)); } catch { throw fail('badBackup'); } return Object.keys(j.data || {}).length; }
  make() {
    const { dir } = this.s, now = this.now(); if (!dir) return false;
    try {
      if (!fs.statSync(dir, { throwIfNoEntry: false })?.isDirectory()) throw fail('noFolder');
      const to = path.join(dir, nameOf(this.id, now)), tmp = to + '.part', h = fs.openSync(tmp, 'w', 0o600);
      try { fs.writeSync(h, pack(this.folder, now)); fs.fsyncSync(h); } finally { fs.closeSync(h); }
      this.look(tmp); fs.renameSync(tmp, to);                    // the older copy of today goes only after the new one was read back
      copyMissing(path.join(this.folder, 'files'), filesOf(dir, this.id));      // each file of a note once; they never change
      for (const f of this.files().slice(0, -KEEP)) fs.rmSync(f, { force: true });
      this.put({ last: now, looked: now, bad: '', since: 0 }); return true;
    } catch (e) {
      try { for (const f of fs.readdirSync(dir)) if (f.startsWith(`Ruznoma-backup-${this.id.slice(0, 6)}-`) && f.endsWith('.part')) fs.rmSync(path.join(dir, f), { force: true }); } catch { /* the folder is not there */ }
      const bad = ['noFolder', 'badBackup', 'empty'].includes(e.code) ? e.code : ['ENOSPC', 'EDQUOT'].includes(e.code) ? 'full' : ['EACCES', 'EPERM', 'EROFS'].includes(e.code) ? 'denied' : 'error';
      this.log('backup: ' + (e.code || e.name)); this.put({ bad, since: this.s.since || now }); return false;
    }
  }
  // called often; does something once a day, looks at an untouched copy once a month, and after a failure waits an hour
  tick() {
    const t = this.now(); if (!this.s.dir || t - this.s.tried < 36e5) return false;
    if (t - this.s.last >= EVERY || t < this.s.last) { this.s.tried = t; return this.make(); }
    if (t - this.s.looked >= LOOK) { this.s.tried = t; try { this.look(this.files().pop()); this.put({ looked: t }); } catch (e) { this.put({ bad: 'badBackup', since: this.s.since || t }); this.log('backup check: ' + (e.code || e.name)); } }
    return false;
  }
}

module.exports = { pack, unpack, place, Keeper, HEAD, MAX, nameOf };
