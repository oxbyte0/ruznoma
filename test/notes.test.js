'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Session } = require('../src/session');
const folder = require('../src/folder');

const tmp = (n) => fs.mkdtempSync(path.join(os.tmpdir(), n)), PW = 'yellow tractor 58 minaret';
const make = (home = tmp('no-'), t = { t: 1.8e12 }) => { const w = { t, changed: [], pick: '', file: null, saved: {} }; const s = new Session(home, { cost: { N: 1024, r: 8, p: 1 }, now: () => t.t, outside: { clip: { read: () => '', write() {} }, idle: () => 0, changed: (x) => w.changed.push(x), notify() {}, openFolder: async () => w.pick, openFile: async () => w.file, saveFile: async (n, d) => { w.saved[n] = d; return true; }, loader: () => ({ codec: {}, close() {} }), alerts: {} } }); return { s, w, home }; };
const code = (p, c) => assert.rejects(async () => p(), (e) => { assert.equal(e.code, c); return true; });
const bytes = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? bytes(path.join(d, f.name)) : [fs.readFileSync(path.join(d, f.name))]));
// two computers with one account, as after "Open a backup"
const pair = async () => { const t = { t: 1.8e12 }, a = make(tmp('sa-'), t), dir = tmp('sy-'); await a.s.create({ name: 'A', password: PW }); await a.s.set('lists/notes/n1', { t: 'One', b: 'first' }); await a.s.account().backupSave(); const [n, text] = Object.entries(a.w.saved)[0]; assert.ok(n); const b = make(tmp('sb-'), t); b.w.file = { name: n, text, dir: '' }; const r = await b.s.gate().restore(); await b.s.signIn(r.id, PW); a.w.pick = b.w.pick = dir; t.t += 1000; await a.s.noteActions().syncOn(); await b.s.noteActions().syncOn(); return { a, b, t, dir, both: async () => { t.t += 31000; a.s.tick(); await a.s.flush(); b.s.tick(); await b.s.flush(); t.t += 31000; a.s.tick(); await a.s.flush(); } }; };

test('a file of a note is encrypted, kept once, and comes back exactly', async () => {
  const { s, home } = make(undefined, { t: Date.now() }); await s.create({ name: 'A', password: PW }); const n = s.noteActions(), b = Buffer.from('walnut picture'.repeat(100)), r = await n.filePut(new Uint8Array(b)); assert.equal((await n.filePut(new Uint8Array(b))).id, r.id); assert.deepEqual(Buffer.from(await n.fileGet(r.id)), b); assert.ok(!Buffer.concat(bytes(home)).includes('walnut'));
  for (const id of ['../../account.json', '', 'x'.repeat(64)]) await code(() => n.fileGet(id), 'gone'); await code(() => n.filePut('text'), 'badFile'); assert.equal(n.clean([]), 0, 'a new file stays for a day'); fs.utimesSync(path.join(s.files.dir, r.id), 1, 1); assert.equal(n.clean([r.id]), 0); assert.equal(n.clean([]), 1); await s.lock(); await code(() => n.fileGet(r.id), 'noAccount');
});
test('files go into the single backup and beside the daily ones', async () => {
  const a = make(); await a.s.create({ name: 'A', password: PW }); await a.s.set('lists/notes/n', { t: 'x' }); const r = await a.s.noteActions().filePut(new Uint8Array([1, 2, 3])); await a.s.account().backupSave(); const [n, text] = Object.entries(a.w.saved)[0], b = make(); b.w.file = { name: n, text, dir: '' }; const x = await b.s.gate().restore(); await b.s.signIn(x.id, PW); assert.deepEqual([...await b.s.noteActions().fileGet(r.id)], [1, 2, 3]);
  const d = tmp('bk-'); a.w.pick = d; await a.s.account().backupTo(); const f = fs.readdirSync(d).find((y) => y.endsWith('.ruznoma')), c = make(); c.w.file = { name: f, text: fs.readFileSync(path.join(d, f), 'utf8'), dir: d }; const y = await c.s.gate().restore(); await c.s.signIn(y.id, PW); assert.deepEqual([...await c.s.noteActions().fileGet(r.id)], [1, 2, 3]);
});
test('two computers: new, changed and deleted items and files reach the other one, encrypted', async () => {
  const { a, b, dir, both, t } = await pair(); await a.s.set('lists/tasks/t1', { t: 'walnut' }); await b.s.set('lists/people/p1', { name: 'Sam' }); const f = await a.s.noteActions().filePut(new Uint8Array([9])); await a.s.passwords().save({ title: 'Harbour', password: 'x' }); await a.s.set('rates/latest', { x: 1 }); await both();
  assert.equal(b.s.items()['lists/tasks/t1'].t, 'walnut'); assert.equal(a.s.items()['lists/people/p1'].name, 'Sam'); assert.deepEqual([...await b.s.noteActions().fileGet(f.id)], [9]); assert.equal(b.s.passwords().list().length, 1); assert.equal(b.s.items()['rates/latest'], undefined); assert.ok(b.w.changed.includes('sync')); assert.ok(!Buffer.concat(bytes(dir)).includes('walnut'));
  t.t += 1000; await a.s.set('lists/tasks/t1', null); await both(); assert.equal(b.s.items()['lists/tasks/t1'], undefined); await both(); assert.equal(a.s.items()['lists/tasks/t1'], undefined, 'and it does not come back'); assert.equal(a.s.noteActions().sync().others, 1);
});
test('a note changed on both sides: the newer text stays, the other one is in its history', async () => {
  const { a, b, both, t } = await pair(); await both(); t.t += 1000; await a.s.set('lists/notes/n1', { t: 'One', b: 'from a' }); t.t += 1000; await b.s.set('lists/notes/n1', { t: 'One', b: 'from b' }); await both(); await both();
  for (const x of [a, b]) { assert.equal(x.s.items()['lists/notes/n1'].b, 'from b'); assert.ok(x.s.items()['lists/nhist/n1'].v.some((v) => v.b === 'from a')); }
});
test('2000 random changes on two computers end the same', async () => { const { a, b, both, t } = await pair(); let r = 7; const rnd = (n) => (r = (r * 1103515245 + 12345) % 2147483648) % n; for (let i = 0; i < 2000; i++) { t.t += rnd(500); const x = rnd(2) ? a : b, k = 'lists/tasks/k' + rnd(40); x.s.set(k, rnd(4) ? { t: 'v' + i } : null); if (!rnd(200)) await both(); } await both(); await both(); const pick = (x) => Object.fromEntries(Object.entries(x.s.items()).filter(([k]) => k.startsWith('lists/tasks/')).sort()); assert.deepEqual(pick(a), pick(b)); });
test('a half copied, foreign or hostile file in the folder harms nothing, and a missing folder is said', async () => {
  const { a, b, dir, both } = await pair(), d = path.join(dir, fs.readdirSync(dir)[0]); for (const n of ['0123456789abcdef.data', '../x', 'fedcba9876543210.data.tmp', 'readme.txt']) try { fs.writeFileSync(path.join(d, n), 'rubbish'); } catch { /* */ } const mine = fs.readdirSync(d).find((f) => f.endsWith('.data') && f !== '0123456789abcdef.data'), full = fs.readFileSync(path.join(d, mine)); fs.writeFileSync(path.join(d, '1111111111111111.data'), full.subarray(0, 100)); await both(); assert.equal(a.s.items()['lists/notes/n1'].b, 'first');
  a.s.store.merge({ data: { 'lists/tasks/z': [1], '../x': { a: 1 }, 'prefs/main': { a: 1 }, 'lists/tasks/f': { t: 'future' } }, times: { 'lists/tasks/z': 9e12, '../x': 9e12, 'prefs/main': 9e12, 'lists/tasks/f': 9e15, __proto__: 5 } }, { shared: /^lists\//, limit: a.w.t.t + 36e5 }); assert.equal(a.s.items()['lists/tasks/z'], undefined); assert.equal(a.s.items()['prefs/main'], undefined); a.w.t.t += 37e5; await a.s.set('lists/tasks/f', { t: 'mine' }); await both(); assert.equal(b.s.items()['lists/tasks/f'].t, 'mine', 'a time in the future does not win for good');
  fs.rmSync(dir, { recursive: true }); a.w.t.t += 31000; a.s.tick(); assert.equal(a.s.noteActions().sync().bad, 'noFolder');
});
test('folders: notes come in without links out of it; what goes out cannot leave its folder', async () => {
  const d = tmp('ob-'); fs.mkdirSync(d + '/Work/img', { recursive: true }); fs.writeFileSync(d + '/Work/A.md', '# A ![[p.png]]'); fs.writeFileSync(d + '/Work/img/p.png', 'png'); fs.mkdirSync(d + '/.obsidian'); fs.writeFileSync(d + '/.obsidian/x.md', 'no'); try { fs.symlinkSync('/etc/passwd', d + '/evil.md'); fs.symlinkSync('/etc', d + '/etc'); } catch { /* no links here */ }
  const r = await folder.read(d, async (b) => ({ id: 'f'.repeat(64), size: b.length })); assert.deepEqual(r.notes.map((x) => x.path), ['Work/A.md']); assert.deepEqual(Object.keys(r.files), ['Work/img/p.png']);
  for (const name of ['../x.md', '/etc/x.md', 'a/../../x.md', '.bashrc', 'x.exe', 'x.md.', 'a\\b.md', 'C:x.md', 'x.desktop', '']) assert.throws(() => folder.check([{ name, text: '' }]), undefined, name); assert.throws(() => folder.check([{ name: 'a.png', file: '../x' }]));
  const to = tmp('ex-'), l = folder.check([{ name: 'Work/Тест.md', text: 'x' }, { name: 'files/a.png', file: 'a'.repeat(64) }]); await folder.write(to, 'Site', l, async () => Buffer.from('p')); const two = await folder.write(to, 'Site', l, async () => Buffer.from('p')); assert.equal(two.name, 'Site 2'); assert.equal(fs.readFileSync(to + '/Site/Work/Тест.md', 'utf8'), 'x');
});
