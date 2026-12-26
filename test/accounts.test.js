'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const C = require('../src/crypto');
const { Accounts, newKeyFile } = require('../src/accounts');
const { Storage } = require('../src/storage');

const cost = { N: 1024, r: 8, p: 1 }, PW = 'yellow tractor 58 minaret', NEXT = 'seven quiet rivers 41 lamp';
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ac-'));
const clock = () => { const f = () => f.t; f.t = Date.parse('2026-12-24T10:00:00Z'); return f; };
const safe = { on: true, x: 7, available() { return this.on; }, protect(b) { return Buffer.from(b.map((v) => v ^ this.x)); }, reveal(b) { return Buffer.from(b.map((v) => v ^ this.x)); } };
const make = (o = {}) => { const d = o.d || dir(), now = o.now || clock(); return { d, now, a: new Accounts(d, { now, cost, keeper: safe, ...o.x }) }; };
const code = async (p, c) => assert.rejects(async () => p(), (e) => { assert.equal(e.code, c); return true; });
const everything = (p) => fs.readdirSync(p, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? everything(path.join(p, f.name)) : [fs.readFileSync(path.join(p, f.name))]));

test('published test values: TOTP of RFC 6238 and HOTP of RFC 4226', () => {
  const k = Buffer.from('12345678901234567890');
  for (const [t, c] of [[59, '94287082'], [1111111109, '07081804'], [1234567890, '89005924'], [20000000000, '65353130']]) assert.equal(C.totp(k, t * 1000, { digits: 8 }), c);
  assert.equal(C.totp(Buffer.from('12345678901234567890123456789012'), 59000, { digits: 8, algo: 'sha256' }), '46119246');
  assert.deepEqual([0, 1, 2, 9].map((n) => C.hotp(k, n)), ['755224', '287082', '359152', '520489']);
  assert.equal(C.to32(Buffer.from('foobar')), 'MZXW6YTBOI'); assert.equal(C.from32('mzxw 6ytb-oi======').toString(), 'foobar'); assert.equal(C.from32('abc1'), null);
});
test('published test value: scrypt of RFC 7914', () => { assert.equal(require('node:crypto').scryptSync('pleaseletmein', 'SodiumChloride', 64, { N: 16384, r: 8, p: 1 }).toString('hex').slice(0, 32), '7023bdcb3afd7348461c06cd81fd38eb'); });
test('an encrypted piece cannot be changed, moved or opened with another key', () => {
  const k = C.random(32), b = C.seal(k, 'text', 'a'); assert.equal(C.unseal(k, b, 'a').toString(), 'text');
  assert.throws(() => C.unseal(k, b, 'b')); assert.throws(() => C.unseal(C.random(32), b, 'a'));
  for (const i of [0, 1, 13, 29]) { const x = Buffer.from(b); x[i] ^= 1; assert.throws(() => C.unseal(k, x, 'a')); } assert.throws(() => C.unseal(k, b.subarray(0, 20), 'a'));
  assert.notDeepEqual(C.seal(k, 'text', 'a'), C.seal(k, 'text', 'a'));
});
test('weak costs from a changed file are refused', async () => { for (const c of [{ N: 2, r: 8, p: 1 }, { N: 2 ** 26, r: 8, p: 1 }, { N: 5000, r: 8, p: 1 }, { N: 1024, r: 1, p: 1 }]) await assert.rejects(C.stretch('x', Buffer.alloc(16), c)); });

test('password rules: length and common passwords, no forced symbols', async () => {
  const { a } = make(); await code(() => a.create({ name: 'S', password: 'short' }), 'short'); await code(() => a.create({ name: 'S', password: 'password12345' }), 'weak'); await code(() => a.create({ name: 'S', password: 'a'.repeat(300) }), 'long');
  await code(() => a.create({ name: ' \u200b ', password: PW }), 'name'); await a.create({ name: 'Sam', password: PW }); await code(() => a.create({ name: 'sam', password: PW }), 'taken');
});
test('sign in, wrong password, names only before the password, nothing readable on the disk', async () => {
  const { a, d } = make(), { id, recovery } = await a.create({ name: 'Sam', password: PW }); const s = new Storage(path.join(a.folder(id), 'data'), { codec: a.codec('data') }); s.load(); await s.set('lists/tasks/a', { t: 'private words' });
  a.close(); assert.equal(a.open, null); assert.deepEqual(Object.keys(a.list()[0]).sort(), ['colour', 'id', 'keyFile', 'last', 'name']);
  await code(() => a.begin(id, PW + 'x'), 'wrong'); assert.equal((await a.begin(id, PW)).need, '');
  const t = new Storage(path.join(a.folder(id), 'data'), { codec: a.codec('data') }); assert.equal(t.load().state, 'good'); assert.equal(t.all()['lists/tasks/a'].t, 'private words');
  const raw = Buffer.concat(everything(d)); for (const w of ['private words', PW, recovery, recovery.replace(/-/g, '')]) assert.ok(!raw.includes(w), w);
});
test('after five wrong tries the wait grows, survives a restart, and a clock set back does not end it', async () => {
  const { a, d, now } = make(), { id } = await a.create({ name: 'S', password: PW }); a.close(); for (let i = 0; i < 5; i++) await code(() => a.begin(id, 'no'), 'wrong');
  const b = new Accounts(d, { now, cost }); await code(() => b.begin(id, PW), 'wait'); assert.equal(b.blockedFor(id), 30000); now.t -= 1e9; assert.ok(b.blockedFor(id) > 0); now.t += 1e9 + 30000;
  await code(() => b.begin(id, 'no'), 'wrong'); assert.equal(b.blockedFor(id), 60000); now.t += 60000; const r = await b.begin(id, PW); assert.equal(r.missed, 6); assert.equal(b.events().filter((e) => e[1] === 'missed-password').length, 6); assert.equal(b.blockedFor(id), 0);
});
test('codes: needed after the password, each works once, five minutes to type it', async () => {
  const { a, now } = make(), { id } = await a.create({ name: 'S', password: PW }); const { secret, uri } = a.startCodes(); assert.match(uri, /^otpauth:\/\/totp\/Ruznoma:S\?secret=[A-Z2-7]{32}&/);
  const k = C.from32(secret), c = () => C.totp(k, now.t); await code(() => a.setCodes(PW, '000000'), 'wrongCode'); await code(() => a.setCodes('nope', c()), 'wrong'); const spare = await a.setCodes(PW, c()); assert.equal(spare.length, 10); a.close();
  const same = c(); assert.deepEqual(await a.begin(id, PW), { need: 'code' }); assert.equal(a.open, null); await code(() => a.finish(same), 'wrongCode');           // used for switching on, so not again
  now.t += 30000; assert.equal(a.finish(c()).how, 'code'); a.close(); await a.begin(id, PW); await code(() => a.finish(c()), 'wrongCode'); now.t += 30000; const late = C.totp(k, now.t - 30000 * 3); await code(() => a.finish(late), 'wrongCode'); assert.equal(a.finish(c()).need, '');
  a.close(); await a.begin(id, PW); now.t += 6 * 6e4; await code(() => a.finish(c()), 'again');
  await a.begin(id, PW); assert.equal(a.finish(spare[3].toLowerCase()).how, 'spare'); assert.equal(a.about().spare, 9); a.close(); await a.begin(id, PW); await code(() => a.finish(spare[3]), 'wrongCode'); assert.equal(a.finish(spare[0].replace(/-/g, ' ')).how, 'spare');
  await a.dropCodes(PW); a.close(); assert.equal((await a.begin(id, PW)).need, '');
});
test('wrong codes also count towards the wait', async () => { const { a, now } = make(), { id } = await a.create({ name: 'S', password: PW }), k = C.from32(a.startCodes().secret); await a.setCodes(PW, C.totp(k, now.t)); a.close(); await a.begin(id, PW); for (let i = 0; i < 5; i++) await code(() => a.finish('123456'), 'wrongCode'); now.t += 1000; await code(() => a.finish(C.totp(k, now.t + 30000)), 'wait'); await code(() => a.begin(id, PW), 'wait'); });
test('key file: the right password alone does not open, and the file cannot be switched off in the account file', async () => {
  const { a } = make(), { id } = await a.create({ name: 'S', password: PW }), f = newKeyFile(); await code(() => a.setKeyFile(PW, 'hello'), 'badKeyFile'); await a.setKeyFile(PW, f); a.close();
  await code(() => a.begin(id, PW), 'needKeyFile'); await code(() => a.begin(id, PW, newKeyFile()), 'badKeyFile');
  const file = a.file(id, 'account.json'), m = JSON.parse(fs.readFileSync(file)); fs.writeFileSync(file, JSON.stringify({ ...m, factors: { keyFile: false, device: false } })); await code(() => a.begin(id, PW), 'damaged'); fs.writeFileSync(file, JSON.stringify(m));
  assert.equal((await a.begin(id, PW, f.replace('\n', '\r\n'))).need, ''); await a.changePassword(PW, NEXT); a.close(); await code(() => a.begin(id, PW, f), 'wrong'); await a.begin(id, NEXT, f); await a.setKeyFile(NEXT, null); a.close(); assert.equal((await a.begin(id, NEXT)).need, '');
});
test('tied to this computer: files copied to another one do not open, the recovery key does', async () => {
  const { a, d, now } = make(), { id, recovery } = await a.create({ name: 'S', password: PW }); await a.setDevice(PW, true); a.close(); assert.equal((await a.begin(id, PW)).need, ''); a.close();
  const other = { ...safe, x: 9 }, b = new Accounts(d, { now, cost, keeper: other }); b.keeper.reveal = () => { throw new Error('another user'); }; await code(() => b.begin(id, PW), 'otherComputer');
  const r = await b.recover(id, recovery.toLowerCase(), NEXT); assert.notEqual(r.recovery, recovery); b.close(); assert.equal((await b.begin(id, NEXT)).need, ''); b.close(); await code(() => b.recover(id, recovery, PW), 'wrongRecovery');
  safe.on = false; await b.begin(id, NEXT); b.keeper = safe; await code(() => b.setDevice(NEXT, true), 'noKeeper'); safe.on = true;
});
test('recovery keeps the data, takes the second step away and says so in the log', async () => {
  const { a, now } = make(), { id, recovery } = await a.create({ name: 'S', password: PW }), k = C.from32(a.startCodes().secret), p = path.join(a.folder(id), 'data'); await a.setCodes(PW, C.totp(k, now.t)); const s = new Storage(p, { codec: a.codec('data') }); s.load(); await s.set('lists/tasks/a', { t: 'kept' }); a.close();
  await code(() => a.recover(id, 'AAAA-BBBB', NEXT), 'wrongRecovery'); await code(() => a.recover(id, recovery, 'short'), 'short'); await a.recover(id, recovery, NEXT); assert.equal(a.about().codes, false); const t = new Storage(p, { codec: a.codec('data') }); t.load(); assert.equal(t.all()['lists/tasks/a'].t, 'kept'); assert.ok(a.events().some((e) => e[1] === 'recovered'));
});
test('after a password change the old locks are gone from the disk', async () => { const { a } = make(), { id } = await a.create({ name: 'S', password: PW }); await a.changePassword(PW, NEXT); a.close(); fs.writeFileSync(a.file(id, 'account.json'), '{'); await code(() => a.begin(id, PW), 'wrong'); assert.equal((await a.begin(id, NEXT)).need, ''); });
test('closing wipes the keys from memory; the vault opens again only with the password', async () => {
  const { a } = make(); await a.create({ name: 'S', password: PW }); const o = a.open, { data, vault } = o; const v0 = Buffer.from(vault); a.closeVault(); assert.ok(vault.every((x) => x === 0)); assert.throws(() => a.codec('vault')); await code(() => a.reopenVault('no'), 'wrong'); await a.reopenVault(PW); assert.deepEqual(a.open.vault, v0); a.close(); assert.ok(data.every((x) => x === 0)); assert.throws(() => a.about(), { code: 'signedOut' });
});
test('options take only known values, and the vault never stays open longer than the program', async () => { const { a } = make(); await a.create({ name: 'S', password: PW }); assert.deepEqual(a.setOptions({ lock: 999, vault: 2, clip: 'x', sleep: false }), { lock: 15, vault: 2, clip: 30, sleep: false }); assert.equal(a.setOptions({ lock: 1, vault: 30 }).vault, 1); });
test('an account name cannot leave its folder', async () => { const { a } = make(); for (const x of ['../x', '..', 'a/b', '', null]) assert.throws(() => a.folder(x)); });
test('deleting an account needs the password and removes its folder', async () => { const { a } = make(), { id } = await a.create({ name: 'S', password: PW }); await code(() => a.remove('x'), 'wrong'); await a.remove(PW); assert.equal(fs.existsSync(path.join(a.dir, id)), false); assert.equal(a.list().length, 0); });
test('data of version 1 is read under its new names', async () => { const d = dir(); fs.writeFileSync(path.join(d, 'ruznoma.json'), JSON.stringify({ v: 1, data: { 'data/users/local/lists/tasks/a': { t: 'old' }, 'evil/../x': { a: 1 } } })); const s = new Storage(d); s.load(); assert.deepEqual(Object.keys(s.all()), ['lists/tasks/a']); });
