'use strict';
/* Loads outside pages without overloading the sites: the program gives its own name, keeps answers in a cache, pauses
   between two requests to one site, asks only whether a page has changed, and waits longer after each error.
   It does not pose as another program and does not try to get past a refusal. */
const crypto = require('node:crypto');
const dns = require('node:dns');
const fs = require('node:fs');
const net = require('node:net');
const path = require('node:path');
const { SOURCES } = require('./sources');

const MIN = 6e4;
const HOUR = 36e5;
const DAY = 24 * HOUR;
const RULES = { gap: 8000, perDay: 80, atOnce: 2, timeout: 25000, maxBytes: 10e6, redirects: 4, files: 120, soonest: 10 * MIN };

const v4 = (ip) => ip.split('.').map(Number);
const privateV4 = ([a, b, c]) => a === 0 || a === 10 || a === 127 || a >= 224 || (a === 100 && b >= 64 && b < 128) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b < 32) || (a === 192 && b === 168) || (a === 192 && b === 0 && (c === 0 || c === 2)) || (a === 198 && (b === 18 || b === 19));
const isPrivate = (ip) => {
  if (net.isIPv4(ip)) return privateV4(v4(ip));
  const s = ip.toLowerCase();
  const m = /(?:^|:)((?:\d{1,3}\.){3}\d{1,3})$/.exec(s);
  if (m) return privateV4(v4(m[1]));
  return !/^[23]/.test(s) || /^2001:0?db8:/.test(s);   // only global addresses are allowed
};
const checkUrl = (raw) => {
  let u;
  try { u = new URL(raw); } catch { return null; }
  const h = u.hostname;
  if (u.protocol !== 'https:' || u.username || u.password || u.port || net.isIP(h.replace(/[[\]]/g, '')) || !/^[^.]+(\.[^.]+)+$/.test(h) || /\.(local|localhost|internal|lan|home|arpa)$/i.test(h)) return null;
  return u;
};

// '*' stands for any text and '$' for the end; reads the path once from left to right, so no rule can make it slow
const ruleFits = (rule, where) => {
  const end = rule.endsWith('$');
  const parts = (end ? rule.slice(0, -1) : rule).split('*');
  if (!where.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (const p of parts.slice(1, end ? -1 : undefined)) { const i = where.indexOf(p, at); if (i < 0) return false; at = i + p.length; }
  if (!end) return true;
  const last = parts.at(-1);
  return parts.length === 1 ? where === last : where.length - last.length >= at && where.endsWith(last);
};
// the text of an answer in the encoding that its header, or the first line of its XML, names
const decode = (body, type) => {
  if (!Buffer.isBuffer(body)) return String(body ?? '');
  const name = /charset=["']?([\w-]+)/i.exec(type || '')?.[1] || /^\s*<\?xml[^>]*encoding=["']([\w-]+)/i.exec(body.toString('latin1', 0, 200))?.[1] || 'utf-8';
  try { return new TextDecoder(name).decode(body); } catch { return body.toString('utf8'); }
};

// longest rule wins, as in RFC 9309; only the group for this program or for everyone counts
const robotsAllow = (text, where) => {
  const groups = [];
  let g = null;
  let names = false;
  for (const line of String(text).split(/\r?\n/).slice(0, 5000)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);
    if (!m) continue;
    const k = m[1].toLowerCase();
    const v = m[2].trim();
    if (k === 'user-agent') { if (!names) groups.push(g = { who: [], rules: [] }); g.who.push(v.toLowerCase()); names = true; continue; }
    names = false;
    if (g && v) g.rules.push([k === 'allow', v]);
  }
  const mine = groups.filter((x) => x.who.some((w) => w.includes('ruznoma')));
  const rules = (mine.length ? mine : groups.filter((x) => x.who.includes('*'))).flatMap((x) => x.rules);
  let best = null;
  for (const [ok, rule] of rules) {
    if (ruleFits(rule, where) && (!best || rule.length > best.n || (rule.length === best.n && ok))) best = { n: rule.length, ok };
  }
  return best ? best.ok : true;
};

class Fetcher {
  // request(url, headers, { timeout, maxBytes }) gives { status, headers, body } and does not follow redirects
  constructor(dir, { request, version = '1.0.0', now = Date.now, random = Math.random, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), lookup = (h) => dns.promises.lookup(h, { all: true }), log = () => {}, rules = {}, codec = null, hosts = new Map() }) {
    // codec: how files are written (an account encrypts them). dir null: nothing is written, answers stay in memory
    Object.assign(this, { dir, request, now, random, sleep, lookup, log, codec: codec || { encode: (s) => s, decode: (b) => b.toString('utf8') } });
    this.held = new Map();
    this.rules = { ...RULES, ...rules };
    this.agent = `Ruznoma/${version} (personal desktop organiser; reads public feeds a few times a day)`;
    this.index = dir && path.join(dir, 'index.json');
    this.flying = new Map();
    this.hosts = hosts;          // shared by all accounts, so signing out and in does not ask a site twice
    this.free = this.rules.atOnce;
    this.queue = [];
    this.meta = Object.create(null);
    if (dir) fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    if (dir) try {
      const j = JSON.parse(this.codec.decode(fs.readFileSync(this.index)));
      for (const k of Object.keys(j)) if (/^[0-9a-f]{40}$/.test(k) && j[k] && typeof j[k] === 'object') this.meta[k] = j[k];
    } catch { /* no notes yet, or damaged ones: everything is simply asked for again */ }
  }

  get(name, params, force = false) {
    const s = Object.hasOwn(SOURCES, name) ? SOURCES[name] : null;
    const u = s && checkUrl(s.url(params && typeof params === 'object' ? params : {}));
    if (u && s.secret) return this.unseen(u, s);
    return u ? this.load(u.href, s, force === true) : Promise.resolve({ ok: false, why: 'address' });
  }

  // an address that itself says something private: nothing about it is written to the disk or the log
  async unseen(u, s) {
    if (!this.count(u.hostname, s.daily)) return { ok: false, why: 'enough' };
    try {
      const r = await this.follow(u.href, { 'User-Agent': this.agent, Accept: 'text/plain', ...s.headers }, s.gap || this.rules.gap);
      return r.status === 200 ? { ok: true, text: decode(r.body, r.headers['content-type']), at: this.now(), why: 'new', until: 0 } : { ok: false, why: 'error' };
    } catch { this.log('request: no answer'); return { ok: false, why: 'offline' }; }
  }

  load(url, s, force) {
    const key = crypto.createHash('sha1').update(url).digest('hex');
    if (this.flying.has(key)) return this.flying.get(key);
    const p = this.answer(key, url, s, force).catch((e) => { this.log('request: ' + e.message); return this.kept(key, 'error'); }).finally(() => this.flying.delete(key));
    this.flying.set(key, p);
    return p;
  }

  has(key) { return this.dir ? fs.existsSync(path.join(this.dir, key)) : this.held.has(key); }
  read(key) { if (this.dir) return this.codec.decode(fs.readFileSync(path.join(this.dir, key))); if (!this.held.has(key)) throw new Error('gone'); return this.held.get(key); }
  async write(key, text) { if (this.dir) await fs.promises.writeFile(path.join(this.dir, key), this.codec.encode(text), { mode: 0o600 }); else this.held.set(key, text); }
  // after this nothing more is written; requests on their way end without a trace
  close() { this.closed = true; this.held.clear(); this.meta = Object.create(null); }

  kept(key, why) {
    const m = this.meta[key];
    let text = null;
    if (m?.at) try { text = this.read(key); } catch { delete m.at; }
    return text === null ? { ok: false, why, until: m?.until || 0 } : { ok: true, text, at: m.at, why, until: m.until || 0 };
  }

  async answer(key, url, s, force) {
    const m = (this.meta[key] ||= {});
    const now = this.now();
    if (m.until > now + 8 * DAY || m.at > now + DAY) { m.until = 0; m.at = 0; }   // the clock was set back
    if (m.at && now - m.at < (force ? Math.min(this.rules.soonest, s.keep) : s.keep)) { const k = this.kept(key, 'fresh'); if (k.ok) return k; }
    if (m.until > now) return this.kept(key, m.why || 'resting');
    const host = new URL(url).hostname;
    if (s.robots && !(await this.mayRead(url))) { m.until = now + DAY; m.why = 'robots'; this.note(); return this.kept(key, 'robots'); }
    if (!this.count(host)) return this.kept(key, 'enough');
    const headers = { 'User-Agent': this.agent, Accept: 'application/json, application/rss+xml, application/atom+xml, application/xml;q=0.9, text/html;q=0.8' };
    if (m.at && this.has(key)) { if (m.etag) headers['If-None-Match'] = m.etag; if (m.changed) headers['If-Modified-Since'] = m.changed; }
    let r;
    try { r = await this.follow(url, headers, s.gap || this.rules.gap); } catch (e) { return this.failed(key, m, url, 0, e); }
    if (r.status === 304 && m.at) { m.at = this.now(); m.fails = 0; m.until = 0; this.note(); return this.kept(key, 'same'); }
    if (r.status !== 200) return this.failed(key, m, url, r.status, null, r.headers['retry-after']);
    const text = decode(r.body, r.headers['content-type']);
    if (s.only && !s.only(text)) return this.failed(key, m, url, 200, new Error('not a feed'));
    if (this.closed) return { ok: false, why: 'closed' };
    await this.write(key, text);
    Object.assign(m, { at: this.now(), etag: String(r.headers.etag || '').slice(0, 300), changed: String(r.headers['last-modified'] || '').slice(0, 100), fails: 0, until: 0, status: 200 });
    this.tidy();
    this.note();
    return { ok: true, text, at: m.at, why: 'new', until: 0 };
  }

  // how long to rest: what the site asks for; a day or more after a refusal; longer each time after other errors
  failed(key, m, url, status, error, after) {
    const now = this.now();
    if (/INTERNET_DISCONNECTED|NAME_NOT_RESOLVED|NETWORK_CHANGED|ENOTFOUND|EAI_AGAIN|ADDRESS_UNREACHABLE/.test(error?.message || error?.code || '')) {
      m.until = now + 2 * MIN;
      m.why = 'offline';         // this computer is offline; the site did nothing wrong
      this.note();
      return this.kept(key, 'offline');
    }
    m.fails = Math.min((m.fails || 0) + 1, 12);
    m.status = status;
    const said = /^\d+$/.test(after || '') ? after * 1000 : Date.parse(after || '') - now;
    const refused = [401, 403, 404, 410, 451].includes(status);
    const base = refused ? Math.min(DAY * 2 ** (m.fails - 1), 7 * DAY) : Math.min((status === 429 ? 30 : 5) * MIN * 2 ** (m.fails - 1), 12 * HOUR);
    m.until = now + Math.min(Math.max(base * (1 + this.random() * 0.3), said > 0 ? said : 0), 7 * DAY);
    m.why = refused ? 'refused' : 'error';
    this.log(`request: ${status || error?.message}, next try ${new Date(m.until).toISOString()}`);
    this.note();
    return this.kept(key, m.why);
  }

  count(host, most = this.rules.perDay) {
    const h = this.host(host);
    const day = Math.floor(this.now() / DAY);
    if (h.day !== day) { h.day = day; h.n = 0; }
    return h.n++ < most;
  }

  host(name) {
    if (!this.hosts.has(name)) this.hosts.set(name, { next: 0, line: Promise.resolve(), day: 0, n: 0 });
    return this.hosts.get(name);
  }

  async follow(url, headers, gap) {
    for (let n = 0; n <= this.rules.redirects; n++) {
      const u = checkUrl(url);
      if (!u) throw new Error('address not allowed');
      const r = await this.turn(u, () => this.request(u.href, headers, { timeout: this.rules.timeout, maxBytes: this.rules.maxBytes }), gap);
      if (![301, 302, 303, 307, 308].includes(r.status) || !r.headers.location) return r;
      url = new URL(r.headers.location, u).href;
    }
    throw new Error('too many redirects');
  }

  // one request at a time for a site with a pause between them, and no more than two at once in all
  turn(u, run, gap) {
    const h = this.host(u.hostname);
    const p = h.line.then(async () => {
      const pause = h.next - this.now();
      if (pause > 0) await this.sleep(Math.min(pause, 2 * this.rules.gap));
      const ips = await this.lookup(u.hostname);
      if (!ips.length || ips.some((i) => isPrivate(i.address))) throw new Error('address not allowed');
      if (this.free > 0) this.free--; else await new Promise((r) => this.queue.push(r));
      try { return await run(); } finally {
        h.next = this.now() + gap * (1 + this.random() * 0.5);
        const next = this.queue.shift();
        if (next) next(); else this.free++;
      }
    });
    h.line = p.catch(() => {});
    return p;
  }

  async mayRead(url) {
    const u = new URL(url);
    const r = await this.load(u.origin + '/robots.txt', { keep: 7 * DAY, url: () => '' }, false);
    if (r.ok) return robotsAllow(r.text, u.pathname + u.search);
    const m = this.meta[crypto.createHash('sha1').update(u.origin + '/robots.txt').digest('hex')];
    return [404, 410, 401, 403].includes(m?.status);   // no robots.txt means no limits; an unreachable one means wait
  }

  tidy() {
    const old = Object.keys(this.meta).filter((k) => this.meta[k].at).sort((a, b) => this.meta[b].at - this.meta[a].at).slice(this.rules.files);
    for (const k of old) { delete this.meta[k]; this.held.delete(k); if (this.dir) fs.rm(path.join(this.dir, k), { force: true }, () => {}); }
    for (const k of Object.keys(this.meta)) if (!this.flying.has(k) && !this.meta[k].at && !(this.meta[k].until > this.now() - 30 * DAY)) delete this.meta[k];
  }

  note() {
    if (!this.dir || this.closed) return;
    try { fs.writeFileSync(this.index + '.tmp', this.codec.encode(JSON.stringify(this.meta)), { mode: 0o600 }); fs.renameSync(this.index + '.tmp', this.index); } catch (e) { this.log('cache notes: ' + e.message); }
  }
}

module.exports = { Fetcher, robotsAllow, isPrivate, checkUrl };
