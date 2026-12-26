'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { Storage } = require('../src/storage');

const T = 'lists/tasks/';
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rz-'));
const open = (d, o) => { const s = new Storage(d, o); s.load(); return s; };

test('what is saved is there after a restart', async () => {
  const d = dir(); const s = open(d);
  await s.set(T + 'a', { t: 'Салом' }); await s.set(T + 'b', { t: 'x' }); await s.set(T + 'b', null);
  assert.deepEqual({ ...open(d).all() }, { [T + 'a']: { t: 'Салом' } });
});
test('unknown places and wrong values are refused', async () => {
  const s = open(dir());
  for (const k of ['../x', 'data/users/other/lists/tasks/a', T + '../a', T + 'a/b', '__proto__', 'feeds/evil', '', 5, null]) await assert.rejects(s.set(k, { a: 1 }), undefined, String(k));
  for (const v of ['text', 5, [1], undefined]) await assert.rejects(s.set(T + 'a', v));
  await assert.rejects(s.set(T + 'a', { x: 'y'.repeat(3e6) }));
  assert.deepEqual({ ...s.all() }, {});
});
test('a damaged file: the last good copy is used and the damaged one kept', async () => {
  const d = dir(); let s = open(d); await s.set(T + 'a', { t: 'one' }); s = open(d); await s.set(T + 'b', { t: 'two' });
  fs.writeFileSync(path.join(d, 'ruznoma.json'), '{"v":1,"data":{"data/us');
  s = open(d);
  assert.equal(s.all()[T + 'a'].t, 'one');
  assert.equal(fs.readdirSync(d).filter((f) => f.startsWith('damaged-')).length, 1);
  await s.set(T + 'c', { t: 'three' }); assert.equal(open(d).all()[T + 'c'].t, 'three');
});
test('both files damaged: the newest daily copy is used', async () => {
  const d = dir(); let s = open(d); await s.set(T + 'a', { t: 'one' }); s = open(d);
  for (const f of ['ruznoma.json', 'ruznoma.last.json']) fs.writeFileSync(path.join(d, f), '\0\0\0');
  assert.equal(open(d).all()[T + 'a'].t, 'one');
});
test('fourteen daily copies are kept while the program runs on', async () => {
  const d = dir(); let t = Date.parse('2027-01-01T10:00:00Z'); const s = open(d, { now: () => t });
  for (let i = 0; i < 40; i++) { await s.set(T + 'a', { i }); t += 864e5; }
  assert.equal(s.dailyFiles().length, 14);
  const newest = JSON.parse(fs.readFileSync(s.dailyFiles().at(-1), 'utf8'));
  assert.equal(newest.data[T + 'a'].i, 38);
});
test('a write that fails is reported, and the next one works', async () => {
  const d = dir(); const s = open(d); await s.set(T + 'a', { t: 1 });
  const real = fs.promises.open; fs.promises.open = async () => { throw Object.assign(new Error('disk full'), { code: 'ENOSPC' }); };
  await assert.rejects(s.set(T + 'b', { t: 2 }), /disk full/); fs.promises.open = real;
  assert.equal(open(d).all()[T + 'a'].t, 1);
  await s.set(T + 'c', { t: 3 }); assert.equal(open(d).all()[T + 'b'].t, 2);
});
test('a file held by another program for a moment is tried again', async () => {
  const d = dir(); const s = open(d); const real = fs.promises.rename; let n = 0;
  fs.promises.rename = async (...a) => { if (n++ < 3) throw Object.assign(new Error('busy'), { code: 'EPERM' }); return real(...a); };
  await s.set(T + 'a', { t: 1 }); fs.promises.rename = real; assert.equal(n, 4); assert.equal(open(d).all()[T + 'a'].t, 1);
});
test('killed in the middle of writing, 25 times: the file is always whole and nothing confirmed is lost', async () => {
  const d = dir(); const child = path.join(d, 'child.js');
  fs.writeFileSync(child, `const {Storage}=require(${JSON.stringify(path.resolve(__dirname, '../src/storage'))});const s=new Storage(process.argv[2]);s.load();let n=(s.all()['${T}n']||{n:0}).n;(async()=>{for(;;){n++;await s.set('${T}n',{n,pad:'x'.repeat(200000)});process.stdout.write(n+'\\n')}})()`);
  let sure = 0;
  for (let i = 0; i < 25; i++) {
    const p = spawn(process.execPath, [child, path.join(d, 'data')]); let out = ''; p.stdout.on('data', (c) => { out += c; });
    await new Promise((r) => setTimeout(r, 120 + i * 9)); p.kill('SIGKILL'); await new Promise((r) => p.on('close', r));
    sure = Math.max(sure, ...out.split('\n').map(Number));
    const s = open(path.join(d, 'data')); assert.ok((s.all()[T + 'n']?.n || 0) >= sure, `round ${i}`);
    assert.equal(fs.readdirSync(path.join(d, 'data')).filter((f) => f.startsWith('damaged')).length, 0);
  }
  assert.ok(sure > 25);
});
test('saving goes on after a flush with nothing to write, and after "delete all my data"', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-')), s = new Storage(dir); s.load(); await s.flush(); const soon = (p) => Promise.race([p, new Promise((_, no) => { setTimeout(() => no(new Error('never saved')), 2000); })]);
  await soon(s.set('lists/tasks/a', { t: 'one' })); await s.forget(); await soon(s.set('lists/tasks/b', { t: 'two' })); const again = new Storage(dir); again.load(); assert.equal(again.all()['lists/tasks/b'].t, 'two');
});
