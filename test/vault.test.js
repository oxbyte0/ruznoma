'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const C = require('../src/crypto');
const { Vault, readOtp, site, openable } = require('../src/vault');
const { score, make } = require('../src/strength');
const T = require('../src/transfer');

const DAY = 864e5, cost = { N: 1024, r: 8, p: 1 };
const setup = (d = fs.mkdtempSync(path.join(os.tmpdir(), 'va-')), key = C.random(32)) => { const now = () => now.t; now.t = 1.8e12; const codec = { encode: (s) => C.seal(key, s, 'f'), decode: (b) => C.unseal(key, b, 'f').toString() }; const v = new Vault(d, Buffer.from(key), codec, { now }); v.load(); return { v, d, key, now }; };
const code = async (p, c) => assert.rejects(async () => p(), (e) => { assert.equal(e.code, c); return true; });

test('saved, listed without secrets, shown one at a time, unreadable on the disk', async () => {
  const { v, d, key } = setup(), it = await v.save({ kind: 'login', title: 'Mail', user: 'sam@example.com', url: 'mail.example.com/x', password: 'Tr0ub4dor&3', notes: 'line\nnext', otp: 'JBSWY3DPEHPK3PXP' });
  const l = JSON.stringify([v.list(), it]); for (const w of ['Tr0ub', 'next', 'JBSW']) assert.ok(!l.includes(w), w); assert.equal(v.list()[0].site, 'mail.example.com');
  assert.equal(v.reveal(it.id, 'password'), 'Tr0ub4dor&3'); assert.equal(v.reveal(it.id, 'notes'), 'line\nnext'); assert.throws(() => v.reveal(it.id, '__proto__')); assert.throws(() => v.reveal('../x', 'password')); assert.match(v.code(it.id).code, /^\d{6}$/);
  const w = setup(d, key).v; assert.equal(w.reveal(it.id, 'password'), 'Tr0ub4dor&3'); for (const f of ['ruznoma.json']) assert.ok(!fs.readFileSync(path.join(d, f)).includes('example.com'));
});
test('saving a form without a secret keeps it; old passwords go to the history', async () => {
  const { v } = setup(), a = await v.save({ title: 'A', password: 'one-One-1', extra: [{ name: 'PIN', value: '42', hidden: true }] }); await v.save({ id: a.id, title: 'B' }); assert.equal(v.reveal(a.id, 'password'), 'one-One-1');
  await v.save({ id: a.id, password: 'two-Two-2', extra: [{ name: 'Code', keep: 0, hidden: true }] }); assert.equal(v.reveal(a.id, 'history:0'), 'one-One-1'); assert.equal(v.reveal(a.id, 'extra:0'), '42'); assert.equal(v.get(a.id).extra[0].value, ''); assert.equal(v.get(a.id).title, 'B'); for (let i = 0; i < 15; i++) await v.save({ id: a.id, password: 'p' + i }); assert.equal(v.get(a.id).history.length, 10);
});
test('a password comes back exactly, with spaces and unusual characters', async () => { const { v } = setup(); for (const p of ['  two  spaces ', 'па́роль\u200b🔑', '"quote",;\\', "'; DROP TABLE--"]) { const x = await v.save({ title: 'x', password: p }); assert.equal(v.reveal(x.id, 'password'), p); } });
test('health: weak, repeated, old and leaked, and only five characters leave the computer', async () => {
  const { v, now } = setup(), a = await v.save({ title: 'a', password: 'password' }), b = await v.save({ title: 'b', password: 'xK9$mQ2vLp7!wR4z' }), c = await v.save({ title: 'c', password: 'xK9$mQ2vLp7!wR4z', url: 'http://old.example' }); let h = v.health(); assert.deepEqual(h.weak, [a.id]); assert.deepEqual(h.reused.map((x) => x.sort()), [[b.id, c.id].sort()]); assert.deepEqual(h.plain, [c.id]);
  const asked = []; await v.leaks(async (x) => { asked.push(x); return x === '5BAA6' ? '1E4C9B93F3F0682250B6CF8331B7EE68FD8:3861493\r\nAAAA:0' : 'BBBB:1'; }); assert.ok(asked.every((x) => /^[0-9A-F]{5}$/.test(x))); assert.equal(asked.length, 2); h = v.health(); assert.deepEqual(h.leaked, [a.id]); now.t += 400 * DAY; assert.equal(v.health().old.length, 3); await v.save({ id: a.id, password: 'nW8#tYq5&bE1*uXo' }); assert.equal(v.health().leaked.length, 0);
});
test('the bin keeps an item for thirty days', async () => { const { v, d, key, now } = setup(), a = await v.save({ title: 'a', password: 'x' }); await v.bin(a.id); assert.equal(v.health().total, 0); await v.back(a.id); assert.equal(v.list()[0].gone, undefined); await v.bin(a.id); const codec = v.codec, w = new Vault(d, Buffer.from(key), codec, { now: () => now.t + 31 * DAY }); w.load(); assert.equal(w.list().length, 0); });
test('codes: every form of otpauth address, and nonsense refused', async () => { assert.equal(readOtp('hello!'), null); assert.equal(readOtp('otpauth://hotp/x?secret=JBSWY3DPEHPK3PXP'), null); const o = readOtp('otpauth://totp/A:b?secret=jbswy3dpehpk3pxp&algorithm=SHA256&digits=8&period=60'); assert.deepEqual([o.algo, o.digits, o.period], ['sha256', 8, 60]); const { v } = setup(); await code(() => v.save({ title: 'x', otp: 'nope!' }), 'badOtp'); });
test('addresses: only web pages can be opened', () => { assert.equal(site('javascript:alert(1)'), ''); assert.equal(openable('file:///etc/passwd'), ''); assert.equal(openable('https://bank.example@evil.example/'), ''); assert.equal(openable('example.com'), 'https://example.com/'); assert.equal(site('https://www.Example.com/a'), 'example.com'); });
test('made passwords: every chosen kind, even spread, words from a list of 7776', () => {
  for (let i = 0; i < 200; i++) { const p = make({ length: 12 }).value; assert.equal(p.length, 12); assert.match(p, /[a-z]/); assert.match(p, /[A-Z]/); assert.match(p, /\d/); assert.match(p, /[^\w]|_/); } const n = {}; for (let i = 0; i < 20000; i++) { const c = make({ kind: 'pin', length: 4 }).value[0]; n[c] = (n[c] || 0) + 1; } for (const c in n) assert.ok(Math.abs(n[c] - 2000) < 250, c + n[c]);
  const w = make({ kind: 'words', words: 5 }); assert.equal(w.value.split('-').length >= 5, true); assert.equal(w.bits, 64); assert.equal(make({ length: 1e9 }).value.length, 128); assert.equal(require('../src/lib/words.json').length, 7776); assert.ok(score('correct horse battery staple').score >= 3); assert.equal(score('qwerty123').score, 0);
});
test('bringing in: Chrome, Bitwarden, own file; doubles skipped', async () => {
  const chrome = 'name,url,username,password,note\r\nShop,https://shop.example/,sam,"a,""b""\nc",\r\n,https://x.example,u,p2,"multi\nline"\r\n', { v } = setup(); let r = await v.take(await T.read(chrome)); assert.deepEqual(r, { added: 2, skipped: 0, failed: 0 }); r = await v.take(await T.read(chrome)); assert.equal(r.skipped, 2); assert.ok(v.list().some((x) => x.title === 'x.example'));
  const bw = JSON.stringify({ encrypted: false, folders: [{ id: 'f', name: 'Work' }], items: [{ type: 1, name: 'Git', folderId: 'f', favorite: true, login: { username: 'u', password: 'p', totp: 'JBSWY3DPEHPK3PXP', uris: [{ uri: 'https://git.example' }] }, fields: [{ name: 'k', value: 'v', type: 1 }] }, { type: 2, name: 'N', notes: 'text' }, { type: 3, name: 'Visa', card: { number: '4111', code: '123', expMonth: '1', expYear: '2030' } }] }); r = await v.take(await T.read(bw)); assert.equal(r.added, 3); const g = v.list().find((x) => x.title === 'Git'); assert.equal(g.folder, 'Work'); assert.equal(g.fav, true); assert.equal(v.reveal(g.id, 'extra:0'), 'v');
  await code(() => T.read('{"encrypted":true,"items":[]}'), 'otherLocked'); await code(() => T.read('a,b\n1,2'), 'badFile'); await code(() => T.read('<html>'), 'badFile');
  const file = await T.pack(v.dump(), 'a long export password', cost); assert.ok(!file.includes('shop.example')); await code(() => T.read(file), 'needPassword'); await code(() => T.read(file, 'no'), 'wrong'); const w = setup().v; assert.equal((await w.take(await T.read(file, 'a long export password'))).added, 5); assert.equal(w.reveal(w.list().find((x) => x.title === 'Shop').id, 'password'), 'a,"b"\nc'.replace('\n', ''));
});
test('plain CSV: cells that look like formulas are made harmless, passwords stay exact', () => { const s = T.toCsv([{ kind: 'login', title: '=HYPERLINK("x")', user: '+1', password: '=a,b', url: '' }]); const [, r] = T.csv(s); assert.equal(r[0], '\'=HYPERLINK("x")'); assert.equal(r[2], "'+1"); assert.equal(r[3], '=a,b'); });
