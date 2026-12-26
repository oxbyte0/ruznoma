'use strict';
/* The same account on several computers, through a folder that something else carries between them: Syncthing, a cloud drive,
   a network disk or a USB stick. There is no server of ours, and what lies in the folder is encrypted with the key of the account.

   Each computer writes only its own file, so two of them never write to the same one. The file holds all items with the time of
   their last change, also of deleted ones. A computer reads the files of the others and takes every item that is newer there.
   When a note was changed on both sides, the older text goes into its history, so nothing that was written is lost. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { copyMissing } = require('./files');

const SHARED = { data: /^lists\//, vault: /^/ };                     // rates, news and what belongs to one screen stay where they are
const GONE = 180 * 864e5;                        // how long a deletion is remembered
const EVERY = 30000;
const DEVICE = /^[a-f0-9]{16}$/;
const HOUR = 36e5;

class Sync {
  // parts: { data: Storage, vault: Storage or null }; both have data, times and codec
  constructor({ id, load, save, parts, files, now = Date.now, log = () => {}, changed = () => {} }) {
    Object.assign(this, { id, save_: save, parts, files, now, log, changed }); const s = load() || {};
    this.s = { dir: typeof s.dir === 'string' ? s.dir : '', device: DEVICE.test(s.device) ? s.device : crypto.randomBytes(8).toString('hex'), last: +s.last || 0, bad: '', seen: s.seen && typeof s.seen === 'object' ? s.seen : {}, wrote: {} }; this.looked = 0;
  }
  get folder() { return path.join(this.s.dir, `Ruznoma-sync-${this.id.slice(0, 6)}`); }
  about() { let n = 0; try { n = new Set(fs.readdirSync(this.folder).map((f) => f.split('.')[0]).filter((d) => DEVICE.test(d) && d !== this.s.device)).size; } catch { n = 0; } return { on: !!this.s.dir, name: this.s.dir ? path.basename(this.s.dir) || this.s.dir : '', dir: this.s.dir, last: this.s.last, bad: this.s.bad, others: n }; }
  keep() { const { wrote: _w, ...s } = this.s; this.save_(s); }
  start(dir) { this.s.dir = dir; this.s.seen = {}; this.s.wrote = {}; this.keep(); this.run(true); return this.about(); }
  stop() { if (this.s.dir) for (const k of ['data', 'vault']) fs.rmSync(path.join(this.folder, `${this.s.device}.${k}`), { force: true }); this.s.dir = ''; this.s.bad = ''; this.keep(); return this.about(); }
  tick() { const t = this.now(); if (this.s.dir && t - this.looked >= EVERY) this.run(); }

  run(all = false) {
    if (!this.s.dir) return false; this.looked = this.now(); let took = 0;
    try {
      if (!fs.statSync(this.s.dir, { throwIfNoEntry: false })?.isDirectory()) throw Object.assign(new Error('noFolder'), { code: 'noFolder' });
      fs.mkdirSync(this.folder, { recursive: true, mode: 0o700 });
      for (const [k, store] of Object.entries(this.parts())) if (store) { took += this.read(k, store); this.write(k, store, all); }
      copyMissing(this.files, path.join(this.folder, 'files')); copyMissing(path.join(this.folder, 'files'), this.files);
      if (this.s.bad || this.now() - this.s.last > HOUR || took) { this.s.bad = ''; this.s.last = this.now(); this.keep(); } else this.s.last = this.now();
    } catch (e) { const bad = ['noFolder', 'badSync'].includes(e.code) ? e.code : ['ENOSPC', 'EDQUOT'].includes(e.code) ? 'full' : ['EACCES', 'EPERM', 'EROFS'].includes(e.code) ? 'denied' : 'error'; if (bad !== this.s.bad) { this.s.bad = bad; this.log('sync: ' + bad); this.changed(); } }
    if (took) this.changed(); return took > 0;
  }

  write(k, store, all) {
    const to = path.join(this.folder, `${this.s.device}.${k}`); if (!all && this.s.wrote[k] === store.rev && fs.existsSync(to)) return;
    const data = {}, times = {}, old = this.now() - GONE; for (const [x, t] of Object.entries(store.times)) if (SHARED[k].test(x)) { if (Object.hasOwn(store.data, x)) { data[x] = store.data[x]; times[x] = t; } else if (t > old) times[x] = t; }
    for (const x of Object.keys(store.data)) if (SHARED[k].test(x) && !Object.hasOwn(times, x)) { data[x] = store.data[x]; times[x] = 1; }     // from before times were kept: any later change wins
    fs.writeFileSync(to + '.tmp', store.codec.encode(JSON.stringify({ v: 1, at: this.now(), data, times })), { mode: 0o600 }); fs.renameSync(to + '.tmp', to); this.s.wrote[k] = store.rev;
  }

  read(k, store) {
    let n = 0;
    for (const f of fs.readdirSync(this.folder)) {
      const [dev, part] = f.split('.'); if (!DEVICE.test(dev) || dev === this.s.device || part !== k || f.split('.').length !== 2) continue;
      const file = path.join(this.folder, f), s = fs.statSync(file), mark = `${s.size}-${Math.round(s.mtimeMs)}`; if (this.s.seen[f]?.mark === mark || s.size > 4e8) continue;
      // a file that is still being copied does not open; it is tried again when it has changed or at the next look
      let j; try { j = JSON.parse(store.codec.decode(fs.readFileSync(file))); } catch { this.log('sync: a file of another computer does not open yet'); continue; }
      if (j?.v !== 1 || !j.data || !j.times || typeof j.data !== 'object' || typeof j.times !== 'object') continue;
      const since = this.s.seen[f]?.at || 0; n += store.merge(j, { shared: SHARED[k], limit: this.now() + HOUR, since }); this.s.seen[f] = { mark, at: this.now() };
    }
    return n;
  }
}

module.exports = { Sync, SHARED };
