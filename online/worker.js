'use strict';
/* The web version: the same accounts, encryption, vault and backups as in the desktop program (src/), running beside the page.
   The keys stay in this worker; the pages only get answers, as they do from the main process on a desktop. */
const { Buffer } = require('buffer');
const fs = require('fs'), path = require('path');
const { Session } = require('../src/session'), { Fetcher } = require('../src/fetcher'), zip = require('./zip');
const VERSION = __VERSION__, DONATE = __DONATE__, fail = (code) => Object.assign(new Error(code), { code });
const HERE = new Set(['telegram', 'ntfy', 'discord', 'matrix']);           // the places that answer a browser
const OPEN = new Set(['coins', 'leaks', 'recitation', 'himalayas', 'jobicy']);
let who = null, gateFor = '', seen = Date.now(), n = 0, clip = ''; const waits = new Map();
const post = (m, move) => self.postMessage(m, move || []), askShell = (what, ...a) => new Promise((ok) => { waits.set(++n, ok); post({ ask: n, what, a }); });
const log = (m) => console.info('ruznoma: ' + m); log.warn = log.error = log;
const send = (what, more) => { if (who?.mode) post({ event: what, more }); };
const reload = async () => { await fs.done().catch(() => {}); post({ show: who.mode && !gateFor ? 'app' : 'gate', hash: gateFor, prefs: who.items()['prefs/main'] || {} }); };
const request = async (url, headers, { timeout, maxBytes, method = 'GET', body = null }) => {
  const h = {}; for (const [k, v] of Object.entries(headers || {})) if (/^(content-type|authorization|add-padding|title|priority|tags|click)$/i.test(k)) h[k] = v;
  let r; try { r = await fetch(url, { method, headers: h, body, credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(timeout || 25000) }); } catch (e) { throw new Error(navigator.onLine === false ? 'INTERNET_DISCONNECTED' : e.name === 'TimeoutError' ? 'no answer in time' : 'blocked'); }
  const b = Buffer.from(await r.arrayBuffer()); if (b.length > (maxBytes || 1e7)) throw new Error('answer too large'); return { status: r.status, headers: Object.fromEntries(r.headers), body: b };
};
const lookup = async () => [{ address: '192.88.99.1', family: 4 }];        // the browser looks names up itself and keeps local ones closed
const openFile = async (kind) => { const f = await askShell('open', kind); if (!f) return null; if (f.bytes.length > { key: 1000, backup: 4e8, import: 3e7, any: 2e8 }[kind]) throw fail('badFile'); return kind === 'any' ? { name: f.name, bytes: Buffer.from(f.bytes) } : { name: f.name, dir: '', text: Buffer.from(f.bytes).toString('utf8') }; };
const saveFile = (name, data) => { const b = typeof data === 'string' ? Buffer.from(data, 'utf8') : Uint8Array.from(data); post({ save: name, bytes: b }); return true; };
let folder = 0; const openFolder = async () => { const at = `/scratch/${++folder}`; fs.mkdirSync(at, { recursive: true }); return at; };
const outside = {
  clip: { read: () => clip, write: (t) => { clip = t; post({ clip: t }); } }, openFile, openFolder, saveFile, soon() {}, idle: () => (Date.now() - seen) / 1000, notify: (t) => post({ notify: t }),
  loader: (at, codec) => { const f = new Fetcher(at, { request, lookup, version: VERSION, log, codec, hosts: new Map() }), get = f.get.bind(f); f.get = (name, ...a) => (OPEN.has(name) ? get(name, ...a) : Promise.resolve({ ok: false, why: 'web' })); return f; },
  alerts: { request, lookup, mail: async () => { throw fail('offline'); }, ask: async (host) => askShell('allow', host), picture: () => null },
  changed: (why) => { if (why === 'alerts' || why === 'sync') send(why); else if (why === 'vault') post({ vault: true }); else reload(); },
};
const notes = () => {
  const t = who.noteActions(); return { filePut: t.filePut, fileGet: t.fileGet, fileAdd: t.fileAdd, fileSave: t.fileSave, clean: t.clean, sync: () => ({ on: false, web: true }),
    import: async () => { const l = await askShell('folder'); if (!l) return null; const at = `/scratch/${folder + 1}`; for (const x of l) { const to = path.join(at, x.name); if (!to.startsWith(at + '/')) continue; fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, x.bytes); } try { return await t.import(); } finally { fs.rmSync(at, { recursive: true, force: true }); } },
    export: async (l, name) => { const at = `/scratch/${folder + 1}`, r = await t.export(l, name), out = []; const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else out.push({ name: path.relative(at, p), bytes: fs.readFileSync(p) }); } }; walk(at); fs.rmSync(at, { recursive: true, force: true }); saveFile(r.name + '.zip', zip(out)); return r; } };
};
const guard = (t, name) => ({ ...t, [name]: async (...a) => { await fs.all('/ruznoma/accounts/'); return t[name](...a); } });
const alerts = () => { const t = who.alertActions(); return { ...t, fields: () => Object.fromEntries(Object.entries(t.fields()).filter(([k]) => HERE.has(k))) }; };
const GROUPS = { account: () => guard(who.account(), 'backupSave'), vault: () => who.passwords(), notes, alerts, update: () => ({ about: () => ({ version: VERSION, kind: 'web', state: {}, on: true }), check: () => askShell('update'), auto: () => null, apply: () => askShell('update'), page: () => null }),
  gate: () => ({ ...who.gate(), guest: () => { if (!who.mode) who.guest(); }, enter: () => { if (!who.mode) throw fail('again'); who.held = null; gateFor = ''; setTimeout(reload); }, words() {} }) };
const PLAIN = {
  load: () => ({ data: who.items(), state: who.state, guest: who.mode === 'guest', version: VERSION, platform: 'web', donate: DONATE, policy: null, account: who.mode === 'account' ? who.accounts.about() : null }),
  set: (k, v) => who.set(k, v), forget: () => who.forget(), get: (name, p, force) => { if (name === 'leaks') throw new Error('not allowed'); return who.get(name, p, force); }, notify: (t) => { post({ notify: String(t).slice(0, 300) }); }, plan: (l) => who.setPlan(l),
  save: (name, data) => { if (typeof name !== 'string' || !/^[^\\/:*?"<>|\u0000-\u001f]{1,120}\.(json|ics|opml|png|csv|txt|key)$/.test(name)) throw new Error('not a file'); return saveFile(name, data); }, gate: (to) => { gateFor = ['create', 'signin'].includes(to) ? to : ''; if (gateFor) reload(); }, lock: () => who.lock(),
  visit: (id) => { const { openable } = require('../src/vault'), u = who.vault ? openable(who.vault.row(String(id)).url) : ''; if (/^https?:/.test(u)) post({ visit: u }); },
};
const ready = fs.start().then(() => { fs.mkdirSync('/ruznoma', { recursive: true }); who = new Session('/ruznoma', { log, keeper: null, outside }); setInterval(() => { try { who.tick(); } catch (e) { log(e.message); } }, 2000); return reload(); }).catch((e) => post({ broken: e.code || e.message }));
self.onmessage = async ({ data: m }) => {
  if (m.seen) { seen = m.seen; return; } if (m.answer) { const f = waits.get(m.answer); waits.delete(m.answer); f?.(m.value); return; }
  await ready; const { id, name, a } = m, g = Object.hasOwn(GROUPS, name) ? GROUPS[name] : null; let r;
  if (g) { try { if (name !== 'gate' && !who.mode) throw new Error('not allowed'); const t = g(), [what, ...rest] = a; if (typeof what !== 'string' || !Object.hasOwn(t, what)) throw new Error('unknown action'); r = { ok: true, value: await t[what](...rest) }; } catch (e) { if (!e.code) log(`${name} ${a[0]}: ${e.stack || e}`); r = { ok: false, code: ['ENOSPC', 'EIO'].includes(e.code) ? 'full' : e.code || 'error', ms: e.ms, score: e.score }; } return post({ id, value: r }); }
  try { if (!Object.hasOwn(PLAIN, name) || !who.mode) throw new Error('not allowed'); post({ id, value: await PLAIN[name](...a) }); } catch (e) { post({ id, error: e.message, code: e.code }); }
};
