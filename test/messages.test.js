'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Session } = require('../src/session');
const { Storage } = require('../src/storage');
const PW = 'yellow tractor 58 minaret', cost = { N: 1024, r: 8, p: 1 };
const junk = [undefined, null, 0, -1, NaN, 1e99, '', 'x', '__proto__', 'constructor', '../../etc/passwd', 'a'.repeat(5000), '\0', '\ud800', true, [], [1, [2]], {}, { __proto__: null }, { id: '__proto__', title: {}, password: [], url: 'javascript:1', kind: 'constructor', extra: [null, 5, { keep: 1e9 }] }, { name: {}, password: 5 }, { lock: '__proto__', vault: -1, clip: {} }, new Uint8Array(3), 'lists/tasks/a', '0'.repeat(16)];
let seed = 7; const rnd = (n) => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed % n; }, any = () => junk[rnd(junk.length)];

test('random messages from the page: no crash, no hang, nothing written outside, and the items stay', async () => {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), 'ms-')), home = path.join(top, 'home'); fs.mkdirSync(home); let clock = 1.8e12;
  const s = new Session(home, { now: () => (clock += 1000), cost, log: () => {}, outside: { clip: { read: () => '', write: () => {} }, openFile: async () => (rnd(2) ? null : { name: 'x', text: String(any()) }), openFolder: async () => '', saveFile: async () => true, idle: () => 0, changed: () => {}, notify: () => {}, loader: () => ({ close() {}, codec: {}, get: async () => ({ ok: false }) }) } });
  await s.create({ name: 'Sam', password: PW }); await s.set('lists/tasks/keep', { t: 'mine' }); const it = await s.passwords().save({ title: 'mail', password: 'pw-123456' }), skip = new Set(['purge', 'emptyBin', 'dropOld']);
  s.accounts.missed = () => {};                    // the pause after wrong passwords is tested elsewhere; here it would end the test early
  for (let i = 0; i < 6000; i++) { const t = [() => s.account(), () => s.passwords(), () => s.gate()][rnd(3)](), names = Object.keys(t).filter((k) => !skip.has(k)), k = names[rnd(names.length)]; try { await t[k](any(), any(), any()); } catch (e) { assert.ok(e instanceof Error, String(e)); } if (s.mode !== 'account') throw new Error('the session ended by ' + k); if (!s.vault) await s.passwords().unlock(PW); }
  for (let i = 0; i < 3000; i++) { try { await s.set(any(), any()); } catch (e) { assert.ok(e instanceof Error); } s.setPlan(any()); }
  assert.equal(s.items()['lists/tasks/keep'].t, 'mine'); assert.equal(s.passwords().reveal(it.id, 'password'), 'pw-123456'); assert.deepEqual(fs.readdirSync(top), ['home']); assert.deepEqual(fs.readdirSync(home), ['accounts']); assert.equal(({}).polluted, undefined);
  await s.lock(); await s.signIn(s.accounts.list()[0].id, PW); assert.equal(s.items()['lists/tasks/keep'].t, 'mine');
});
test('the program is killed while it writes: a confirmed change is never lost', async () => {
  const { spawn } = require('node:child_process'), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kl-')), file = path.join(__dirname, '../src/storage.js');
  const child = `const{Storage}=require(${JSON.stringify(file)});const s=new Storage(${JSON.stringify(dir)});s.load();let n=+process.argv[1];const go=async()=>{for(;;){n++;await s.set('lists/tasks/n',{n,pad:'x'.repeat(60000)});process.stdout.write(n+'\\n')}};go()`;
  let last = 0; for (let i = 0; i < 40; i++) { const said = await new Promise((done) => { const c = spawn(process.execPath, ['-e', child, String(last)]); let out = ''; c.stdout.on('data', (x) => { out += x; }); setTimeout(() => c.kill('SIGKILL'), 90 + rnd(60)); c.on('exit', () => done(out)); }); const l = said.trim().split('\n').filter(Boolean).map(Number), told = l.length ? l[l.length - 1] : last; const s = new Storage(dir); const st = s.load().state; assert.notEqual(st, 'lost'); const have = s.all()['lists/tasks/n']?.n || 0; assert.ok(have >= told, `told ${told}, found ${have}`); last = have; }
  assert.ok(last > 40, String(last));
});
