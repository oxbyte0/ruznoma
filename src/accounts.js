'use strict';
/* Accounts on this computer. There is no server: an account is a folder with encrypted files.

   Two random 256-bit keys belong to an account: `data` for everyday items and `vault` for passwords. They are stored
   only wrapped. The wrapping key is made from the password (scrypt), the key file when one is used, and a secret held by
   the operating system when the account is tied to this computer. A recovery key, shown once, wraps the same two keys.

   A code from an authenticator app is checked by the program after the password. It stops a person at the keyboard who
   knows the password. It cannot stop someone who copied the files and knows the password, because the secret for checking
   codes has to be in those files; the key file and the tie to this computer do stop that person. */
const fs = require('node:fs');
const path = require('node:path');
const C = require('./crypto');

const ID = /^[a-f0-9]{16}$/;
const COLOURS = 6;
const FREE_TRIES = 5;
const LONGEST_WAIT = 15 * 6e4;
const LOG_LINES = 300;
const PENDING_FOR = 5 * 6e4;                       // time to type the code after the password
const DEF = { lock: 15, vault: 5, clip: 30, sleep: true };
const LIMITS = { lock: [0, 1, 5, 15, 30, 60, 240], vault: [1, 2, 5, 10, 15, 30], clip: [10, 20, 30, 60, 90] };
const fail = (code, more) => Object.assign(new Error(code), { code, ...more });
const cleanName = (x) => String(x ?? '').replace(/[\p{C}\u2800]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 40);
const sameCode = (s) => String(s ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

const writeSafe = (file, text) => {
  const tmp = file + '.tmp', h = fs.openSync(tmp, 'w', 0o600);
  try { fs.writeSync(h, text); fs.fsyncSync(h); } finally { fs.closeSync(h); }
  for (let n = 0; ; n++) try { fs.renameSync(tmp, file); break; } catch (e) { if (n >= 5 || !['EPERM', 'EACCES', 'EBUSY'].includes(e.code)) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40 * 2 ** n); }
};
const text = (x) => typeof x === 'string', part = (x) => !!x && typeof x === 'object';
const whole = (m) => part(m) && m.v === 1 && text(m.name) && part(m.factors) && part(m.kdf) && text(m.kdf.salt) && [m.kdf.N, m.kdf.r, m.kdf.p].every(Number.isInteger) && text(m.secret) && text(m.keys) && part(m.recovery) && text(m.recovery.salt) && text(m.recovery.keys);
const readJson = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; } };

const KEYFILE = 'ruznoma-key-1\n';
const newKeyFile = () => KEYFILE + C.random(32).toString('base64') + '\n';
const readKeyFile = (text) => { const m = /^ruznoma-key-1\r?\n([A-Za-z0-9+/]{43}=)\s*$/.exec(String(text)); return m ? C.derive(Buffer.from(m[1], 'base64'), 'key-file') : null; };
// 32 letters and digits, 160 bits, in groups of four; no letters that look like digits
const ALPHA = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const grouped = (n) => Array.from({ length: n }, () => ALPHA[C.below(32)]).join('').replace(/(.{4})(?=.)/g, '$1-');
const canon = (s) => sameCode(s).replace(/O/g, '0').replace(/[IL]/g, '1');

class Accounts {
  // keeper: the operating system's own secret store, { available, protect(buf) -> buf, reveal(buf) -> buf }
  constructor(dir, { now = Date.now, log = () => {}, keeper = null, cost = C.COST, rules = null } = {}) {
    Object.assign(this, { rules, dir, now, log, keeper, cost, open: null, pending: null });
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  }

  folder(id) { if (!ID.test(id)) throw fail('unknown'); return path.join(this.dir, id); }
  file(id, name) { return path.join(this.folder(id), name); }
  // a file that is there but not whole counts as damaged, and the copy before it is used
  meta(id) { const m = ['account.json', 'account.last.json'].map((f) => readJson(this.file(id, f))).find(whole); if (!m) throw fail('unknown'); return m; }
  saveMeta(id, m) { const f = this.file(id, 'account.json'); if (fs.existsSync(f)) fs.copyFileSync(f, this.file(id, 'account.last.json')); writeSafe(f, JSON.stringify(m)); }

  // what the sign-in screen may show before a password: names, nothing else
  list() {
    let ids; try { ids = fs.readdirSync(this.dir).filter((f) => ID.test(f)); } catch { return []; }
    return ids.map((id) => { try { const m = this.meta(id); return { id, name: m.name, colour: m.colour, last: m.last || 0, keyFile: m.factors.keyFile }; } catch { return null; } }).filter(Boolean).sort((a, b) => b.last - a.last);
  }

  /* ---------- too many wrong tries ---------- */
  guard(id) { const g = readJson(this.file(id, 'tries.json')); return g && Number.isInteger(g.n) && Number.isFinite(g.at) ? g : { n: 0, at: 0, seen: [] }; }
  blockedFor(id) {
    const g = this.guard(id); if (g.n < FREE_TRIES) return 0;
    const wait = Math.min(LONGEST_WAIT, 30000 * 2 ** (g.n - FREE_TRIES)), since = this.now() - g.at;
    return since < 0 ? wait : Math.max(0, wait - since);        // a clock set back does not end the wait
  }
  missed(id, what) { const g = this.guard(id), at = this.now(); writeSafe(this.file(id, 'tries.json'), JSON.stringify({ n: g.n + 1, at, seen: [...(g.seen || []), { at, what }].slice(-50) })); }
  mayTry(id) { const ms = this.blockedFor(id); if (ms) throw fail('wait', { ms }); }

  /* ---------- making an account ---------- */
  async create({ name, password, colour }) {
    name = cleanName(name); if (!name) throw fail('name');
    if (this.list().some((a) => a.name.toLowerCase() === name.toLowerCase())) throw fail('taken');
    this.checkPassword(password, name);
    const id = C.random(8).toString('hex'), keys = { data: C.random(32), vault: C.random(32) }, recovery = grouped(32);
    fs.mkdirSync(this.folder(id), { recursive: true, mode: 0o700 });
    const m = { v: 1, name, colour: Number.isInteger(colour) ? Math.abs(colour) % COLOURS : C.below(COLOURS), created: this.now(), last: this.now(), factors: { keyFile: false, device: false } };
    const pw = await this.wrapWith(id, m, password, keys, { mfa: null, codes: [], used: -1 }, null, null);
    this.wrapRecovery(id, m, recovery, keys);
    this.saveMeta(id, m);
    this.begin_(id, m, keys, pw, null, { mfa: null, codes: [], used: -1 });
    this.event('created');
    return { id, recovery };
  }

  // the rules follow NIST SP 800-63B: length and a check against common passwords, no forced symbols
  checkPassword(password, name = '') {
    const p = typeof password === 'string' ? password.normalize('NFKC') : '', n = [...p].length;
    if (n < 12) throw fail('short');
    if (n > 256) throw fail('long');
    const s = require('./strength').score(p, [name, 'ruznoma']);
    if (s.score < 3) throw fail('weak', { score: s.score });
    return s;
  }

  // fills m with what is needed to open the account with this password again
  async wrapWith(id, m, password, keys, secret, keyFile, device) {
    const salt = C.random(32), pw = await C.stretch(password, salt, this.cost);
    m.kdf = { ...this.cost, salt: salt.toString('base64') };
    m.secret = C.seal(C.derive(pw, 'second-step'), JSON.stringify(secret), id + '/second-step').toString('base64');
    m.keys = C.seal(this.mixed(pw, keyFile, device), Buffer.concat([keys.data, keys.vault]), id + '/keys').toString('base64');
    return pw;
  }
  mixed(pw, keyFile, device) { return C.derive(Buffer.concat([pw, keyFile || Buffer.alloc(32), device || Buffer.alloc(32)]), 'wrap'); }
  wrapRecovery(id, m, recovery, keys) {
    const salt = C.random(32);
    m.recovery = { salt: salt.toString('base64'), keys: C.seal(C.derive(Buffer.from(canon(recovery)), 'recovery', salt), Buffer.concat([keys.data, keys.vault]), id + '/recovery').toString('base64') };
  }
  begin_(id, m, keys, pw, keyFile, secret) { this.close(); this.open = { id, name: m.name, data: keys.data, vault: keys.vault, pwCheck: C.derive(pw, 'again'), keyFile, secret, fresh: this.now() }; C.wipe(pw); }

  /* ---------- signing in ---------- */
  // step one: the password. Returns what else is needed, or opens the account when nothing is.
  async begin(id, password, keyFileText) {
    const m = this.meta(id); this.mayTry(id); this.drop();
    const pw = await C.stretch(password, Buffer.from(m.kdf.salt, 'base64'), m.kdf);
    let secret; try { secret = JSON.parse(C.unseal(C.derive(pw, 'second-step'), m.secret, id + '/second-step')); } catch { C.wipe(pw); this.missed(id, 'password'); throw fail('wrong', { ms: this.blockedFor(id) }); }
    const keyFile = keyFileText ? readKeyFile(keyFileText) : null;
    if (m.factors.keyFile && !keyFile) { C.wipe(pw); throw fail(keyFileText ? 'badKeyFile' : 'needKeyFile'); }
    this.pending = { id, m, pw, secret, keyFile, at: this.now() };
    if (secret.mfa) return { need: 'code' };
    return this.finish();
  }
  // step two: a code from the app, or one of the spare codes
  finish(code) {
    const p = this.pending; if (!p || this.now() - p.at > PENDING_FOR) { this.drop(); throw fail('again'); }
    const { id, m, pw, secret, keyFile } = p; let how = 'password', changed = false;
    if (secret.mfa) {
      this.mayTry(id);
      const hit = C.checkTotp(Buffer.from(secret.mfa, 'base64'), code, this.now(), secret.used);
      const spare = hit < 0 ? secret.codes.findIndex((h) => C.same(Buffer.from(h, 'base64'), C.sha256(id + canon(code)))) : -1;
      if (hit >= 0) { secret.used = hit; how = 'code'; } else if (spare >= 0) { secret.codes.splice(spare, 1); how = 'spare'; } else { this.missed(id, 'code'); throw fail('wrongCode', { ms: this.blockedFor(id) }); }
      changed = true;
    }
    const keys = this.unwrap(id, m, pw, keyFile);
    if (changed) m.secret = C.seal(C.derive(pw, 'second-step'), JSON.stringify(secret), id + '/second-step').toString('base64');
    m.last = this.now(); this.saveMeta(id, m);
    this.pending = null; this.begin_(id, m, keys, pw, keyFile, secret);
    const g = this.guard(id); for (const x of (g.seen || []).slice(-20)) this.event('missed-' + (x.what === 'code' ? 'code' : x.what === 'recovery' ? 'recovery' : 'password'), x.at);
    fs.rmSync(this.file(id, 'tries.json'), { force: true });
    this.event('in-' + how);
    return { need: '', missed: g.n, spareLeft: secret.codes.length, how };
  }
  unwrap(id, m, pw, keyFile) {
    let b; try { b = C.unseal(this.mixed(pw, keyFile, m.factors.device ? this.device(id) : null), m.keys, id + '/keys'); } catch (e) { if (e.code === 'otherComputer') throw e; if (m.factors.keyFile) this.missed(id, 'password'); throw fail(m.factors.keyFile ? 'badKeyFile' : m.factors.device ? 'otherComputer' : 'damaged'); }
    return { data: Buffer.from(b.subarray(0, 32)), vault: Buffer.from(b.subarray(32, 64)) };
  }
  drop() { if (this.pending) C.wipe(this.pending.pw); this.pending = null; }

  // a forgotten password, a lost phone, a lost key file or a new computer: the recovery key and a new password
  async recover(id, recovery, password) {
    const m = this.meta(id); this.mayTry(id); this.drop();
    let b; try { b = C.unseal(C.derive(Buffer.from(canon(recovery)), 'recovery', Buffer.from(m.recovery.salt, 'base64')), m.recovery.keys, id + '/recovery'); } catch { this.missed(id, 'recovery'); throw fail('wrongRecovery', { ms: this.blockedFor(id) }); }
    this.checkPassword(password, m.name);
    const keys = { data: Buffer.from(b.subarray(0, 32)), vault: Buffer.from(b.subarray(32, 64)) }, secret = { mfa: null, codes: [], used: -1 }, next = grouped(32);
    m.factors = { keyFile: false, device: false }; fs.rmSync(this.file(id, 'device.bin'), { force: true });
    const pw = await this.wrapWith(id, m, password, keys, secret, null, null);
    this.wrapRecovery(id, m, next, keys);                      // the used recovery key stops working
    m.last = this.now(); this.saveMeta(id, m); fs.rmSync(this.file(id, 'tries.json'), { force: true });
    this.begin_(id, m, keys, pw, null, secret); this.event('recovered');
    return { recovery: next };
  }

  /* ---------- while signed in ---------- */
  need() { if (!this.open) throw fail('signedOut'); return this.open; }
  // the password once more, before anything that changes the locks or opens the vault again
  async again(password) {
    const o = this.need(), m = this.meta(o.id); this.mayTry(o.id);
    const pw = await C.stretch(password, Buffer.from(m.kdf.salt, 'base64'), m.kdf);
    if (!C.same(C.derive(pw, 'again'), o.pwCheck)) { C.wipe(pw); this.missed(o.id, 'password'); throw fail('wrong', { ms: this.blockedFor(o.id) }); }
    if (this.open !== o) { C.wipe(pw); throw fail('signedOut'); }
    fs.rmSync(this.file(o.id, 'tries.json'), { force: true });
    return { o, m, pw };
  }
  keepLocks(o, m, pw) {
    m.secret = C.seal(C.derive(pw, 'second-step'), JSON.stringify(o.secret), o.id + '/second-step').toString('base64');
    this.saveMeta(o.id, m); C.wipe(pw);
  }
  rewrap(o, m, pw, keys) { m.keys = C.seal(this.mixed(pw, o.keyFile, m.factors.device ? this.device(o.id) : null), Buffer.concat([keys.data, keys.vault]), o.id + '/keys').toString('base64'); }

  async reopenVault(password) { const { o, m, pw } = await this.again(password), k = this.unwrap(o.id, m, pw, o.keyFile); C.wipe(pw, k.data); o.vault = k.vault; this.event('vault'); }
  closeVault() { if (this.open?.vault) { C.wipe(this.open.vault); this.open.vault = null; } }

  async changePassword(old, next) {
    const { o, m, pw } = await this.again(old), keys = this.unwrap(o.id, m, pw, o.keyFile); C.wipe(pw);
    this.checkPassword(next, m.name);
    const np = await this.wrapWith(o.id, m, next, keys, o.secret, o.keyFile, m.factors.device ? this.device(o.id) : null);
    this.saveMeta(o.id, m); o.pwCheck = C.derive(np, 'again'); C.wipe(np, keys.data, keys.vault); this.dropOldMeta(o.id); this.event('password');
  }
  // the copy of the previous locks would still open with the old password
  dropOldMeta(id) { fs.copyFileSync(this.file(id, 'account.json'), this.file(id, 'account.last.json')); }

  // codes from an app: a secret is shown, and it counts only after one right code
  startCodes() { const o = this.need(); o.trial = C.random(20); const s = C.to32(o.trial); return { secret: s, uri: `otpauth://totp/Ruznoma:${encodeURIComponent(o.name)}?secret=${s}&issuer=Ruznoma&algorithm=SHA1&digits=6&period=30` }; }
  async setCodes(password, code) {
    const { o, m, pw } = await this.again(password); if (!o.trial) { C.wipe(pw); throw fail('again'); }
    const hit = C.checkTotp(o.trial, code, this.now()); if (hit < 0) { C.wipe(pw); throw fail('wrongCode'); }
    const plain = this.spare(o); o.secret.mfa = o.trial.toString('base64'); o.secret.used = hit; o.trial = null; this.keepLocks(o, m, pw); this.dropOldMeta(o.id); this.event('codes-on');
    return plain;
  }
  spare(o) { const plain = Array.from({ length: 10 }, () => grouped(12)); o.secret.codes = plain.map((x) => C.sha256(o.id + canon(x)).toString('base64')); return plain; }
  async newSpare(password) { const { o, m, pw } = await this.again(password); if (!o.secret.mfa) { C.wipe(pw); throw fail('again'); } const plain = this.spare(o); this.keepLocks(o, m, pw); this.dropOldMeta(o.id); this.event('spare-new'); return plain; }
  async dropCodes(password) { const { o, m, pw } = await this.again(password); o.secret = { mfa: null, codes: [], used: -1 }; this.keepLocks(o, m, pw); this.dropOldMeta(o.id); this.event('codes-off'); }

  // text: the new key file, already saved by the person, or null to stop using one
  async setKeyFile(password, text) {
    const { o, m, pw } = await this.again(password), keys = this.unwrap(o.id, m, pw, o.keyFile), k = text ? readKeyFile(text) : null;
    if (text && !k) { C.wipe(pw); throw fail('badKeyFile'); }
    o.keyFile = k; m.factors.keyFile = !!k; this.rewrap(o, m, pw, keys); C.wipe(keys.data, keys.vault); this.keepLocks(o, m, pw); this.dropOldMeta(o.id); this.event(k ? 'file-on' : 'file-off');
  }
  async setDevice(password, on) {
    if (on && !this.keeper?.available()) throw fail('noKeeper');
    const { o, m, pw } = await this.again(password), keys = this.unwrap(o.id, m, pw, o.keyFile), f = this.file(o.id, 'device.bin');
    if (on) { const s = C.random(32); writeSafe(f, this.keeper.protect(s)); }
    m.factors.device = !!on; this.rewrap(o, m, pw, keys); C.wipe(keys.data, keys.vault); this.keepLocks(o, m, pw); this.dropOldMeta(o.id); if (!on) fs.rmSync(f, { force: true }); this.event(on ? 'device-on' : 'device-off');
  }
  device(id) { try { const b = this.keeper.reveal(fs.readFileSync(this.file(id, 'device.bin'))); if (b.length !== 32) throw 0; return b; } catch { throw fail('otherComputer'); } }
  async newRecovery(password) { const { o, m, pw } = await this.again(password), keys = this.unwrap(o.id, m, pw, o.keyFile), r = grouped(32); this.wrapRecovery(o.id, m, r, keys); C.wipe(keys.data, keys.vault); this.keepLocks(o, m, pw); this.dropOldMeta(o.id); this.event('recovery-new'); return r; }

  rename(name, colour) { const o = this.need(), m = this.meta(o.id), n = cleanName(name); if (!n) throw fail('name'); if (this.list().some((a) => a.id !== o.id && a.name.toLowerCase() === n.toLowerCase())) throw fail('taken'); m.name = o.name = n; if (Number.isInteger(colour)) m.colour = Math.abs(colour) % COLOURS; this.saveMeta(o.id, m); }
  // kept in memory: it is asked for all the time, and the disk could not rest
  options() { const o = this.need(), x = (o.options ||= this.meta(o.id).options || {}), r = { ...DEF }; for (const k in LIMITS) if (LIMITS[k].includes(x[k])) r[k] = x[k]; if (typeof x.sleep === 'boolean') r.sleep = x.sleep; return this.within(r); }
  // the times a person can choose from
  limits() { const { lockMinutes: a, vaultMinutes: b } = this.rules || {}, cut = (l, m) => (m ? [...new Set([...l.filter((x) => x && x < m), m])] : l); return { ...LIMITS, lock: cut(LIMITS.lock, a), vault: cut(LIMITS.vault, b) }; }
  // the administrator's longest time counts, whatever is saved; "never" is longer than any time
  within(r) { const { lockMinutes: a, vaultMinutes: b } = this.rules || {}; if (a && (!r.lock || r.lock > a)) r.lock = a; if (a) r.sleep = true; if (b && r.vault > b) r.vault = b; if (r.lock && r.vault > r.lock) r.vault = r.lock; return r; }
  setOptions(x) { const o = this.need(), m = this.meta(o.id), r = this.options(); for (const k in LIMITS) if (LIMITS[k].includes(x?.[k])) r[k] = x[k]; if (typeof x?.sleep === 'boolean') r.sleep = x.sleep; if (r.lock && r.vault > r.lock) r.vault = [...LIMITS.vault].reverse().find((v) => v <= r.lock) || 1; this.within(r); m.options = o.options = r; this.saveMeta(o.id, m); return { ...r }; }
  about() { const o = this.need(), m = this.meta(o.id); return { id: o.id, name: m.name, colour: m.colour, created: m.created, codes: !!o.secret.mfa, spare: o.secret.codes.length, keyFile: m.factors.keyFile, device: m.factors.device, canDevice: !!this.keeper?.available(), options: this.options(), vaultOpen: !!o.vault }; }

  /* ---------- what happened to this account, encrypted, newest last ---------- */
  event(what, at = this.now()) { const o = this.open; if (!o) return; const l = this.events(); l.push([at, what]); try { writeSafe(this.file(o.id, 'events.bin'), C.seal(C.derive(o.data, 'events'), JSON.stringify(l.slice(-LOG_LINES)), o.id + '/events')); } catch (e) { this.log('security log: ' + e.message); } }
  events() { const o = this.need(); try { const l = JSON.parse(C.unseal(C.derive(o.data, 'events'), fs.readFileSync(this.file(o.id, 'events.bin')), o.id + '/events')); return Array.isArray(l) ? l : []; } catch (e) { if (e.code !== 'ENOENT') { this.log('security log cannot be read'); return [[this.now(), 'log-damaged']]; } return []; } }

  // a small sealed file beside the items, for things the page must not decide: where backups go
  sealed(name) {
    const o = this.need(), f = this.file(o.id, name), k = C.derive(o.data, 'beside'), label = `${o.id}/${name}`;
    return { load: () => { try { return JSON.parse(C.unseal(k, fs.readFileSync(f), label)); } catch { return null; } }, save: (x) => { if (x === null) fs.rmSync(f, { force: true }); else writeSafe(f, C.seal(k, JSON.stringify(x), label)); }, wipe: () => C.wipe(k) };
  }
  codec(which) { const o = this.need(), label = `${o.id}/${which}`, k = C.derive(o[which], 'file'); return { encode: (s) => C.seal(k, s, label), decode: (b) => C.unseal(k, b, label).toString('utf8'), wipe: () => C.wipe(k) }; }

  close() { this.drop(); const o = this.open; if (!o) return; C.wipe(o.data, o.vault, o.pwCheck, o.keyFile, o.trial); this.open = null; }
  // removes the folder of the open account after the password
  async remove(password) { const { o, pw } = await this.again(password); C.wipe(pw); this.close(); fs.rmSync(this.folder(o.id), { recursive: true, force: true }); }
}

module.exports = { Accounts, newKeyFile, readKeyFile, LIMITS };
