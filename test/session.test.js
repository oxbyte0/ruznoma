'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Session } = require('../src/session');
const { Fetcher } = require('../src/fetcher');

const PW = 'yellow tractor 58 minaret', cost = { N: 1024, r: 8, p: 1 };
const setup = (home = fs.mkdtempSync(path.join(os.tmpdir(), 'se-'))) => {
  const w = { t: 1.8e12, clip: '', idle: 0, changed: [], told: [], files: {}, next: null, asked: [] };
  const outside = { clip: { read: () => w.clip, write: (t) => { w.clip = t; } }, openFile: async () => w.next, saveFile: async (n, t) => { if (w.refuse) return false; w.files[n] = t; return true; }, openFolder: async () => w.folder || '', idle: () => w.idle, changed: (x) => w.changed.push(x), notify: (t) => w.told.push(t), loader: (dir, codec) => new Fetcher(dir, { codec, now: () => w.t, sleep: async () => {}, lookup: async () => [{ address: '8.8.8.8' }], request: async (u) => { w.asked.push(u); return { status: 200, headers: {}, body: '<rss><channel/></rss>' }; } }) };
  return { w, home, s: new Session(home, { now: () => w.t, outside, cost }) };
};
const code = async (p, c) => assert.rejects(async () => p(), (e) => { assert.equal(e.code, c); return true; });

const allBytes = (p) => fs.readdirSync(p, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? allBytes(path.join(p, f.name)) : [fs.readFileSync(path.join(p, f.name))]));
const has = (home, words) => Buffer.concat(allBytes(home)).includes(words);
test('a guest cannot save, delete or change anything, and leaves nothing on the disk', async () => {
  const { s, home, w } = setup(); s.guest(); assert.deepEqual(s.items(), {}); await code(() => s.set('lists/tasks/a', { t: 'x' }), 'guest'); await code(() => s.forget(), 'guest');
  await code(() => s.passwords().save({ title: 'a' }), 'noAccount'); assert.throws(() => s.account().about(), { code: 'signedOut' });
  await s.get('rss', { url: 'https://example.org/feed' }); assert.deepEqual(allBytes(home), []); await s.lock(); assert.equal(s.mode, ''); assert.deepEqual(w.changed, ['you']);
  assert.equal((await s.get('rss', { url: 'https://example.org/feed' })).why, 'closed');
});
test('plain files of an older version move into the new account and go', async () => {
  const { s, home } = setup(); fs.mkdirSync(path.join(home, 'data')); fs.writeFileSync(path.join(home, 'data', 'ruznoma.json'), JSON.stringify({ v: 1, data: { 'lists/tasks/a': { t: 'private words' } } }));
  s.guest(); await s.gate().create({ name: 'Sam', password: PW }); assert.equal(s.mode, 'account'); assert.equal(s.items()['lists/tasks/a'].t, 'private words'); assert.equal(fs.existsSync(path.join(home, 'data')), false); assert.ok(!has(home, 'private words'));
});
test('plain files that cannot be read are kept', async () => { const { s, home } = setup(); fs.mkdirSync(path.join(home, 'data')); fs.writeFileSync(path.join(home, 'data', 'ruznoma.json'), 'half a fi'); await s.gate().create({ name: 'Sam', password: PW }); assert.ok(fs.readdirSync(path.join(home, 'data')).some((f) => f.startsWith('damaged'))); });
test('older plain files can be added to an account that has items; its own items win', async () => {
  const { s, home } = setup(); await s.gate().create({ name: 'Sam', password: PW }); await s.set('lists/tasks/a', { t: 'mine' }); fs.mkdirSync(path.join(home, 'data')); fs.writeFileSync(path.join(home, 'data', 'ruznoma.json'), JSON.stringify({ v: 1, data: { 'lists/tasks/a': { t: 'old' }, 'lists/tasks/b': { t: 'old b' } } }));
  assert.equal(s.account().about().old, true); assert.equal(await s.account().takeOld(), true); assert.equal(s.items()['lists/tasks/a'].t, 'mine'); assert.equal(s.items()['lists/tasks/b'].t, 'old b'); assert.equal(s.account().about().old, false);
});
test('items, passwords, settings and downloaded pages are unreadable on the disk', async () => {
  const { s, home } = setup(); await s.gate().create({ name: 'Sam', password: PW }); await s.set('lists/tasks/a', { t: 'findme-task' }); await s.set('lists/settings/main', { city: 'findme-city' }); await s.passwords().save({ title: 'findme-title', password: 'findme-pass' });
  assert.equal((await s.get('rss', { url: 'https://example.org/feed' })).ok, true); await s.lock(); for (const x of ['findme', 'example.org', '<rss']) assert.ok(!has(home, x), x);
  await s.gate().signIn(s.accounts.list()[0].id, PW); assert.equal((await s.get('rss', { url: 'https://example.org/feed' })).why, 'fresh');
});
test('locks after idle time, on sleep, and the vault earlier; nothing works after that', async () => {
  const { s, w } = setup(); await s.gate().create({ name: 'S', password: PW }); const p = s.passwords(), it = await p.save({ title: 'a', password: 'secret-1' }); w.t += 5 * 6e4; s.tick(); await new Promise((r) => { setTimeout(r, 20); }); assert.deepEqual(w.changed, ['vault']); await code(() => p.list(), 'locked'); await code(() => p.unlock('no'), 'wrong'); await p.unlock(PW); assert.equal(p.reveal(it.id, 'password'), 'secret-1');
  w.idle = 15 * 60; s.tick(); await new Promise((r) => { setTimeout(r, 30); }); assert.equal(s.mode, ''); assert.equal(s.store, null); assert.equal(s.accounts.open, null); await code(() => p.list(), 'noAccount'); assert.throws(() => s.account().about(), { code: 'signedOut' });
  const id = s.accounts.list()[0].id; await s.gate().signIn(id, PW); assert.equal(s.passwords().list().length, 1); s.asleep(); await new Promise((r) => { setTimeout(r, 30); }); assert.equal(s.mode, '');
});
test('a change made just before locking is on the disk', async () => { const { s } = setup(); await s.gate().create({ name: 'S', password: PW }); s.store.set('lists/tasks/z', { t: 'late' }); s.passwords().save({ title: 'late', password: 'x' }); await s.lock(); await s.gate().signIn(s.accounts.list()[0].id, PW); assert.equal(s.store.all()['lists/tasks/z'].t, 'late'); assert.equal(s.passwords().list().length, 1); });
test('the clipboard is cleared after its time and on locking, but not when something else was copied', async () => {
  const { s, w } = setup(); await s.gate().create({ name: 'S', password: PW }); const p = s.passwords(), it = await p.save({ title: 'a', password: 'secret-1' }); assert.equal(p.copy(it.id, 'password'), 30); assert.equal(w.clip, 'secret-1'); w.t += 31000; s.tick(); assert.equal(w.clip, ''); p.copy(it.id, 'password'); w.clip = 'other'; w.t += 31000; s.tick(); assert.equal(w.clip, 'other'); p.copy(it.id, 'password'); await s.lock(); assert.equal(w.clip, '');
});
test('reminders go on while locked, late ones are dropped, and they end with sign-in', async () => { const { s, w } = setup(); await s.gate().create({ name: 'S', password: PW }); s.setPlan([{ at: w.t + 1000, text: 'Asr' }, { at: w.t + 2000, text: 'x\u0000y' }, { at: 'no' }, null]); await s.lock(); s.tick(); assert.deepEqual(w.told, []); w.t += 1500; s.tick(); assert.deepEqual(w.told, ['Asr']); w.t += 1e7; s.tick(); assert.deepEqual(w.told, ['Asr']); });
test('recovery key and spare codes can be saved to a file only right after they were made', async () => { const { s, w } = setup(); const { recovery } = await s.gate().create({ name: 'S', password: PW }); await s.gate().saveHeld(); assert.ok(w.files['ruznoma-recovery-key.txt'].includes(recovery)); await s.lock(); await s.gate().signIn(s.accounts.list()[0].id, PW); await code(() => s.account().saveHeld(), 'again'); });
test('a key file that was not saved does not change the lock', async () => { const { s, w } = setup(); await s.gate().create({ name: 'S', password: PW }); w.refuse = true; assert.equal(await s.account().keyFileOn(PW), false); assert.equal(s.accounts.about().keyFile, false); w.refuse = false; assert.equal(await s.account().keyFileOn(PW), true); await s.lock(); const id = s.accounts.list()[0].id; await code(() => s.gate().signIn(id, PW), 'needKeyFile'); w.next = { name: 'ruznoma.key', text: w.files['ruznoma.key'] }; await s.gate().keyFile(); assert.equal((await s.gate().signIn(id, PW)).need, ''); });
test('export asks for the password; the file for import never comes back to the page', async () => {
  const { s, w } = setup(); await s.gate().create({ name: 'S', password: PW }); const p = s.passwords(); w.next = { name: 'x.csv', text: 'name,url,username,password\nA,https://a.example,u,topsecret' }; assert.deepEqual(await p.import(), { added: 1, skipped: 0, failed: 0 }); await code(() => p.export('no', 'csv'), 'wrong'); await code(() => p.export(PW, 'own', 'short'), 'short'); await p.export(PW, 'csv'); assert.ok(w.files['passwords-NOT-encrypted.csv'].includes('topsecret')); await p.export(PW, 'own', 'another long pass 77'); assert.ok(!w.files['ruznoma-passwords.json'].includes('topsecret'));
  w.next = { name: 'x.json', text: w.files['ruznoma-passwords.json'] }; await code(() => p.import(), 'needPassword'); await code(() => p.import('bad'), 'wrong'); assert.equal((await p.import('another long pass 77')).skipped, 1);
});
test('a check for leaked passwords leaves no trace on the disk', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'fl-')), logs = [], seen = []; const f = new Fetcher(d, { log: (m) => logs.push(m), sleep: async () => {}, lookup: async () => [{ address: '8.8.8.8' }], request: async (u, h) => { seen.push([u, h]); if (seen.length > 1) throw new Error('cut ' + u); return { status: 200, headers: {}, body: Buffer.from('AAA:3') }; } });
  assert.equal((await f.get('leaks', { head: '5BAA6' })).text, 'AAA:3'); assert.equal(seen[0][1]['Add-Padding'], 'true'); assert.equal((await f.get('leaks', { head: '5BAA7' })).ok, false); assert.deepEqual(fs.readdirSync(d), []); assert.ok(!logs.join().includes('5BAA')); assert.equal((await f.get('leaks', { head: '../x' })).ok, false); assert.equal((await f.get('leaks', { head: '5BAA6123' })).ok, false);
});
