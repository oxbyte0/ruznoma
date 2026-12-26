'use strict';
/* Sends alerts to the places the person chose: a Telegram bot, e-mail, ntfy and others.
   The page works out what is due and hands over a plan for the next days; this part watches the clock, so an alert also goes
   out when the window is hidden, and, if the person allows it, while the account is locked.
   Tokens and passwords of the channels stay here. The page sees names and states only. */
const crypto = require('node:crypto');
const net = require('node:net');
const { KINDS, TOKEN, CHAT, target, fail } = require('./channels');
const { isPrivate } = require('./fetcher');
const { FREE, hostFits } = require('./policy');

const MIN = 6e4;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const MOST = { channels: 20, plan: 600, queue: 300, sent: 1500, log: 60 };
const PACE = { gap: 1100, group: 3100, hour: 60 };                         // for one channel; a mistake in a rule must not become a flood
const AGAIN = [15000, MIN, 5 * MIN, 20 * MIN, HOUR];
const TIMEOUT = 20000;
// what people read on the page of their bot; the limits of Telegram are 64, 512 and 120 letters
const ABOUT = {
  '': ['This bot brings the alerts of Ruznoma: tasks, prayer times, bills and the plan for the day. They are sent by the program on your own computer. The bot does not read or answer messages.', 'Alerts from Ruznoma, sent by your own computer', 'Connect this chat to Ruznoma'],
  ru: ['Этот бот присылает уведомления Ruznoma: задачи, время намаза, счета и план на день. Их отправляет программа на вашем компьютере. Бот не читает сообщения и не отвечает на них.', 'Уведомления Ruznoma с вашего компьютера', 'Подключить этот чат к Ruznoma'],
  tg: ['Ин бот огоҳиҳои Ruznoma-ро меорад: вазифаҳо, вақти намоз, ҳисобҳо ва нақшаи рӯз. Онҳоро барнома аз компютери худатон мефиристад. Бот паёмҳоро намехонад ва ҷавоб намедиҳад.', 'Огоҳиҳои Ruznoma аз компютери шумо', 'Пайвасти ин чат ба Ruznoma'],
};
const ID = /^[a-f0-9]{12}$/;
const EVENT = /^[a-z]{2,10}$/;
const line = (x, n) => (typeof x === 'string' || typeof x === 'number' ? String(x) : '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
const own = (host) => (net.isIP(host.replace(/[[\]]/g, '')) ? isPrivate(host.replace(/[[\]]/g, '')) : host === 'localhost' || !host.includes('.') || /\.(local|localhost|lan|home|internal|arpa)$/i.test(host));

class Alerts {
  // load, save: a sealed file; request: one HTTPS request; lookup: where a name leads; mail: sends a letter;
  // notify(text): a message on this computer; ask(host): the person's yes, in a window that the page cannot press, for an address on the own network
  constructor({ load = () => null, save = () => {}, request, lookup, mail, notify = () => {}, picture = () => null, ask = async () => false, now = Date.now, log = () => {}, changed = () => {}, rules = FREE }) {
    Object.assign(this, { rules, save_: save, request, lookup, mail, notify, picture, ask, now, log, changed });
    const j = load() || {};
    this.channels = (Array.isArray(j.channels) ? j.channels : []).filter((c) => c && ID.test(c.id) && Object.hasOwn(KINDS, c.kind) && c.f && typeof c.f === 'object').slice(0, MOST.channels);
    this.locked = j.locked !== false && rules.alertsWhileLocked;
    this.sent = new Map((Array.isArray(j.sent) ? j.sent : []).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && Number.isFinite(x[1])));
    this.history = (Array.isArray(j.log) ? j.log : []).slice(-MOST.log);
    // what was not delivered before the program ended goes out at the next start
    this.queue = (Array.isArray(j.queue) ? j.queue : []).filter((q) => q && ID.test(q.id) && q.m && typeof q.m.title === 'string' && typeof q.m.text === 'string' && Number.isFinite(q.until)).slice(-MOST.queue).map((q) => ({ id: q.id, m: q.m, tries: 0, next: 0, until: q.until }));
    this.plan = []; this.pace = new Map(); this.sending = new Set(); this.words = {}; this.pending = null; this.dead = false;
  }
  save() { if (!this.dead) try { this.save_({ channels: this.channels, locked: this.locked, sent: [...this.sent].slice(-MOST.sent), log: this.history, queue: this.queue }); } catch (e) { this.log('alerts: ' + (e.code || e.name)); } }
  // the account is locked: nothing is written any more; whether sending goes on is the person's choice
  away() { const q = this.queue; this.queue = []; this.save(); this.queue = q; this.hidden = true; this.save_ = () => {}; this.pending = null; this.changed = () => {}; this.ask = async () => false; return this.locked && this.channels.length > 0; }
  end() { this.dead = true; this.plan = []; this.queue = []; this.channels = []; this.words = {}; this.pending = null; }

  /* ---------- for the page ---------- */
  about() { return { channels: this.channels.map((c) => ({ id: c.id, kind: c.kind, name: c.name, last: c.last || 0, bad: c.bad || '', show: Object.fromEntries(Object.entries(KINDS[c.kind].fields).filter(([, x]) => !x.secret).map(([k]) => [k, c.f[k]])) })), locked: this.locked, log: [...this.history].reverse().slice(0, 30), waiting: this.queue.length }; }
  // what the administrator allows for a place, asked when it is saved and again before each message
  allows(kind, host) { return this.rules.alerts.includes(kind) && hostFits(host, this.rules.alertHosts); }
  fields() { return Object.fromEntries(Object.entries(KINDS).filter(([k]) => !this.rules || this.rules.alerts.includes(k)).map(([k, x]) => [k, Object.entries(x.fields).map(([n, o]) => [n, !!o.secret, !!o.free])])); }
  setLocked(on) { this.locked = on === true && this.rules.alertsWhileLocked; this.save(); return this.about(); }

  async put({ id, kind, name, fields } = {}) {
    const old = id ? this.channels.find((c) => c.id === id) : null;
    if (id && !old) throw fail('gone');
    if (!old && this.channels.length >= MOST.channels) throw fail('tooMany');
    const k = old ? old.kind : String(kind); if (!Object.hasOwn(KINDS, k) || !fields || typeof fields !== 'object') throw fail('badKind');
    const def = KINDS[k].fields, take = {};
    // an empty secret keeps the saved one, but only for the same server: otherwise it could be sent to another place
    const moved = old && ['server', 'host', 'port', 'user'].some((n) => def[n] && String(fields[n] ?? '').trim() && KINDS[k].check({ ...old.f, [n]: fields[n] })[n] !== old.f[n]);
    for (const n of Object.keys(def)) { const v = typeof fields[n] === 'number' ? String(fields[n]) : typeof fields[n] === 'string' ? fields[n] : ''; if (!v.trim() && old && def[n].secret && old.f[n]) { if (moved) throw fail('secretAgain', n); take[n] = old.f[n]; } else take[n] = v; }
    const f = KINDS[k].check(take);
    const { host, open } = target(k, f), near = await this.near(host).catch(() => { throw fail('offline'); });
    if (!this.allows(k, host) || (near && !this.rules.localNetwork)) throw fail('managed');
    if (open && !near) throw fail('plainHttp');
    if (near && !(old?.f.lan && target(k, old.f).host === host) && !(await this.ask(host))) throw fail('notAllowed');
    if (near) f.lan = true;
    const c = { id: old ? old.id : crypto.randomBytes(6).toString('hex'), kind: k, name: line(name, 40) || old?.name || '', f, last: 0, bad: '' };
    if (this.dead) throw fail('gone');
    if (old) this.channels[this.channels.indexOf(old)] = c; else this.channels.push(c);
    this.save(); return c.id;
  }
  remove(id) { this.channels = this.channels.filter((c) => c.id !== id); this.queue = this.queue.filter((q) => q.id !== id); this.save(); return this.about(); }
  // sends one message at once and says how it went
  async test(id, text) { const c = this.channels.find((x) => x.id === id); if (!c) throw fail('gone'); this.slow(c.id); const r = await this.deliver(c, { id: crypto.randomUUID(), event: 'test', title: 'Ruznoma', text: line(text, 300) || 'OK', loud: false }); this.note(c, 'test', r.why || ''); if (r.why) throw fail(r.why); return this.about(); }

  /* ---------- Telegram without typing numbers: the person opens the bot, presses Start, and the chat is found by a one-time code ---------- */
  async tgStart(token) {
    token = /(?<!\d)\d{5,20}:[\w-]{30,80}/.exec(String(token ?? '').slice(0, 5000))?.[0] || ''; if (!TOKEN.test(token)) throw fail('badToken');      // the whole answer of BotFather may be pasted
    const r = await this.tg(token, 'getMe'), user = r.username; if (!/^\w{3,40}$/.test(user || '')) throw fail('badToken');
    const hook = await this.tg(token, 'getWebhookInfo'); if (hook?.url) throw fail('botBusy');                     // it serves another program, which would lose its messages
    const code = crypto.randomBytes(9).toString('hex');
    this.pending = { token, code, user, offset: 0, until: this.now() + 15 * MIN };
    return { user, name: line(r.first_name, 60), link: `https://t.me/${user}?start=${code}`, code };
  }
  async tgFind(name) {
    const p = this.pending; if (!p || this.now() > p.until) { this.pending = null; throw fail('again'); }
    const l = await this.tg(p.token, 'getUpdates', { offset: p.offset, limit: 50, timeout: 0, allowed_updates: ['message', 'channel_post'] });
    if (this.pending !== p) throw fail('again');
    for (const u of Array.isArray(l) ? l : []) {
      if (Number.isInteger(u.update_id)) p.offset = Math.max(p.offset, u.update_id + 1);
      const m = u.message || u.channel_post, words = String(m?.text || '').split(/\s+/); if (!m?.chat || !words.includes(p.code)) continue;
      const who = line(m.chat.title || [m.chat.first_name, m.chat.last_name].filter(Boolean).join(' ') || m.chat.username, 60);
      const id = await this.put({ kind: 'telegram', name: line(name, 40) || who || 'Telegram', fields: { token: p.token, chat: String(m.chat.id) } });
      this.pending = null; return { id, who };
    }
    return null;
  }
  // the chat is known already: a number or @name
  async tgChat(chat, name) {
    const p = this.pending; if (!p || this.now() > p.until) { this.pending = null; throw fail('again'); }
    chat = String(chat ?? '').trim(); if (!CHAT.test(chat)) throw fail('badChat');
    const c = await this.tg(p.token, 'getChat', { chat_id: chat }), who = line(c?.title || [c?.first_name, c?.last_name].filter(Boolean).join(' ') || c?.username, 60);
    const id = await this.put({ kind: 'telegram', name: line(name, 40) || who || 'Telegram', fields: { token: p.token, chat } }); this.pending = null; return { id, who };
  }
  // Name, picture, texts and the one command of the bot. A bot that has texts or commands already is somebody's work: it is changed
  // only when "force" says so. Each step may fail alone; Telegram allows a new name only a few times a day.
  async tgSetup({ id, name = 'Ruznoma', force = false } = {}) {
    const c = id ? this.channels.find((x) => x.id === id && x.kind === 'telegram') : null, token = c ? c.f.token : this.pending?.token; if (!token) throw fail('again');
    const get = (m) => this.tg(token, m), [about, cmds] = [await get('getMyDescription'), await get('getMyCommands')], ours = Object.values(ABOUT).some((x) => x[0] === about?.description);
    if (!force && !ours && (about?.description || cmds?.length)) return { used: true, done: {} };
    const done = {}, step = async (k, f) => { try { await f(); done[k] = ''; } catch (e) { done[k] = e.code || 'error'; } }, want = line(name, 64) || 'Ruznoma';
    await step('name', async () => { if ((await get('getMyName'))?.name !== want) await this.tg(token, 'setMyName', { name: want }); });
    await step('about', async () => { for (const [l, [long, short]] of Object.entries(ABOUT)) { await this.tg(token, 'setMyDescription', { description: long, language_code: l }); await this.tg(token, 'setMyShortDescription', { short_description: short, language_code: l }); } });
    await step('commands', async () => { for (const [l, [, , start]] of Object.entries(ABOUT)) await this.tg(token, 'setMyCommands', { commands: [{ command: 'start', description: start }], language_code: l }); });
    await step('picture', async () => {
      const jpg = this.picture(); if (!jpg) throw fail('error'); const b = 'ruznoma' + crypto.randomBytes(12).toString('hex');
      const body = Buffer.concat([Buffer.from(`--${b}\r\nContent-Disposition: form-data; name="photo"\r\n\r\n{"type":"static","photo":"attach://file"}\r\n--${b}\r\nContent-Disposition: form-data; name="file"; filename="bot.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`), jpg, Buffer.from(`\r\n--${b}--\r\n`)]);
      await this.tg(token, 'setMyProfilePhoto', body, `multipart/form-data; boundary=${b}`);
    });
    return { used: false, done };
  }
  async tg(token, method, body = {}, type = 'application/json') {
    if (!this.allows('telegram', 'api.telegram.org')) throw fail('managed');
    let r; try { r = await this.request(`https://api.telegram.org/bot${token}/${method}`, { 'Content-Type': type }, { method: 'POST', body: Buffer.isBuffer(body) ? body : JSON.stringify(body), timeout: TIMEOUT, maxBytes: 2e6 }); } catch { throw fail('offline'); }
    let j = null; try { j = JSON.parse(r.body.toString('utf8')); } catch { j = null; }
    if (j?.ok === true) return j.result;
    throw fail(r.status === 401 || r.status === 404 ? 'badToken' : r.status === 409 ? 'botBusy' : r.status === 429 ? 'busy' : r.status === 400 ? (method === 'getChat' ? 'badChat' : 'refused') : 'offline');
  }

  /* ---------- the plan ---------- */
  clean(x) {
    if (!x || typeof x !== 'object' || typeof x.key !== 'string' || !x.key || x.key.length > 200 || typeof x.ev !== 'string' || !EVENT.test(x.ev) || !Array.isArray(x.ch)) return null;
    const text = line(x.text, 3500), ch = [...new Set(x.ch)].filter((c) => typeof c === 'string' && (c === 'desk' || ID.test(c))).slice(0, MOST.channels);
    return text && ch.length ? { key: x.key, ev: x.ev, ch, at: Number.isFinite(x.at) ? x.at : this.now(), late: Math.min(Math.max(Number.isFinite(x.late) ? x.late : 0, 90000), 12 * HOUR), title: line(x.title, 200), short: line(x.short, 100), text, loud: x.loud === true } : null;
  }
  // a new plan replaces the old one; what is due goes out first, so nothing falls between two plans
  setPlan(l, words) {
    this.fire();
    this.plan = (Array.isArray(l) ? l : []).slice(0, MOST.plan).map((x) => this.clean(x)).filter((x) => x && Number.isFinite(x.at) && x.at < this.now() + 8 * DAY);
    // texts for what only this part notices: wrong passwords, a failed backup, a new version
    this.words = {}; for (const k of ['wrong', 'signin', 'backup', 'update']) { const w = words?.[k], c = w && this.clean({ ...w, key: k, ev: 'safety' }); if (c) this.words[k] = c; }
    if (this.fresh) { this.fresh = false; this.emit('signin'); }
  }
  // something that happened just now, as the page noticed it
  send(x) { const c = this.clean({ ...x, at: this.now() }); if (c) this.go(c); }
  emit(what) { const w = this.words[what]; if (w) this.go({ ...w, key: `${what}-${Math.floor(this.now() / (10 * MIN))}`, at: this.now() }); }      // at most one of a kind in ten minutes

  fire() { const t = this.now(), due = this.plan.filter((x) => x.at <= t); if (!due.length) return; this.plan = this.plan.filter((x) => x.at > t); for (const x of due) if (t - x.at <= x.late) this.go(x); }
  go(x) {
    if (this.dead || this.sent.has(x.key)) return;
    this.sent.set(x.key, this.now()); for (const [k, t] of this.sent) if (this.now() - t > 9 * DAY || this.sent.size > MOST.sent) this.sent.delete(k); else break;
    if (x.ch.includes('desk')) this.notify(this.hidden ? x.short || x.title || 'Ruznoma' : x.title ? `${x.title}\n${x.text}` : x.text);     // a locked screen shows only the kind of the alert
    for (const id of x.ch) if (id !== 'desk' && this.channels.some((c) => c.id === id)) { if (this.queue.length >= MOST.queue) this.queue.shift(); this.queue.push({ id, m: { id: crypto.randomUUID(), event: x.ev, title: x.title, text: x.text, loud: x.loud }, tries: 0, next: 0, until: x.at + Math.max(x.late, 2 * HOUR) }); }
    this.save(); this.pump(); this.soon?.();
  }
  // the computer woke up or is online again: no waiting for the next try
  wake() { for (const q of this.queue) q.next = Math.min(q.next, this.now() + 3000); this.soon?.(); }
  tick() { this.fire(); if (this.queue.length) this.pump(); }
  // when tick() has something to do
  due() { let at = Infinity; for (const x of this.plan) if (x.at < at) at = x.at; if (this.queue.length) at = Math.min(at, this.now() + 2000); return at; }

  // true when this channel may send now
  slow(id) { const t = this.now(), l = (this.pace.get(id) || []).filter((x) => t - x < HOUR); l.push(t); this.pace.set(id, l); return l; }
  pump() {
    const t = this.now(); this.queue = this.queue.filter((q) => q.until > t && this.channels.some((c) => c.id === q.id));
    for (const c of this.channels) {
      if (this.sending.has(c.id)) continue;
      const q = this.queue.find((x) => x.id === c.id && x.next <= t); if (!q) continue;
      const l = (this.pace.get(c.id) || []).filter((x) => t - x < HOUR);
      if (l.length >= PACE.hour) { this.queue = this.queue.filter((x) => x !== q); this.note(c, q.m.event, 'tooMuch'); continue; }
      if (l.length && t - l.at(-1) < (c.kind === 'telegram' && /^[-@]/.test(c.f.chat) ? PACE.group : PACE.gap)) continue;                   // the next tick comes in two seconds
      this.slow(c.id); this.sending.add(c.id);
      this.deliver(c, q.m).then((r) => {
        if (this.dead) return;
        if (!r.why) { this.queue = this.queue.filter((x) => x !== q); this.note(c, q.m.event, ''); return; }
        const more = r.again && q.tries < AGAIN.length;
        if (more) { q.next = this.now() + Math.max(AGAIN[q.tries], Math.min((r.wait || 0) * 1000, HOUR)); q.tries++; } else this.queue = this.queue.filter((x) => x !== q);
        if (!more || q.tries === 2) this.note(c, q.m.event, r.why);
      }).finally(() => this.sending.delete(c.id));
    }
  }
  note(c, ev, why) {
    if (why) c.bad = why; else { c.bad = ''; c.last = this.now(); }
    this.history = [...this.history, { at: this.now(), ev, name: c.name, why }].slice(-MOST.log);
    if (why) this.log(`alert to ${c.kind}: ${why}`); this.save(); this.changed();
  }

  async near(host) { if (own(host)) return true; if (/(^|\.)(telegram\.org|discord\.com|discordapp\.com|slack\.com)$/.test(host)) return false; return (await this.lookup(host)).some((a) => isPrivate(a.address)); }
  // gives {} when it arrived, or { why, again, wait }
  async deliver(c, m) {
    const k = KINDS[c.kind];
    try {
      if (!this.allows(c.kind, target(c.kind, c.f).host) || (c.f.lan && !this.rules.localNetwork)) return { why: 'managed' };
      if (!c.f.lan) { let near; try { near = await this.near(target(c.kind, c.f).host); } catch { return { why: 'offline', again: true }; } if (near) return { why: 'notAllowed' }; }     // the name leads into the own network now, and nobody allowed that
      if (c.kind === 'email') { try { await this.mail(k.letter(c.f, m)); return {}; } catch (e) { return { why: e.code || 'offline', again: ['offline', 'busy'].includes(e.code) }; } }
      const { url, method = 'POST', headers, body } = k.make(c.f, m, this.now());
      let r; try { r = await this.request(url, headers, { method, body, timeout: TIMEOUT, maxBytes: 200000 }); } catch { return { why: 'offline', again: true }; }
      let j = null; try { j = JSON.parse(r.body.toString('utf8')); } catch { j = null; }
      if (r.status >= 200 && r.status < 300) { const w = k.said?.(j); return w ? { why: w } : {}; }
      if (r.status === 429) return { why: 'busy', again: true, wait: k.wait?.(j) || +r.headers['retry-after'] || 0 };
      if (r.status >= 500 || r.status === 408) return { why: 'offline', again: true };
      if (c.kind === 'telegram') return { why: r.status === 403 ? 'blocked' : r.status === 400 ? 'badChat' : 'badToken' };
      return { why: [401, 403].includes(r.status) ? 'login' : [404, 410].includes(r.status) ? 'gone404' : 'refused' };
    } catch (e) { return { why: e.code || 'error' }; }
  }
}

module.exports = { Alerts, PACE, AGAIN };
