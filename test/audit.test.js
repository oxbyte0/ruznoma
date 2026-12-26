'use strict';
/* One test for each finding of the audit of 24 December 2026. Each failed before its fix. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Storage } = require('../src/storage');
const { Fetcher, robotsAllow } = require('../src/fetcher');

const T = 'lists/tasks/a';
const dir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ra-'));

test('A1 delete all my data also removes the copies on the disk', async () => {
  const d = dir(); let s = new Storage(d); s.load(); await s.set(T, { t: 'private words' }); s = new Storage(d); s.load(); await s.set(T, null); await s.forget();
  const all = (p) => fs.readdirSync(p, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? all(path.join(p, f.name)) : [fs.readFileSync(path.join(p, f.name), 'utf8')]));
  assert.ok(!all(d).join('').includes('private words'));
});
test('A2 the person is told when saved data was restored from a copy or could not be read', async () => {
  const d = dir(); let s = new Storage(d); assert.equal(s.load().state, 'new'); await s.set(T, { t: 1 }); s = new Storage(d); assert.equal(s.load().state, 'good');
  fs.writeFileSync(path.join(d, 'ruznoma.json'), '{'); s = new Storage(d); assert.equal(s.load().state, 'restored');
  fs.rmSync(path.join(d, 'backups'), { recursive: true }); for (const f of ['ruznoma.json', 'ruznoma.last.json']) fs.writeFileSync(path.join(d, f), '{'); s = new Storage(d); assert.equal(s.load().state, 'lost');
});
test('A3 a robots.txt with many stars cannot freeze the program', () => {
  const t = Date.now(); robotsAllow('User-agent: *\nDisallow: /' + '*a'.repeat(25) + 'b', '/' + 'a'.repeat(200)); assert.ok(Date.now() - t < 200, `${Date.now() - t} ms`);
  assert.ok(!robotsAllow('User-agent: *\nDisallow: /a*c$', '/abbc')); assert.ok(robotsAllow('User-agent: *\nDisallow: /a*c$', '/abbcd')); assert.ok(!robotsAllow('User-agent: *\nDisallow: /a*c', '/abbcd')); assert.ok(!robotsAllow('User-agent: *\nDisallow: /*?q=', '/x?q=1'));
});
test('A4 a feed in windows-1251 is read correctly', async () => {
  const bytes = Buffer.concat([Buffer.from('<?xml version="1.0" encoding="windows-1251"?><rss><item><title>'), Buffer.from([0xc2, 0xe7, 0xeb, 0xee, 0xec]), Buffer.from('</title></item></rss>')]);
  for (const headers of [{}, { 'content-type': 'text/xml; charset=windows-1251' }]) {
    const f = new Fetcher(dir(), { lookup: async () => [{ address: '8.8.8.8' }], request: async () => ({ status: 200, headers, body: bytes }) });
    assert.match((await f.get('rss', { url: 'https://a.example/f' })).text, /Взлом/);
  }
});
