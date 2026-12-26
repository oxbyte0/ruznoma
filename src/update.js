'use strict';
/* Updates by itself, from the releases of the project on GitHub.

   A release holds update.json: a list of the files with their sizes and SHA-512 sums, signed with the project's key (Ed25519).
   The key that checks it is packed into the program. So a file that was swapped on the way, on the site, or in a stolen GitHub
   account without the key is refused. Only a version newer than this one counts, so nobody can push an old, weak version back.

   The program looks a short time after the start and then every few hours, downloads in the background, and goes on where a cut
   download stopped. The new version is put in place when the person clicks "Update", or at the next start. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const HOUR = 36e5;
const EVERY = 4 * HOUR;
const FIRST = 20000;
const WAVE = 48 * HOUR;                            // a release reaches the copies one after another in this time; a bad one can be taken back before all have it
const MAX_LIST = 200000;
const MAX_FILE = 600e6;
const HEAD = 'ruznoma-update-1\n';                 // signed together with the list, so the signature fits nothing else
const REPO = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})\/[\w.-]{1,100}$/;
const VERSION = /^(\d{1,5})\.(\d{1,5})\.(\d{1,5})$/;
// the names of the files in a release; a list can only choose among them
const FILES = { appimage: 'Ruznoma-linux.AppImage', deb: 'Ruznoma-linux.deb', win: 'Ruznoma-windows-10-11.exe', macArm: 'Ruznoma-mac-apple.zip', macIntel: 'Ruznoma-mac-intel.zip' };
const HOSTS = /^(github\.com|[a-z0-9-]+\.githubusercontent\.com)$/;
const fail = (code) => Object.assign(new Error(code), { code });

const newer = (a, b) => { const x = VERSION.exec(a), y = VERSION.exec(b); if (!x || !y) return false; for (let i = 1; i < 4; i++) if (+x[i] !== +y[i]) return +x[i] > +y[i]; return false; };

// the list from the text of update.json, or an error; nothing in it is looked at before the signature is right
const open = (text, key) => {
  let j; try { j = JSON.parse(text); } catch { throw fail('badList'); }
  if (typeof j?.list !== 'string' || typeof j.sig !== 'string' || j.list.length > MAX_LIST) throw fail('badList');
  const body = Buffer.from(j.list, 'base64');
  let ok = false;
  try { ok = crypto.verify(null, Buffer.concat([Buffer.from(HEAD), body]), { key: Buffer.from(key, 'base64'), format: 'der', type: 'spki' }, Buffer.from(j.sig, 'base64')); } catch { ok = false; }
  if (!ok) throw fail('badSign');
  let m; try { m = JSON.parse(body.toString('utf8')); } catch { throw fail('badList'); }
  if (m?.v !== 1 || !VERSION.test(m.version) || !m.files || typeof m.files !== 'object') throw fail('badList');
  const files = {};
  for (const k of Object.keys(FILES)) { const f = m.files[k]; if (f && Number.isInteger(f.size) && f.size > 0 && f.size <= MAX_FILE && /^[a-f0-9]{128}$/.test(f.sha512)) files[k] = { size: f.size, sha512: f.sha512 }; }
  return { version: m.version, files, notes: typeof m.notes === 'string' ? m.notes.slice(0, 4000) : '', made: Date.parse(m.made) || 0, urgent: m.urgent === true };
};
// made in the release job; src/update.js holds both sides, so they cannot drift apart
const seal = (m, privateKey) => { const body = Buffer.from(JSON.stringify(m)); return JSON.stringify({ list: body.toString('base64'), sig: crypto.sign(null, Buffer.concat([Buffer.from(HEAD), body]), privateKey).toString('base64') }); };

const sumOf = (file) => new Promise((resolve, reject) => { const h = crypto.createHash('sha512'); fs.createReadStream(file).on('data', (c) => h.update(c)).on('end', () => resolve(h.digest('hex'))).on('error', reject); });

class Updater {
  // from: { repo, key }; kind: which file this copy was installed from ('' when it cannot update itself)
  // request(url, headers, options); install(kind, file, sha512, version): puts the file in place, may end the program
  constructor(dir, { version, from, kind, request, install = async () => {}, now = Date.now, random = Math.random, log = () => {}, changed = () => {} }) {
    Object.assign(this, { dir, version, kind, request, install, now, random, log, changed });
    this.from = from && REPO.test(from.repo) && typeof from.key === 'string' && from.key.length > 40 ? from : null;
    this.stateFile = path.join(dir, 'state.json');
    this.state = this.read();
    this.busy = null; this.part = 0; this.said = '';
    if (this.state.ready && !newer(this.state.ready.version, version)) this.clean();     // it is installed now
  }

  read() {
    let j = null; try { j = JSON.parse(fs.readFileSync(this.stateFile, 'utf8')); } catch { j = null; }
    const r = j?.ready;
    return { auto: j?.auto !== false, last: Number.isFinite(j?.last) ? j.last : 0, seen: VERSION.test(j?.seen) ? j.seen : '', tried: VERSION.test(j?.tried) ? j.tried : '', hidden: j?.hidden === true, turn: j?.turn >= 0 && j?.turn < 1 ? j.turn : this.random(),
      ready: this.trust(j?.list) };
  }
  // The state file can be changed by any program of this user, so it holds the signed list itself and the signature is checked
  // each time it is read. Otherwise such a program could name its own file and have it installed, on Linux even as administrator.
  trust(text) {
    if (!this.can || typeof text !== 'string') return null;
    try { const m = open(text, this.from.key), f = m.files[this.kind]; return f ? { version: m.version, ...f, notes: m.notes, text } : null; } catch { return null; }
  }
  save(x) {
    Object.assign(this.state, x);
    try { fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 }); const tmp = this.stateFile + '.tmp'; const { ready, ...s } = this.state; fs.writeFileSync(tmp, JSON.stringify({ ...s, list: ready?.text || '' }), { mode: 0o600 }); fs.renameSync(tmp, this.stateFile); } catch (e) { this.log('update state: ' + e.code); }
  }
  get can() { return !!(this.from && this.kind); }
  file(v) { return path.join(this.dir, `${v}-${FILES[this.kind]}`); }
  // removes everything that was downloaded, or everything but one file
  clean(keep = '') {
    let l = []; try { l = fs.readdirSync(this.dir); } catch { return; }
    for (const f of l) if (/^\d+\.\d+\.\d+-Ruznoma-/.test(f) && !(keep && f.startsWith(keep + '-'))) fs.rmSync(path.join(this.dir, f), { force: true });
    if (!keep) this.save({ ready: null, tried: '' });
  }

  about() {
    const s = this.state;
    return { can: this.can, repo: this.from?.repo || '', version: this.version, auto: s.auto, last: s.last, ready: s.ready?.version || '', notes: s.ready?.notes || '', busy: !!this.busy, part: this.part, said: this.said, failed: !!(s.ready && s.tried === s.ready.version), asks: this.kind === 'deb' };
  }
  setAuto(on) { this.save({ auto: on === true }); return this.about(); }

  start() {
    if (!this.can) return;
    const again = (ms) => { this.timer = setTimeout(async () => { if (this.state.auto) await this.check(true).catch(() => {}); again(EVERY * (0.9 + this.random() * 0.2)); }, ms); this.timer.unref?.(); };
    again(FIRST);
  }
  stop() { clearTimeout(this.timer); }

  // looks for a newer version and downloads it; one at a time. By itself (alone) a copy waits for its turn, a click does not
  check(alone = false) {
    if (!this.can) return Promise.resolve(this.about());
    this.busy ||= this.look(alone === true).then((x) => { this.said = x; }, (e) => { this.said = e.code || 'offline'; this.log('update: ' + (e.code || e.message)); }).finally(() => { this.busy = null; this.part = 0; this.changed(); });
    return this.busy.then(() => this.about());
  }

  async follow(url, headers, o) {
    for (let n = 0; n < 5; n++) {
      const u = new URL(url);
      if (u.protocol !== 'https:' || u.port || u.username || !HOSTS.test(u.hostname)) throw fail('address');
      const r = await this.request(u.href, headers, o);
      if (![301, 302, 303, 307, 308].includes(r.status)) return r;
      url = new URL(r.headers.location || '', u).href;
    }
    throw fail('address');
  }

  async look(alone) {
    const agent = { 'User-Agent': `Ruznoma/${this.version}` };
    const r = await this.follow(`https://github.com/${this.from.repo}/releases/latest/download/update.json`, { ...agent, Accept: 'application/json' }, { timeout: 30000, maxBytes: MAX_LIST * 2 });
    this.save({ last: this.now() });
    if (r.status === 404) return 'none';                       // nothing has been published yet
    if (r.status !== 200) throw fail('offline');
    const text = r.body.toString('utf8'), m = open(text, this.from.key), f = m.files[this.kind];
    if (newer(m.version, this.state.seen || '0.0.0')) this.save({ seen: m.version });
    if (!newer(m.version, this.version)) return 'newest';
    if (this.state.seen && newer(this.state.seen, m.version)) throw fail('older');      // a newer one was already offered: someone may be holding it back
    if (!f) return 'noFile';
    if (alone && !m.urgent && this.now() < m.made + this.state.turn * WAVE) return 'soon';
    if (this.state.ready?.version === m.version && fs.existsSync(this.file(m.version))) return 'ready';
    await this.fetch(m, f, agent, text);
    return 'ready';
  }

  async fetch(m, f, agent, text) {
    fs.mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    this.clean(m.version);
    const to = this.file(m.version), part = to + '.part';
    let have = fs.statSync(part, { throwIfNoEntry: false })?.size || 0;
    if (have > f.size) { fs.rmSync(part); have = 0; }
    try { const d = fs.statfsSync(this.dir); if (d.bavail * d.bsize < (f.size - have) * 1.1) throw fail('noRoomDisk'); } catch (e) { if (e.code === 'noRoomDisk') throw e; }
    if (have < f.size) {
      let base = have, last = 0;
      const r = await this.follow(`https://github.com/${this.from.repo}/releases/download/v${m.version}/${FILES[this.kind]}`, { ...agent, ...(have ? { Range: `bytes=${have}-` } : {}) }, {
        timeout: 60000, maxBytes: f.size,
        into: (status) => { if (status !== 206) base = 0; return fs.createWriteStream(part, { flags: status === 206 ? 'a' : 'w', mode: 0o600 }); },
        onPiece: (n) => { this.part = Math.min(1, (base + n) / f.size); const t = this.now(); if (t - last > 500) { last = t; this.changed(); } },
      });
      if (r.status !== 200 && r.status !== 206) { if (r.status === 416) fs.rmSync(part, { force: true }); throw fail('offline'); }
    }
    if (fs.statSync(part).size !== f.size || (await sumOf(part)) !== f.sha512) { fs.rmSync(part, { force: true }); throw fail('badLoad'); }
    fs.renameSync(part, to);
    this.save({ ready: { version: m.version, ...f, notes: m.notes, text }, tried: '' });
    this.log('update ready: ' + m.version);
  }

  // at the start of the program: a waiting version goes in first. One try by itself; if that did not help, the person is told.
  get waiting() { const s = this.state, r = s.ready; return !!(this.can && s.auto && r && this.kind !== 'deb' && newer(r.version, this.version) && s.tried !== r.version && fs.existsSync(this.file(r.version))); }
  async apply({ hidden = false } = {}) {
    const r = this.trust(this.state.ready?.text); if (!this.can || !r || !newer(r.version, this.version)) throw fail('nothing');
    const f = this.file(r.version);
    if (!fs.existsSync(f) || (await sumOf(f)) !== r.sha512) { this.clean(); this.changed(); throw fail('badLoad'); }      // checked again right before it is used
    this.save({ tried: r.version, hidden });
    this.log('update: installing ' + r.version);
    await this.install(this.kind, f, r.sha512, r.version);
  }
  // whether the program was in the tray before the update; read once
  wasHidden() { const h = this.state.hidden; if (h) this.save({ hidden: false }); return h; }
}

module.exports = { Updater, open, seal, newer, FILES, HEAD, REPO, VERSION, sumOf };
