'use strict';
/* Who is using the program now, and what is open for them: nobody (the sign-in page), a guest who looks at samples and
   for whom nothing is saved, or an account whose items, vault and downloads are encrypted.
   Everything that must end when the program locks ends here. */
const fs = require('node:fs');
const path = require('node:path');
const { Accounts, newKeyFile, LIMITS } = require('./accounts');
const { Storage } = require('./storage');
const { Vault } = require('./vault');
const { score, make } = require('./strength');
const transfer = require('./transfer');
const backup = require('./backup');
const { Alerts } = require('./alerts');
const { Files } = require('./files');
const { Sync } = require('./sync');
const folder = require('./folder');
const C = require('./crypto');
const { FREE } = require('./policy');

// the news sites that the program itself offers; used where an administrator allows no others
let known = null; const KNOWN = (u) => (known ||= new Set([...fs.readFileSync(path.join(__dirname, '../web/js/topics.js'), 'utf8').matchAll(/'(https:\/\/[^'\s]+)'/g)].map((m) => m[1]))).has(u);
const fail = (code) => Object.assign(new Error(code), { code });
const MIN = 6e4;
const HOLD = 2 * MIN;
const has = (dir) => fs.existsSync(path.join(dir, 'ruznoma.json')) || fs.existsSync(path.join(dir, 'ruznoma.last.json'));

class Session {
  // outside: { clip: {read, write}, openFile(kind), saveFile(name, text), idle(), changed(why), notify(text), loader(dir, codec), alerts: what src/alerts.js needs }
  constructor(home, { now = Date.now, log = () => {}, keeper = null, outside, cost, rules = FREE }) {
    Object.assign(this, { home, now, log, out: outside, rules });
    this.accounts = new Accounts(path.join(home, 'accounts'), { now, log, keeper, rules, ...(cost ? { cost } : {}) });
    this.oldDir = path.join(home, 'data');        // plain files of versions that could be used without an account
    this.store = null; this.vault = null; this.web = null; this.mode = ''; this.state = 'new'; this.used = 0; this.plan = []; this.keyText = null; this.key = null; this.held = null; this.clipped = null;
    this.alerts = null; this.far = null;          // far: the alerts of a locked account that go on
  }

  /* ---------- opening and closing ---------- */
  guest() { if (this.mode) throw fail('open'); if (!this.rules.guest) throw fail('managed'); this.state = 'new'; this.mode = 'guest'; this.plan = []; this.web = this.out.loader(null, null); }
  // what the page may read and change; a guest has nothing of their own and can change nothing
  items() { return this.store ? this.store.all() : {}; }
  set(k, v) { return this.store ? this.store.set(k, v) : Promise.reject(fail('guest')); }
  forget() { return this.store ? this.store.forget() : Promise.reject(fail('guest')); }
  get(name, params, force) { if (name === 'rss' && !this.rules.ownFeeds && !KNOWN(params?.url)) return Promise.resolve({ ok: false, why: 'managed' }); return this.web ? this.web.get(name, params, force) : Promise.resolve({ ok: false, why: 'closed' }); }
  place(name) { return path.join(this.accounts.folder(this.accounts.open.id), name); }
  enter() {
    this.store = new Storage(this.place('data'), { now: this.now, log: this.log, codec: this.accounts.codec('data') }); this.state = this.store.load().state; this.mode = 'account'; this.plan = []; this.keyText = null;
    this.web = this.out.loader(this.place('web'), this.accounts.codec('data')); this.openVault(); this.beside();
  }
  // where backups go: a sealed file that the page cannot write
  beside() {
    const a = this.accounts, id = a.open.id, places = a.sealed('backup.bin'), codec = a.codec('data');
    this.keep = new backup.Keeper({ id, folder: a.folder(id), codec, load: places.load, save: places.save, now: this.now, log: this.log });
    const ch = a.sealed('channels.bin'); this.alerts = new Alerts({ ...this.out.alerts, rules: this.rules, load: ch.load, save: ch.save, now: this.now, log: this.log, notify: this.out.notify, changed: () => this.out.changed('alerts') });
    if (this.far?.id === id) for (const [k, t] of this.far.o.sent) this.alerts.sent.set(k, t);
    if (this.far?.id === id) this.alerts.queue = this.far.o.queue;
    this.quiet(); this.alerts.fresh = true; this.alerts.soon = () => this.out.soon?.();
    const o = a.open, fk = C.derive(o.data, 'files'); this.files = new Files(path.join(a.folder(id), 'files'), { key: fk, seal: (b) => C.seal(fk, b, `${id}/files`), unseal: (b) => C.unseal(fk, b, `${id}/files`) });
    const sy = a.sealed('sync.bin'); this.sync = new Sync({ id, load: sy.load, save: sy.save, files: path.join(a.folder(id), 'files'), parts: () => ({ data: this.store, vault: this.vault?.disk }), now: this.now, log: this.log, changed: () => this.out.changed('sync') });
    // a note that was changed on two computers: the text that gives way goes into the history of the note
    this.store.replaced = (k, old, _next, both) => { const m = /^lists\/notes\/([\w-]{1,64})$/.exec(k); if (!m || !old || !both) return; const h = 'lists/nhist/' + m[1], v = this.store.data[h]?.v; this.store.data[h] = { v: [...(Array.isArray(v) ? v : []), { at: this.now(), t: old.t, b: old.b, from: 1 }].slice(-300) }; this.store.times[h] = this.now(); };
    this.shut = () => { places.wipe(); codec.wipe(); ch.wipe(); sy.wipe(); C.wipe(fk); };
    for (const f of ['licence.bin', 'notice.bin']) fs.rmSync(path.join(a.folder(id), f), { force: true });   // left by the version that had licences
  }
  quiet() { this.far?.o.end(); this.far = null; }
  openVault() { this.vault = new Vault(this.place('vault'), this.accounts.need().vault, this.accounts.codec('vault'), { now: this.now, log: this.log }); this.vaultState = this.vault.load(); this.used = this.now(); }

  async create({ name, password, colour }) {
    if (this.mode === 'account') throw fail('open');
    const r = await this.accounts.create({ name, password, colour }); this.leaveGuest(); this.enter();
    if (has(this.oldDir)) await this.takeOld();
    this.held = { what: 'recovery', text: r.recovery, name: this.accounts.open.name };
    return { recovery: r.recovery };
  }
  leaveGuest() { if (this.mode === 'guest') { this.web?.close(); this.web = null; this.mode = ''; } }
  // items an older version left in plain files go into the open account; the plain files go only after the encrypted copy has been read back
  async takeOld() {
    if (this.mode !== 'account' || !has(this.oldDir)) return false;
    const old = new Storage(this.oldDir, { now: this.now, log: this.log }); if (old.load().state === 'lost') { this.log('the plain files could not be read and were kept'); return false; }
    const mine = this.store.all(), add = Object.fromEntries(Object.entries(old.all()).filter(([k]) => !Object.hasOwn(mine, k)));
    if (Object.keys(add).length) await this.store.fill(add);
    const check = new Storage(this.place('data'), { codec: this.accounts.codec('data') }), back = check.read(check.file);
    if (!back || Object.keys(add).some((k) => !Object.hasOwn(back, k))) { this.log('the plain files were kept: the encrypted copy could not be read back'); return false; }
    fs.rmSync(this.oldDir, { recursive: true, force: true }); return true;
  }
  async signIn(id, password) { if (this.mode === 'account') throw fail('open'); let r; try { r = await this.accounts.begin(id, password, this.keyText); } catch (e) { if (e.code === 'wrong' && this.far?.id === id) this.far.o.emit('wrong'); throw e; } if (!r.need) await this.come(); return r; }
  async code(c) { const r = this.accounts.finish(c); await this.come(); return r; }
  async recover(id, key, password) { const r = await this.accounts.recover(id, key, password); await this.come(); this.held = { what: 'recovery', text: r.recovery, name: this.accounts.open.name }; return r; }
  async come() { this.leaveGuest(); this.enter(); }

  // keys are wiped and the files closed; what is still to be written is written first
  async lock(why = 'you') {
    if (this.mode === 'account') this.accounts.event(why === 'you' ? 'out' : 'locked');
    const { store, vault, web, alerts } = this, id = this.accounts.open?.id; this.alerts = null; if (alerts) { if (alerts.away()) this.far = { id, o: alerts }; else alerts.end(); } this.store = null; this.vault = null; this.web = null; web?.close(); const was = this.mode; this.mode = '';
    await Promise.race([Promise.all([store?.flush(), vault?.close()]), new Promise((r) => { setTimeout(r, 5000).unref?.(); })]).catch((e) => this.log('closing: ' + e.message));
    store?.codec.wipe?.(); web?.codec.wipe?.(); this.shut?.(); this.shut = this.keep = this.files = this.sync = null; if (store) store.data = Object.create(null);
    this.accounts.close(); this.held = null; this.keyText = null; this.pendingFile = null; this.clearClip(); if (was === 'guest') this.plan = [];
    this.out.changed(why);
  }
  async lockVault() { const v = this.vault; this.vault = null; this.accounts.closeVault(); this.clearClip(); if (v) await v.close(); this.out.changed('vault'); }

  // every few seconds: time to lock, reminders while locked
  tick() {
    const t = this.now(); (this.alerts || this.far?.o)?.tick(); if (this.clipped && t >= this.clipped.until) this.clearClip();
    if (this.mode === 'account') {
      const o = this.accounts.options(), idle = this.out.idle();
      if (o.lock && idle >= o.lock * 60) { this.lock('idle'); return; }
      const bad = this.keep?.s.bad; this.keep?.tick(); if (this.keep?.s.bad && !bad) this.alerts?.emit('backup');
      this.sync?.tick();
      if (this.vault && (t - this.used >= o.vault * MIN)) this.lockVault().catch((e) => this.log(e.message));
    }
    if (!this.mode || this.away) { const due = this.plan.filter((x) => x.at <= t); this.plan = this.plan.filter((x) => x.at > t); for (const x of due) if (t - x.at < 5 * MIN) this.out.notify(this.mode ? x.full : x.text); }
  }
  // when tick() has something to do; locking and backups are looked at every half minute
  due() { let at = Math.min((this.alerts || this.far?.o)?.due() ?? Infinity, this.clipped?.until ?? Infinity); if (!this.mode || this.away) for (const x of this.plan) if (x.at < at) at = x.at; return at; }
  // the page is closed to save memory: this process gives its reminders now. What the page has given already is left out
  setAway(on) { this.away = on && this.mode === 'account'; if (on) { const t = this.now(); this.plan = this.plan.filter((x) => x.at > t); } }
  wake() { (this.alerts || this.far?.o)?.wake(); }
  asleep() { if (this.mode === 'account' && this.accounts.options().sleep) this.lock('sleep'); }
  // reminders for the time the program is locked; the page leaves private words out
  setPlan(l) { this.plan = (Array.isArray(l) ? l : []).filter((x) => x && Number.isFinite(x.at) && typeof x.text === 'string').slice(0, 200).map((x) => ({ at: x.at, text: x.text.replace(/[\u0000-\u001f]/g, ' ').slice(0, 200), full: String(x.full || x.text).replace(/[\u0000-\u001f]/g, ' ').slice(0, 300) })); this.out.soon?.(); }

  /* ---------- the clipboard: cleared after a while, only if it still holds our text ---------- */
  copySecret(text) { const s = this.mode === 'account' ? this.accounts.options().clip : 30; this.out.clip.write(text); this.clipped = { text, until: this.now() + s * 1000 }; this.out.soon?.(); return s; }
  clearClip() { const c = this.clipped; this.clipped = null; if (!c) return; try { if (this.out.clip.read() === c.text) this.out.clip.write(''); } catch (e) { this.log('clipboard: ' + e.message); } }

  /* ---------- actions of the sign-in page ---------- */
  gate() {
    const a = this.accounts;
    return {
      info: () => ({ accounts: a.list().map((x) => ({ ...x, wait: a.blockedFor(x.id) })), old: has(this.oldDir), guest: this.mode === 'guest', noGuest: !this.rules.guest }),
      create: (x) => this.create(x || {}), signIn: (id, pw) => this.signIn(String(id), String(pw ?? '')), code: (c) => this.code(String(c ?? '').slice(0, 40)), recover: (id, k, pw) => this.recover(String(id), String(k ?? '').slice(0, 100), String(pw ?? '')),
      score: (pw, name) => score(String(pw ?? ''), [String(name ?? '')]),
      // a backup from another computer becomes an account here; it still needs its password or its recovery key
      restore: async () => { const f = await this.out.openFile('backup'); if (!f) return null; const b = backup.unpack(f.text); backup.place(a.dir, b, f.dir); return { id: b.id, made: b.made }; },
      keyFile: async () => { const f = await this.out.openFile('key'); if (!f) return null; this.keyText = f.text.slice(0, 200); return { name: f.name }; },
      saveHeld: () => this.saveHeld(), copyHeld: () => { if (!this.held) throw fail('again'); return this.copySecret(this.held.text); },
    };
  }
  async saveHeld() {
    const h = this.held; if (!h) throw fail('again');
    const day = new Date(this.now()).toISOString().slice(0, 10);
    const text = h.what === 'recovery' ? `Ruznoma recovery key\r\n\r\nAccount: ${h.name}\r\nMade on: ${day}\r\n\r\n${h.text}\r\n\r\nKeep this on paper or on a drive that is not in this computer.\r\nWith it anyone can set a new password for the account. Without it a forgotten password cannot be recovered.\r\n` : `Ruznoma spare codes\r\n\r\nAccount: ${h.name}\r\nMade on: ${day}\r\nEach code works once, in place of a code from the app.\r\n\r\n${h.text}\r\n`;
    return this.out.saveFile(h.what === 'recovery' ? 'ruznoma-recovery-key.txt' : 'ruznoma-spare-codes.txt', text);
  }

  /* ---------- the account, for its own page ---------- */
  account() {
    const a = this.accounts, own = (f) => (...x) => { a.need(); return f(...x); };
    return Object.fromEntries(Object.entries({
      about: () => ({ ...a.about(), limits: a.limits(), old: has(this.oldDir) }), takeOld: () => this.takeOld(), dropOld: () => { fs.rmSync(this.oldDir, { recursive: true, force: true }); }, rename: (n, c) => a.rename(n, c), options: (x) => a.setOptions(x), events: () => a.events().slice(-100).reverse(),
      password: (old, next) => a.changePassword(String(old), String(next)),
      codesStart: () => a.startCodes(), codesOn: async (pw, c) => { const l = await a.setCodes(String(pw), String(c)); this.held = { what: 'codes', text: l.join('\r\n'), name: a.open.name }; return l; }, codesOff: (pw) => a.dropCodes(String(pw)),
      spare: async (pw) => { const l = await a.newSpare(String(pw)); this.held = { what: 'codes', text: l.join('\r\n'), name: a.open.name }; return l; },
      recovery: async (pw) => { const r = await a.newRecovery(String(pw)); this.held = { what: 'recovery', text: r, name: a.open.name }; return r; },
      saveHeld: () => this.saveHeld(), forgetHeld: () => { this.held = null; },
      // the new file is saved first; the lock changes only when it is on the disk
      keyFileOn: async (pw) => { const { pw: k } = await a.again(String(pw)); k.fill(0); const text = newKeyFile(); if (!(await this.out.saveFile('ruznoma.key', text))) return false; await a.setKeyFile(String(pw), text); return true; }, keyFileOff: (pw) => a.setKeyFile(String(pw), null),
      backup: () => this.keep.about(),
      backupTo: async () => { const d = await this.out.openFolder(); if (!d) return null; const r = path.relative(path.resolve(this.home), path.resolve(d)); if (!r || (!r.startsWith('..') && !path.isAbsolute(r))) throw fail('inside'); this.keep.put({ dir: d, last: 0, looked: 0, bad: '', since: 0 }); await this.flush(); this.keep.make(); return this.keep.about(); },
      backupNow: async () => { await this.flush(); this.keep.make(); return this.keep.about(); }, backupOff: () => { this.keep.put({ dir: '', bad: '', since: 0 }); return this.keep.about(); },
      backupSave: async () => { await this.flush(); const t = this.now(), id = a.need().id; return this.out.saveFile(backup.nameOf(id, t), backup.pack(a.folder(id), t, true)); },
      backupOpen: () => this.openBackup(),
      device: (pw, on) => a.setDevice(String(pw), on === true),
      remove: async (pw) => { const v = this.vault, s = this.store, w = this.web; await a.remove(String(pw)); this.vault = null; this.store = null; this.web = null; this.shut?.(); this.shut = this.keep = this.files = this.sync = null; w?.close(); this.alerts?.end(); this.alerts = null; this.quiet(); this.mode = ''; if (v) v.closed = true; if (s) s.data = Object.create(null); this.plan = []; this.out.changed('removed'); },
    }).map(([k, f]) => [k, own(f)]));
  }

  flush() { return Promise.all([this.store?.flush(), this.vault?.disk.flush()]); }
  // items of an own backup, for the page to put back; passwords that are missing here come back at once
  async openBackup() {
    const f = await this.out.openFile('backup'); if (!f) return null;
    if (!f.text.startsWith(backup.HEAD)) return { plain: f.text };
    const o = this.accounts.need(), b = backup.unpack(f.text); if (b.id !== o.id) throw fail('otherAccount');
    const read = (codec, part) => { try { return JSON.parse(codec.decode(part)).data; } catch { throw fail('badBackup'); } finally { codec.wipe(); } };
    const items = read(this.accounts.codec('data'), b.parts.data), lists = {}; for (const k of Object.keys(items)) { const m = /^lists\/(\w+)\/([\w-]{1,64})$/.exec(k); if (m) (lists[m[1]] ||= []).push({ ...items[k], id: m[2] }); }
    let passwords = 0; const sealed = !!b.parts.vault && !this.vault;
    if (b.parts.vault && this.vault) { const old = read(this.accounts.codec('vault'), b.parts.vault); for (const k of Object.keys(old)) if (!Object.hasOwn(this.vault.disk.data, k)) { await this.vault.disk.set(k, old[k]); passwords++; } }
    return { lists, made: b.made, passwords, sealed };
  }

  /* ---------- alerts, for the page ---------- */
  alertActions() {
    const n = () => { if (this.mode !== 'account' || !this.alerts) throw fail('noAccount'); return this.alerts; };
    return {
      about: () => n().about(), fields: () => n().fields(), save: async (x) => { const id = await n().put(x || {}); return { id, ...n().about() }; }, remove: (id) => n().remove(String(id)), test: (id, t) => n().test(String(id), t),
      tgStart: (t) => n().tgStart(t), tgFind: (name) => n().tgFind(name), tgChat: (c, name) => n().tgChat(c, name), tgSetup: (o) => n().tgSetup(o || {}), locked: (on) => n().setLocked(on), plan: (l, w) => n().setPlan(l, w), send: (x) => n().send(x),
    };
  }

  /* ---------- files of notes, whole folders, several computers ---------- */
  noteActions() {
    const f = () => { if (this.mode !== 'account' || !this.files) throw fail('noAccount'); return this.files; }, own = (d) => { const r = path.relative(path.resolve(this.home), path.resolve(d)); if (!r || (!r.startsWith('..') && !path.isAbsolute(r))) throw fail('inside'); return d; };
    return {
      filePut: (bytes) => { if (!(bytes instanceof Uint8Array)) throw fail('badFile'); return f().put(bytes); }, fileGet: async (id) => new Uint8Array(await f().get(String(id))),
      fileAdd: async () => { const x = f(), r = await this.out.openFile('any'); return r ? { ...(await x.put(r.bytes)), name: r.name } : null; }, fileSave: async (id, name) => this.out.saveFile(String(name).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120) || 'file', await f().get(String(id))),
      clean: (used) => (Array.isArray(used) && used.length < 1e5 ? f().clean(used.map(String), this.now()) : 0),
      import: async () => { const x = f(), d = await this.out.openFolder(); return d ? folder.read(own(d), (b) => x.put(b)) : null; },
      export: async (l, name) => { const x = f(), files = folder.check(l), d = await this.out.openFolder(); if (!d) return null; return folder.write(own(d), String(name), files, (id) => x.get(id)); },
      sync: () => { f(); return this.sync.about(); }, syncNow: async () => { f(); await this.flush(); this.sync.run(true); return this.sync.about(); }, syncOff: () => { f(); return this.sync.stop(); },
      syncOn: async () => { f(); const d = await this.out.openFolder(); if (!d) return null; await this.flush(); return this.sync.start(own(d)); },
    };
  }

  /* ---------- the vault, for the page ---------- */
  passwords() {
    const a = this.accounts, v = () => { if (this.mode !== 'account') throw fail('noAccount'); if (!this.vault) throw fail('locked'); this.used = this.now(); return this.vault; }, id = (x) => String(x);
    return {
      state: () => ({ account: this.mode === 'account', open: !!this.vault, lost: this.vaultState === 'lost', leaves: this.vault ? Math.max(0, a.options().vault * MIN - (this.now() - this.used)) : 0 }),
      unlock: async (pw) => { if (this.mode !== 'account') throw fail('noAccount'); if (!this.vault) { await a.reopenVault(String(pw)); this.openVault(); } },
      lock: () => this.lockVault(),
      list: () => v().list(), get: (x) => v().get(id(x)), reveal: (x, f) => v().reveal(id(x), String(f)), copy: (x, f) => { const t = f === 'code' ? v().code(id(x))?.code : v().reveal(id(x), String(f)); if (!t) throw fail('empty'); return this.copySecret(t); },
      // asked every second while a code is on screen, so it does not count as use
      code: (x) => { if (!this.vault) throw fail('locked'); return this.vault.code(id(x)); },
      save: (x) => v().save(x), star: (x, on) => v().star(id(x), on), bin: (x) => v().bin(id(x)), back: (x) => v().back(id(x)), purge: (x) => v().purge(id(x)), emptyBin: () => v().emptyBin(),
      make: (o) => make(o || {}), score: (pw, l) => score(String(pw ?? ''), Array.isArray(l) ? l.map(String).slice(0, 5) : []), copyText: (t) => this.copySecret(String(t).slice(0, 1000)),
      health: () => v().health(),
      leaks: () => v().leaks(async (head) => { this.used = this.now(); const r = await this.get('leaks', { head }); if (!r.ok) throw fail('offline'); return r.text; }),
      import: async (pw) => {
        v(); if (!pw) { const f = await this.out.openFile('import'); if (!f) return null; this.pendingFile = { text: f.text, at: this.now() }; } const p = this.pendingFile; if (!p || this.now() - p.at > HOLD * 2) { this.pendingFile = null; throw fail('again'); }
        let items; try { items = await transfer.read(p.text, pw && String(pw)); } catch (e) { if (!['needPassword', 'wrong'].includes(e.code)) this.pendingFile = null; throw e; } this.pendingFile = null; const r = await v().take(items); a.event('import'); return r;
      },
      export: async (pw, kind, filePw) => { v(); if (!this.rules.passwordExport || (kind === 'csv' && !this.rules.plainExport)) throw fail('managed'); const { pw: k } = await a.again(String(pw)); k.fill(0); if (kind !== 'csv') a.checkPassword(String(filePw)); const l = v().dump(), text = kind === 'csv' ? transfer.toCsv(l) : await transfer.pack(l, String(filePw)); const ok = await this.out.saveFile(kind === 'csv' ? 'passwords-NOT-encrypted.csv' : 'ruznoma-passwords.json', text); if (ok) a.event(kind === 'csv' ? 'export-plain' : 'export'); return ok; },
    };
  }

  async end() { this.alerts?.save(); this.quiet(); if (this.mode) { const { store, vault } = this; await Promise.all([store?.flush(), vault?.disk.flush()]); } this.clearClip(); this.accounts.close(); }
}

module.exports = { Session };
