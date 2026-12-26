'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { read, whereIs, hostFits, FREE, STRICT } = require('../src/policy');
const { Session } = require('../src/session');
const { Alerts } = require('../src/alerts');

const WIN = process.platform === 'win32';           // there the rights of the folder decide, not the bits of the file
const me = process.getuid?.() ?? 0, dir = fs.mkdtempSync(path.join(os.tmpdir(), 'po-')), file = path.join(dir, 'policy.json');
const set = (x, mode = 0o644) => { fs.writeFileSync(file, typeof x === 'string' ? x : JSON.stringify(x)); fs.chmodSync(file, mode); return read({ file, owner: me, platform: WIN ? 'win32' : 'linux' }); };
const code = (p, c) => assert.rejects(async () => p(), (e) => { assert.equal(e.code, c); return true; });

test('without a file everything is free; with one, only what it names changes', () => { assert.deepEqual(read({ file: dir + '/none' }), { rules: FREE, managed: false, bad: '' }); const r = set({ $comment: 'x', updates: false, lockMinutes: 10 }); assert.equal(r.managed, true); assert.deepEqual(r.rules, { ...FREE, updates: false, lockMinutes: 10 }); });
test('a mistake in the file closes, it does not open', () => { for (const x of ['', '{', '[]', '5', 'null', { updates: 'no' }, { lockMinutes: -1 }, { alerts: ['telegramm'] }, { alertHosts: ['a b'] }, { plainexport: false }, '{"__proto__":{"updates":true}}']) { const r = set(x); assert.deepEqual(r.rules, STRICT, JSON.stringify(x)); assert.ok(r.bad && r.managed); } });
test('a file that others can write or that is not the administrator’s sets nothing', { skip: WIN }, () => { assert.equal(set({ updates: false }, 0o666).managed, false); set({ updates: false }); assert.equal(read({ file, owner: me + 1, platform: 'linux' }).managed, false); });
test('the places', () => { assert.equal(whereIs('win32', { ProgramFiles: 'D:\\Apps' }), 'D:\\Apps\\Ruznoma\\policy.json'); assert.equal(whereIs('linux', {}), '/etc/ruznoma/policy.json'); assert.ok(hostFits('a.corp.org', ['*.corp.org']) && !hostFits('corp.org.evil.net', ['*.corp.org', 'corp.org']) && !hostFits('evilcorp.org', ['*.corp.org']) && hostFits('x', null)); });

test('the main process keeps to the rules: locking, export, guest, own feeds', async () => {
  const rules = { ...FREE, guest: false, lockMinutes: 7, vaultMinutes: 3, plainExport: false, ownFeeds: false }, asked = [], outside = { clip: { read: () => '', write() {} }, idle: () => 0, changed() {}, notify() {}, saveFile: async () => true, loader: () => ({ codec: {}, close() {}, get: async (n, p) => { asked.push(p?.url || n); return { ok: true }; } }), alerts: {} };
  const s = new Session(fs.mkdtempSync(path.join(os.tmpdir(), 'pz-')), { outside, rules, cost: { N: 1024, r: 8, p: 1 } }), pw = 'yellow tractor 58 minaret'; assert.throws(() => s.guest(), { code: 'managed' }); assert.equal(s.gate().info().noGuest, true); await s.create({ name: 'A', password: pw }); const a = s.account();
  assert.deepEqual([a.about().options.lock, a.about().options.vault], [7, 3]); assert.deepEqual(a.about().limits.lock, [1, 5, 7]); assert.equal(a.options({ lock: 0 }).lock, 7); assert.equal(a.options({ lock: 240, sleep: false }).sleep, true); assert.equal(a.options({ lock: 1 }).lock, 1); assert.equal(a.options({ lock: 5 }).vault <= 3, true);
  await code(() => s.passwords().export(pw, 'csv'), 'managed'); assert.equal(await s.passwords().export(pw, 'json', 'another tractor 58 minaret'), true);
  assert.equal((await s.get('rss', { url: 'https://my.example.org/feed' })).why, 'managed'); await s.get('rss', { url: 'https://asiaplus.news/feed/' }); await s.get('rates', {}); assert.deepEqual(asked, ['https://asiaplus.news/feed/', 'rates']); await s.lock();
});
test('alerts go only to what is allowed, also when a place was saved before the rule', async () => {
  const sent = [], net = { request: async (u) => { sent.push(u); return { status: 200, headers: {}, body: Buffer.from('{"ok":true}') }; }, lookup: async (h) => [{ address: h.startsWith('in.') ? '10.0.0.1' : '93.184.216.34' }], ask: async () => true }; let f = null; const make = (rules) => new Alerts({ ...net, rules: { ...FREE, ...rules }, load: () => f, save: (x) => { f = JSON.parse(JSON.stringify(x)); } }), hook = (a, url) => a.put({ kind: 'webhook', fields: { url } });
  const free = make({}), id = await hook(free, 'https://hooks.example.org/x'), near = await hook(free, 'https://in.corp.org/x'); await free.test(id);
  const a = make({ alerts: ['webhook'], alertHosts: ['*.corp.org'], localNetwork: false }); await code(() => a.test(id), 'managed'); await code(() => a.test(near), 'managed'); assert.equal(sent.length, 1); await hook(a, 'https://out.corp.org/x'); await code(() => hook(a, 'https://example.org/x'), 'managed'); await code(() => a.tgStart('123456789:AAE_abcdefghijklmnopqrstuvwxyz01234'), 'managed'); assert.deepEqual(Object.keys(a.fields()), ['webhook']);
  const b = make({ alertsWhileLocked: false }); b.setLocked(true); assert.equal(b.away(), false);
});
