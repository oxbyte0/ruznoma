'use strict';
/* The saved items, one JSON file on the person's disk.
   A write goes to a temporary file, is flushed to the disk and then renamed over the old file, so a power cut
   leaves either the old file or the new one. The last good file and one copy a day for two weeks are kept. */
const fs = require('node:fs');
const path = require('node:path');

const LISTS = 'tasks|people|days|habits|money|shops|decks|cards|hifz|alerts|notes|nhist|settings';
const PATHS = new RegExp(`^(lists/(${LISTS})/[\\w-]{1,64}|prayer/\\d{4}-\\d\\d|rates/latest|feeds/(news|jobs|coins|posts)|prefs/main)$`);
// names used by older versions
const renamed = (k) => k.replace(/^data\/users\/local\/lists\//, 'lists/');
// the codec encrypts for an account; without one the file is plain text, which only the files of older versions are
const PLAIN = { encode: (s) => s, decode: (b) => b.toString('utf8') };
const MAX_ITEM = 2e6;
const KEEP_DAYS = 14;
const KEEP_DAMAGED = 3;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

class Storage {
  constructor(dir, { now = Date.now, log = () => {}, codec = PLAIN, paths = PATHS } = {}) {
    this.codec = codec;
    this.paths = paths;
    this.dir = dir;
    this.file = path.join(dir, 'ruznoma.json');
    this.last = path.join(dir, 'ruznoma.last.json');
    this.days = path.join(dir, 'backups');
    this.now = now;
    this.log = log;
    this.data = Object.create(null);
    this.times = Object.create(null);     // when each item was changed last, also of deleted ones; for several computers
    this.rev = 0;
    this.waiting = [];
    this.busy = null;
  }

  // state: 'new', 'good', 'restored' from a copy, or 'lost' when files were there and none could be read
  load() {
    fs.mkdirSync(this.days, { recursive: true, mode: 0o700 });
    const daily = this.dailyFiles().reverse();
    const some = [this.file, this.last, ...daily].some((f) => fs.existsSync(f));
    const found = [this.file, this.last, ...daily].find((f) => {
      const d = this.read(f);
      if (d) { this.data = d; this.times = this.read_; }
      return d;
    });
    if (found && found !== this.file) this.log('restored from ' + path.basename(found));
    if (found) this.keepCopy();
    return { state: found === this.file ? 'good' : found ? 'restored' : some ? 'lost' : 'new' };
  }

  read(file) {
    let bytes;
    try { bytes = fs.readFileSync(file); } catch (e) { if (e.code !== 'ENOENT') this.log('cannot read ' + file + ': ' + e.message); return null; }
    try {
      const j = JSON.parse(this.codec.decode(bytes));
      if (!j || j.v !== 1 || typeof j.data !== 'object' || !j.data) throw new Error('not a Ruznoma file');
      const out = Object.create(null), times = Object.create(null);
      for (const k of Object.keys(j.times || {})) if (this.paths.test(k) && Number.isFinite(j.times[k])) times[k] = j.times[k];
      this.read_ = times;
      for (const old of Object.keys(j.data)) { const k = renamed(old); if (this.paths.test(k) && j.data[old] && typeof j.data[old] === 'object') out[k] = j.data[old]; }
      return out;
    } catch (e) {
      this.log('damaged ' + path.basename(file) + ': ' + e.message);
      if (file === this.file) this.setAside(file);
      return null;
    }
  }

  // a damaged file is kept beside the good one, so nothing is thrown away without the person knowing
  setAside(file) {
    try {
      fs.renameSync(file, path.join(this.dir, `damaged-${this.now()}.json`));
      const old = fs.readdirSync(this.dir).filter((f) => /^damaged-\d+\.json$/.test(f)).sort();
      for (const f of old.slice(0, -KEEP_DAMAGED)) fs.unlinkSync(path.join(this.dir, f));
    } catch (e) { this.log('cannot set aside: ' + e.message); }
  }

  dailyFiles() {
    try { return fs.readdirSync(this.days).filter((f) => /^\d{4}-\d\d-\d\d\.json$/.test(f)).sort().map((f) => path.join(this.days, f)); } catch { return []; }
  }

  keepCopy() {
    const day = new Date(this.now()).toISOString().slice(0, 10);
    const today = path.join(this.days, day + '.json');
    try {
      if (!fs.existsSync(this.file)) return;
      fs.copyFileSync(this.file, this.last);
      if (this.copied !== day && !fs.existsSync(today)) fs.copyFileSync(this.file, today);
      this.copied = day;
      for (const f of this.dailyFiles().slice(0, -KEEP_DAYS)) fs.unlinkSync(f);
    } catch (e) { this.log('no backup today: ' + e.message); }
  }

  // after "delete all my data": the copies go too
  async forget() {
    await this.flush();
    const old = fs.readdirSync(this.dir).filter((f) => /^damaged-\d+\.json$/.test(f)).map((f) => path.join(this.dir, f));
    for (const f of [this.last, this.file + '.tmp', ...old, ...this.dailyFiles()]) await fs.promises.rm(f, { force: true });
    await this.write();
  }

  all() { return { ...this.data }; }

  // takes over everything from another place in one write
  fill(data) { for (const k of Object.keys(data)) if (this.paths.test(k)) { this.data[k] = data[k]; this.times[k] = this.now(); this.rev++; } return new Promise((resolve, reject) => { this.waiting.push({ resolve, reject }); this.flush(); }); }

  // items of another computer: the newer one of each pair stays. A time in the future cannot win for good
  merge(other, { shared, limit = Infinity, since = 0 }) {
    let n = 0;
    for (const k of Object.keys(other.times)) {
      const t = Math.min(Number(other.times[k]), limit), mine = this.times[k] || 0; if (!Number.isFinite(t) || !this.paths.test(k) || !shared.test(k) || t <= mine) continue;
      const x = Object.hasOwn(other.data, k) ? other.data[k] : null; if (x !== null && (typeof x !== 'object' || Array.isArray(x) || JSON.stringify(x).length > MAX_ITEM)) continue;
      if (JSON.stringify(x) !== JSON.stringify(this.data[k] ?? null)) { this.replaced?.(k, this.data[k], x, mine > since); if (x === null) delete this.data[k]; else this.data[k] = x; n++; }
      this.times[k] = t; this.rev++;
    }
    if (n) { this.waiting.push({ resolve() {}, reject() {} }); this.flush(); } return n;
  }

  // resolves when the change is on the disk, rejects when it is not
  set(key, value) {
    if (typeof key !== 'string' || !this.paths.test(key)) return Promise.reject(new Error('unknown item'));
    if (value !== null) {
      if (typeof value !== 'object' || Array.isArray(value)) return Promise.reject(new Error('not an item'));
      const text = JSON.stringify(value);
      if (text.length > MAX_ITEM) return Promise.reject(new Error('item too large'));
      this.data[key] = JSON.parse(text);
    } else delete this.data[key];
    this.times[key] = Math.max(this.now(), (this.times[key] || 0) + 1); this.rev++;
    return new Promise((resolve, reject) => {
      this.waiting.push({ resolve, reject });
      this.flush();
    });
  }

  // one writer at a time; changes that arrive meanwhile share the next write
  flush() {
    if (this.busy) return this.busy;
    // with nothing to write the loop below would end before "busy" is set, and "busy" would then stay set for good
    if (!this.waiting.length) return Promise.resolve();
    this.busy = (async () => {
      while (this.waiting.length) {
        const group = this.waiting.splice(0);
        try {
          await this.write();
          group.forEach((w) => w.resolve(true));
        } catch (e) {
          this.log('not saved: ' + e.message);
          group.forEach((w) => w.reject(e));
        }
      }
      this.busy = null;   // in the same step as the last check of the list, so no change can fall between
    })();
    return this.busy;
  }

  async write() {
    if (this.copied && this.copied !== new Date(this.now()).toISOString().slice(0, 10)) this.keepCopy();
    const tmp = this.file + '.tmp';
    const h = await fs.promises.open(tmp, 'w', 0o600);
    try {
      await h.writeFile(this.codec.encode(JSON.stringify({ v: 1, data: this.data, times: this.times })));
      await h.sync();
    } catch (e) { await h.truncate?.(0).catch(() => {}); throw e; } finally { await h.close(); }        // half a file must not take the last free space
    // an antivirus program can hold the file for a moment on Windows
    for (let n = 0; ; n++) {
      try { await fs.promises.rename(tmp, this.file); break; } catch (e) {
        if (n >= 6 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e;
        await wait(50 * 2 ** n);
      }
    }
    this.copied ??= new Date(this.now()).toISOString().slice(0, 10);
  }
}

module.exports = { Storage, PATHS };
