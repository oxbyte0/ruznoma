'use strict';
/* The password vault. It lives in its own encrypted file under its own key, and stays in this process: the page gets
   names and addresses, and one secret at a time when the person asks to see it. Inside the file each item's secret part
   is encrypted once more, so listing the vault does not put every password in memory as text. */
const C = require('./crypto');
const { Storage } = require('./storage');
const { score } = require('./strength');

const KINDS = ['login', 'card', 'note', 'identity', 'key', 'wifi'];
// every field a kind can have; true marks a secret that is shown only on request
const FIELDS = {
  login: { user: false, url: false, password: true, otp: true, notes: true },
  card: { holder: false, number: true, expiry: false, cvv: true, pin: true, notes: true },
  note: { notes: true },
  identity: { full: false, email: false, phone: false, address: true, document: true, notes: true },
  key: { user: false, url: false, secret: true, notes: true },
  wifi: { ssid: false, password: true, notes: true },
};
const MAIN = { login: 'password', card: 'number', note: 'notes', identity: 'document', key: 'secret', wifi: 'password' };
const PATHS = /^item\/[a-f0-9]{16}$/;
const MAX_ITEMS = 5000;
const BIN_DAYS = 30;
const DAY = 864e5;
const OLD_DAYS = 365;
const HISTORY = 10;
const fail = (code) => Object.assign(new Error(code), { code });
// control characters go; invisible ones stay in secrets, because a password must come back exactly as it was saved
const line = (x, n) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n) : '');
const block = (x, n) => (typeof x === 'string' ? x.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, '').slice(0, n) : '');
const secretText = (k, x) => (k === 'notes' || k === 'secret' || k === 'address' ? block(x, 20000) : typeof x === 'string' ? x.replace(/[\r\n\0]/g, '').slice(0, 1000) : '');

// the site of an item, for opening and for grouping; only web addresses count
const site = (u) => { if (!u) return ''; try { const x = new URL(/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : 'https://' + u); return /^https?:$/.test(x.protocol) ? x.hostname.replace(/^www\./, '').toLowerCase() : ''; } catch { return ''; } };
const openable = (u) => { if (!site(u)) return ''; const x = new URL(/^[a-z][a-z0-9+.-]*:/i.test(u) ? u : 'https://' + u); return x.username || x.password ? '' : x.href; };

// "otpauth://totp/..." or a bare secret; null when it is neither
const readOtp = (s) => {
  const t = String(s || '').trim(); if (!t) return null;
  let secret = t, algo = 'sha1', digits = 6, period = 30;
  if (/^otpauth:/i.test(t)) { let u; try { u = new URL(t); } catch { return null; } if (u.hostname !== 'totp' && !u.pathname.startsWith('//totp')) return null; const q = u.searchParams; secret = q.get('secret') || ''; algo = (q.get('algorithm') || 'SHA1').toLowerCase().replace('-', ''); digits = +(q.get('digits') || 6); period = +(q.get('period') || 30); }
  const key = C.from32(secret);
  return key && key.length >= 5 && ['sha1', 'sha256', 'sha512'].includes(algo) && [6, 7, 8].includes(digits) && Number.isInteger(period) && period >= 10 && period <= 120 ? { key, algo, digits, period } : null;
};

class Vault {
  constructor(dir, key, codec, { now = Date.now, log = () => {} } = {}) {
    this.now = now;
    this.key = C.derive(key, 'items');
    this.mark = C.derive(key, 'compare');           // for finding equal passwords without keeping them
    this.codec = codec;
    this.disk = new Storage(dir, { now, log: (m) => log('vault: ' + m), codec, paths: PATHS });
  }

  load() {
    const r = this.disk.load();
    for (const [k, v] of Object.entries(this.disk.all())) if (v.gone && this.now() - v.gone > BIN_DAYS * DAY) this.disk.set(k, null).catch(() => {});
    return r.state;
  }
  async close() { await this.disk.flush(); C.wipe(this.key, this.mark); this.codec.wipe?.(); this.disk.data = Object.create(null); this.closed = true; }

  row(id) { const v = /^[a-f0-9]{16}$/.test(id) ? this.disk.data['item/' + id] : null; if (!v) throw fail('unknown'); return v; }
  secrets(id) { return JSON.parse(C.unseal(this.key, this.row(id).s, 'item/' + id)); }
  keep(id, v, secrets) { return this.disk.set('item/' + id, { ...v, s: C.seal(this.key, JSON.stringify(secrets), 'item/' + id).toString('base64') }); }

  // what the page may know about an item without asking for a secret
  open(id, v = this.row(id)) {
    const { s: _s, mark: _m, ...o } = v;
    return { id, ...o, site: site(o.url), openable: !!openable(o.url) };
  }
  list() { return Object.keys(this.disk.data).map((k) => this.open(k.slice(5))).sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' })); }
  get(id) {
    const v = this.row(id), s = this.secrets(id), f = FIELDS[v.kind];
    return { ...this.open(id), has: Object.fromEntries(Object.keys(f).filter((k) => f[k]).map((k) => [k, !!s[k]])), extra: (s.extra || []).map((x) => ({ name: x.name, hidden: x.hidden, value: x.hidden ? '' : x.value })), history: (s.history || []).map((h) => h.at) };
  }
  // one secret, by name: a field, "extra:2" or "history:0"
  reveal(id, field) {
    const v = this.row(id), s = this.secrets(id), m = /^(extra|history):(\d{1,2})$/.exec(field);
    if (m) { const x = (s[m[1]] || [])[+m[2]]; if (!x) throw fail('unknown'); return x.value; }
    if (field === 'user' || (Object.hasOwn(FIELDS[v.kind], field) && !FIELDS[v.kind][field])) return v[field] || '';
    if (!Object.hasOwn(FIELDS[v.kind], field)) throw fail('unknown');
    return s[field] || '';
  }
  code(id) { const o = readOtp(this.secrets(id).otp); if (!o) return null; const ms = this.now(); return { code: C.totp(o.key, ms, o), left: o.period - (Math.floor(ms / 1000) % o.period), period: o.period }; }

  /* ---------- saving ---------- */
  // a field that is not named in x keeps its value, so the page never needs the old secret to save a form
  async save(x) {
    if (!x || typeof x !== 'object') throw fail('unknown');
    const id = x.id ? String(x.id) : C.random(8).toString('hex'), old = x.id ? this.row(id) : null, was = old ? this.secrets(id) : {};
    if (!old && Object.keys(this.disk.data).length >= MAX_ITEMS) throw fail('full');
    const kind = old ? old.kind : KINDS.includes(x.kind) ? x.kind : 'login', f = FIELDS[kind], now = this.now();
    const v = { kind, title: line(x.title ?? old?.title, 200), folder: line(x.folder ?? old?.folder, 60), fav: typeof x.fav === 'boolean' ? x.fav : !!old?.fav, created: old?.created || now, changed: now };
    const s = { extra: was.extra || [], history: was.history || [] };
    for (const k in f) if (f[k]) s[k] = x[k] === undefined ? was[k] || '' : secretText(k, x[k]); else v[k] = line(x[k] ?? old?.[k], k === 'url' ? 2000 : 300);
    if (s.otp && !readOtp(s.otp)) throw fail('badOtp');
    if (Array.isArray(x.extra)) s.extra = x.extra.slice(0, 30).map((e, i) => { const from = Number.isInteger(e?.keep) ? (was.extra || [])[e.keep] : null; return { name: line(e?.name, 100) || String(i + 1), hidden: !!e?.hidden, value: from && e.value === undefined ? from.value : block(e?.value ?? '', 5000) }; });
    if (!v.title) v.title = site(v.url) || v.user || v.ssid || v.holder || v.full || '';
    if (!v.title) throw fail('name');
    const main = MAIN[kind], rated = ['login', 'wifi'].includes(kind);
    v.set = old?.set || now;
    if (old && was[main] !== s[main]) { if (was[main] && rated) s.history = [{ at: v.set, value: was[main] }, ...s.history].slice(0, HISTORY); v.set = now; }
    v.otp = !!s.otp; v.empty = !s[main];
    if (rated && s.password) {
      const same = old && was.password === s.password;
      const r = same && Number.isInteger(old.score) ? { score: old.score, guesses: old.guesses } : score(s.password, [v.title, v.user, site(v.url)]);
      v.score = r.score; v.guesses = r.guesses; v.mark = C.derive(this.mark, s.password.normalize('NFC')).toString('base64');
      if (same && old.leaks != null) { v.leaks = old.leaks; v.leaksAt = old.leaksAt; }
    }
    await this.keep(id, v, s);
    return this.get(id);
  }
  async patch(id, o) { await this.disk.set('item/' + id, { ...this.row(id), ...o }); }
  async star(id, on) { await this.patch(id, { fav: !!on }); }
  async bin(id) { await this.patch(id, { gone: this.now() }); }
  async back(id) { const { gone: _g, ...v } = this.row(id); await this.disk.set('item/' + id, v); }
  async purge(id) { this.row(id); await this.disk.set('item/' + id, null); }
  async emptyBin() { const ids = this.list().filter((x) => x.gone).map((x) => x.id); await Promise.all(ids.map((id) => this.purge(id))); return ids.length; }

  /* ---------- health ---------- */
  live() { return Object.entries(this.disk.data).filter(([, v]) => !v.gone).map(([k, v]) => [k.slice(5), v]); }
  health() {
    const l = this.live().filter(([, v]) => v.mark), by = new Map(), now = this.now();
    for (const [id, v] of l) by.set(v.mark, [...(by.get(v.mark) || []), id]);
    const reused = [...by.values()].filter((x) => x.length > 1), many = new Set(reused.flat());
    const out = { total: l.length, weak: [], reused, old: [], leaked: [], plain: [], checked: Math.min(...l.map(([, v]) => v.leaksAt || 0)) || 0 };
    for (const [id, v] of l) { if (v.score < 3) out.weak.push(id); if (now - v.set > OLD_DAYS * DAY) out.old.push(id); if (v.leaks) out.leaked.push(id); if (/^http:\/\//i.test(v.url || '')) out.plain.push(id); }
    // each password counts once, by its worst problem
    const bad = l.reduce((s, [id, v]) => s + (v.leaks ? 1 : v.score < 2 ? 1 : many.has(id) ? 0.7 : v.score < 3 ? 0.6 : 0), 0);
    out.score = l.length ? Math.round(100 * (1 - bad / l.length)) : null;
    return out;
  }
  // asks a service about the first five characters of each password's SHA-1; `ask` gets only those five
  async leaks(ask, step = () => {}) {
    const l = this.live().filter(([, v]) => v.mark), seen = new Map(); let n = 0, bad = 0;
    for (const [id] of l) {
      if (this.closed) throw fail('locked');
      const h = require('node:crypto').createHash('sha1').update(this.secrets(id).password).digest('hex').toUpperCase(), head = h.slice(0, 5);
      if (!seen.has(head)) seen.set(head, new Map(String(await ask(head)).split('\n').map((x) => x.trim().split(':')).filter((x) => x.length === 2).map(([a, b]) => [a, +b || 0])));
      if (this.closed) throw fail('locked');
      const c = seen.get(head).get(h.slice(5)) || 0; if (c) bad++;
      if (this.disk.data['item/' + id]) await this.patch(id, { leaks: c, leaksAt: this.now() });
      step(++n, l.length);
    }
    return { checked: l.length, bad };
  }

  // everything, for a file the person asked for
  dump() { return this.live().map(([id, v]) => { const { extra, history, ...s } = this.secrets(id), { mark: _m, s: _s, score: _a, guesses: _b, leaks: _c, leaksAt: _d, otp: _o, empty: _e, ...o } = v; return { ...o, ...s, extra, history }; }); }
  // adds items from another program; an item that is here already, with the same site, name and password, is skipped
  async take(items) {
    const sig = (kind, title, user, url, mainValue) => [kind, title, user || '', site(url), mainValue || ''].join('\u0001');
    const have = new Set(this.live().map(([id, v]) => sig(v.kind, v.title, v.user, v.url, this.secrets(id)[MAIN[v.kind]]))); let added = 0, skipped = 0, failed = 0;
    const jobs = [];
    for (const x of items) {
      const k = sig(x.kind, line(x.title, 200) || site(x.url), line(x.user, 300), x.url, secretText(MAIN[x.kind], x[MAIN[x.kind]])); if (have.has(k)) { skipped++; continue; } have.add(k);
      if (x.otp && !readOtp(x.otp)) { x.notes = [x.notes, 'otp: ' + x.otp].filter(Boolean).join('\n'); x.otp = ''; }
      jobs.push(this.save({ ...x, id: undefined }).then(() => { added++; }, () => { failed++; }));
    }
    await Promise.all(jobs);
    return { added, skipped, failed };
  }
}

module.exports = { Vault, KINDS, FIELDS, MAIN, readOtp, site, openable };
