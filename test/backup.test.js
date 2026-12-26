'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { Session } = require('../src/session');
const B = require('../src/backup');
const { tidy } = require('../src/tidy');

const PW = 'yellow tractor 58 minaret', cost = { N: 1024, r: 8, p: 1 }, tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'bk-'));
const setup = (home = tmp()) => { const w = { t: 1.8e12, files: {}, next: null, folder: '', logs: [] }; return { w, home, s: new Session(home, { now: () => w.t, cost, log: (m) => w.logs.push(m), outside: { clip: { read: () => '', write: () => {} }, openFile: async () => w.next, openFolder: async () => w.folder, saveFile: async (n, t) => { w.files[n] = t; return true; }, idle: () => 0, changed: () => {}, notify: () => {}, loader: () => ({ close() {}, codec: {} }) } }) }; };
const code = async (p, c) => assert.rejects(async () => p(), (e) => { assert.equal(e.code, c); return true; });
const made = async () => { const x = setup(); const { recovery } = await x.s.create({ name: 'Sam', password: PW }); await x.s.set('lists/tasks/a', { t: 'secret words' }); await x.s.passwords().save({ title: 'mail', password: 'pw-123456' }); x.w.folder = tmp(); return { ...x, recovery, acc: x.s.account(), dir: x.w.folder }; };

test('a copy goes to the chosen folder, holds nothing readable, and opens on another computer with the password', async () => {
  const { s, w, acc, dir } = await made(), r = await acc.backupTo(); assert.equal(r.bad, ''); assert.equal(r.last, w.t); const f = fs.readdirSync(dir); assert.equal(f.length, 1); const text = fs.readFileSync(path.join(dir, f[0]), 'utf8'); assert.ok(!text.includes('secret words') && !text.includes('pw-123456'));
  const y = setup(); y.w.next = { text }; const b = await y.s.gate().restore(); await y.s.signIn(b.id, PW); assert.equal(y.s.items()['lists/tasks/a'].t, 'secret words'); const id = y.s.passwords().list()[0].id; assert.equal(y.s.passwords().reveal(id, 'password'), 'pw-123456'); await code(() => y.s.gate().restore(), 'here'); await s.lock(); await y.s.lock();
});
test('the recovery key opens a copy too', async () => { const { recovery, acc, w } = await made(); await acc.backupSave(); const y = setup(); y.w.next = { text: Object.values(w.files)[0] }; const b = await y.s.gate().restore(); await y.s.recover(b.id, recovery, PW + ' new'); assert.equal(y.s.items()['lists/tasks/a'].t, 'secret words'); });
test('once a day by itself; 14 copies stay; other files in the folder are not touched', async () => {
  const { s, w, acc, dir } = await made(); await acc.backupTo(); fs.writeFileSync(path.join(dir, 'mine.txt'), 'x'); fs.writeFileSync(path.join(dir, 'Ruznoma-backup-ffffff-2020-01-01.ruznoma'), 'x');
  s.tick(); assert.equal(fs.readdirSync(dir).length, 3); for (let i = 0; i < 20; i++) { w.t += 864e5; s.accounts.options = () => ({ lock: 0, vault: 1e9, sleep: false }); s.tick(); } const l = fs.readdirSync(dir); assert.equal(l.length, 16); assert.ok(l.includes('mine.txt') && l.includes('Ruznoma-backup-ffffff-2020-01-01.ruznoma') && !l.some((x) => x.endsWith('.part')));
});
test('a changed byte anywhere is noticed', async () => { const { acc, w } = await made(); await acc.backupSave(); const t = Object.values(w.files)[0], j = JSON.parse(t.slice(B.HEAD.length)); for (const k of ['data', 'vault']) { const c = JSON.parse(JSON.stringify(j)), b = Buffer.from(c.parts[k].b, 'base64'); b[40] ^= 1; c.parts[k].b = b.toString('base64'); assert.throws(() => B.unpack(B.HEAD + JSON.stringify(c)), { code: 'badBackup' }); } });
test('a damaged copy with a matching checksum is still refused, because it does not open', async () => {
  const { s, acc, w, dir } = await made(); await acc.backupTo(); const f = path.join(dir, fs.readdirSync(dir)[0]), j = JSON.parse(fs.readFileSync(f, 'utf8').slice(B.HEAD.length)), b = Buffer.from(j.parts.data.b, 'base64'); b[60] ^= 1; j.parts.data = { b: b.toString('base64'), sum: crypto.createHash('sha256').update(b).digest('base64') }; fs.writeFileSync(f, B.HEAD + JSON.stringify(j));
  w.next = { text: fs.readFileSync(f, 'utf8') }; await code(() => acc.backupOpen(), 'badBackup'); s.keep.s.last = w.t + 0; s.keep.s.looked = w.t - 31 * 864e5; s.keep.s.tried = 0; s.keep.tick(); assert.equal(acc.backup().bad, 'badBackup');
});
test('a missing folder is reported, does not stop the program, and is tried again', async () => { const { s, w, acc, dir } = await made(); await acc.backupTo(); fs.rmSync(dir, { recursive: true }); const r = await acc.backupNow(); assert.equal(r.bad, 'noFolder'); assert.ok(r.since); fs.mkdirSync(dir); w.t += 864e5; s.accounts.options = () => ({ lock: 0, vault: 1e9 }); s.tick(); assert.equal(acc.backup().bad, ''); });
test('the folder of the program itself is refused', async () => { const { w, home, acc } = await made(); w.folder = path.join(home, 'accounts'); await code(() => acc.backupTo(), 'inside'); });
test('taking an own copy back returns the items, and passwords that are gone here', async () => {
  const { s, w, acc } = await made(); await acc.backupSave(); w.next = { text: Object.values(w.files)[0] }; const p = s.passwords(); p.purge(p.list()[0].id); await s.flush(); assert.equal(p.list().length, 0);
  const r = await acc.backupOpen(); assert.equal(r.lists.tasks[0].t, 'secret words'); assert.equal(r.passwords, 1); assert.equal(p.reveal(p.list()[0].id, 'password'), 'pw-123456');
  const y = await made(); y.w.next = w.next; await code(() => y.acc.backupOpen(), 'otherAccount');
});
test('broken and hostile files are refused and write nothing', async () => {
  const { s, home, w } = setup(), before = fs.readdirSync(path.join(home, 'accounts')); const ok = { id: 'a'.repeat(16), made: 1, meta: {}, parts: {} };
  for (const x of ['', 'x', B.HEAD, B.HEAD + 'null', B.HEAD + '[]', B.HEAD + '{', B.HEAD + JSON.stringify(ok), B.HEAD + JSON.stringify({ ...ok, id: '../../etc' })]) { w.next = { text: x }; await code(() => s.gate().restore(), 'badBackup'); }
  const m = await made(); await m.acc.backupSave(); const good = Object.values(m.w.files)[0], bytes = Buffer.from(good); for (let i = 0; i < 3000; i++) { const c = Buffer.from(bytes); for (let k = 0; k < 3; k++) c[crypto.randomInt(c.length)] = crypto.randomInt(256); try { B.unpack(c.toString('utf8')); } catch (e) { assert.equal(e.code, 'badBackup'); } }
  assert.deepEqual(fs.readdirSync(path.join(home, 'accounts')), before);
});
test('the log holds no addresses, folders or words', () => { const t = tidy(`cannot read /home/anna/x: "my diary" https://a.example/b?q=1 anna@mail.example`, [['/home/anna', '~']]); for (const x of ['anna', 'diary', 'a.example', 'q=1']) assert.ok(!t.includes(x), t); assert.ok(t.startsWith('cannot read ~/x')); });
test('what the version with licences left behind is cleared, and its backups still open', async () => {
  const { s, home, w, acc } = await made(), id = s.accounts.open.id, old = path.join(home, 'accounts', id, 'licence.bin'); fs.writeFileSync(old, 'x'); await acc.backupSave(); const j = JSON.parse(Object.values(w.files)[0].slice(B.HEAD.length)); j.parts.licence = { b: 'eA==', sum: 'x' };
  await s.lock(); await s.signIn(id, PW); assert.equal(fs.existsSync(old), false); const y = setup(); y.w.next = { text: B.HEAD + JSON.stringify(j) }; const b = await y.s.gate().restore(); await y.s.signIn(b.id, PW); assert.equal(y.s.items()['lists/tasks/a'].t, 'secret words');
});
