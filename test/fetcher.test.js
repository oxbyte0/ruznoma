'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Fetcher, robotsAllow, isPrivate, checkUrl } = require('../src/fetcher');

const RSS = '<?xml version="1.0"?><rss version="2.0"><channel><item><title>a</title></item></channel></rss>';
const MIN = 6e4; const HOUR = 36e5; const DAY = 24 * HOUR;
const make = (answer, o = {}) => {
  const w = { t: Date.parse('2027-01-01T00:00:00Z'), log: [], most: 0, now: 0 };
  const dir = o.dir || fs.mkdtempSync(path.join(os.tmpdir(), 'rf-'));
  const f = new Fetcher(dir, {
    now: () => w.t, random: () => 0, sleep: async (ms) => { w.t += ms; }, lookup: o.lookup || (async () => [{ address: '93.184.216.34' }]),
    request: async (url, headers) => { w.now++; w.most = Math.max(w.most, w.now); w.log.push({ url, headers, t: w.t }); await new Promise((r) => setImmediate(r)); w.now--; const a = await answer(url, headers, w.log.length); if (a instanceof Error) throw a; return { status: 200, headers: {}, body: RSS, ...a }; },
  });
  return { f, w, dir };
};
const rss = (f, url, force) => f.get('rss', { url }, force);

test('an answer is kept and not asked for again until it is old', async () => {
  const { f, w, dir } = make(() => ({}));
  assert.equal((await rss(f, 'https://a.example/f')).why, 'new');
  w.t += HOUR; assert.equal((await rss(f, 'https://a.example/f')).why, 'fresh'); assert.equal(w.log.length, 1);
  w.t += 2 * HOUR; await rss(f, 'https://a.example/f'); assert.equal(w.log.length, 2);
  const again = make(() => ({}), { dir }); again.w.t = w.t + MIN; assert.equal((await rss(again.f, 'https://a.example/f')).why, 'fresh'); assert.equal(again.w.log.length, 0);
});
test('asks "has it changed?" and accepts "no"', async () => {
  const { f, w } = make((_u, h) => (h['If-None-Match'] === '"v1"' ? { status: 304, body: '' } : { headers: { etag: '"v1"', 'last-modified': 'Fri, 01 Jan 2027 00:00:00 GMT' } }));
  await rss(f, 'https://a.example/f'); w.t += 3 * HOUR; const r = await rss(f, 'https://a.example/f');
  assert.equal(r.why, 'same'); assert.equal(r.text, RSS); assert.ok(w.log[1].headers['If-Modified-Since']);
});
test('update now cannot be used to hammer a site', async () => {
  const { f, w } = make(() => ({})); for (let i = 0; i < 50; i++) { await rss(f, 'https://a.example/f', true); w.t += 5000; } assert.equal(w.log.length, 1);
});
test('a pause between two requests to one site; two at once at most; twins share one request', async () => {
  const { f, w } = make(() => ({}));
  await Promise.all([1, 2, 3, 4].flatMap((i) => [rss(f, 'https://a.example/' + i), rss(f, 'https://a.example/' + i), rss(f, `https://b${i}.example/f`)]));
  const a = w.log.filter((x) => x.url.startsWith('https://a.')).map((x) => x.t); assert.equal(a.length, 4);
  for (let i = 1; i < 4; i++) assert.ok(a[i] - a[i - 1] >= 8000, a.join()); assert.ok(w.most <= 2, String(w.most));
});
test('a refusal means a day of rest, then longer; the old answer stays', async () => {
  let no = false; const { f, w } = make(() => (no ? { status: 403, body: 'no' } : {})); await rss(f, 'https://a.example/f'); no = true;
  w.t += 3 * HOUR; const r = await rss(f, 'https://a.example/f'); assert.equal(r.why, 'refused'); assert.equal(r.text, RSS);
  w.t += 23 * HOUR; await rss(f, 'https://a.example/f', true); assert.equal(w.log.length, 2); w.t += 2 * HOUR; await rss(f, 'https://a.example/f'); assert.equal(w.log.length, 3);
  w.t += 47 * HOUR; await rss(f, 'https://a.example/f'); assert.equal(w.log.length, 3); w.t += 2 * HOUR; await rss(f, 'https://a.example/f'); assert.equal(w.log.length, 4);
});
test('"too many requests" is obeyed for as long as the site says', async () => {
  const { f, w } = make(() => ({ status: 429, headers: { 'retry-after': '7200' } })); await rss(f, 'https://a.example/f'); w.t += 7100e3; await rss(f, 'https://a.example/f'); assert.equal(w.log.length, 1); w.t += 200e3; await rss(f, 'https://a.example/f'); assert.equal(w.log.length, 2);
});
test('over a year of errors a site is asked fewer than three times a day', async () => {
  const { f, w } = make(() => ({ status: 500 })); for (let i = 0; i < 365 * 72; i++) { w.t += 20 * MIN; await rss(f, 'https://a.example/f'); } assert.ok(w.log.length < 1100, String(w.log.length)); assert.ok(w.log.length > 300);
});
test('being offline is not counted against the site', async () => {
  let off = true; const { f, w } = make(() => (off ? new Error('net::ERR_INTERNET_DISCONNECTED') : {})); assert.equal((await rss(f, 'https://a.example/f')).why, 'offline'); off = false; w.t += 3 * MIN; assert.equal((await rss(f, 'https://a.example/f')).why, 'new');
});
test('no more than eighty requests a day to one site', async () => {
  const { f, w } = make(() => ({})); for (let i = 0; i < 200; i++) await rss(f, 'https://a.example/' + i); assert.equal(w.log.length, 80);
});
test('addresses inside the home or office network are never asked', async () => {
  for (const u of ['http://a.example/', 'https://127.0.0.1/', 'https://localhost/', 'https://router.local/', 'https://[::1]/', 'https://a.example:8443/', 'https://u:p@a.example/', 'file:///etc/passwd', 'https://2130706433/', 'https://0x7f.1/']) assert.equal(checkUrl(u), null, u);
  for (const ip of ['10.0.0.1', '172.16.3.3', '192.168.1.1', '127.0.0.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fe80::1', 'fd00::1', '::ffff:192.168.0.1', '64:ff9b::10.0.0.1']) assert.ok(isPrivate(ip), ip);
  for (const ip of ['8.8.8.8', '172.32.0.1', '2606:4700::1']) assert.ok(!isPrivate(ip), ip);
  const a = make(() => ({}), { lookup: async (h) => [{ address: h === 'evil.example' ? '192.168.1.1' : '93.184.216.34' }] }); assert.equal((await rss(a.f, 'https://evil.example/f')).ok, false); assert.equal(a.w.log.length, 0);
  for (const to of ['http://a.example/x', 'https://evil.example/x', 'https://169.254.169.254/latest']) { const b = make((u) => (u.endsWith('/f') ? { status: 302, headers: { location: to } } : {}), { lookup: async (h) => [{ address: h === 'evil.example' ? '10.0.0.5' : '93.184.216.34' }] }); assert.equal((await rss(b.f, 'https://a.example/f')).ok, false, to); assert.equal(b.w.log.length, 1); }
});
test('only feeds are handed over for an address the person typed; unknown names and values are refused', async () => {
  const { f, w } = make(() => ({ body: '<html>secret</html>' })); const r = await rss(f, 'https://a.example/f'); assert.equal(r.ok, false); assert.equal(r.text, undefined);
  const n = w.log.length; for (const [k, p] of [['x'], ['constructor'], ['__proto__'], ['rates', { date: '1&x=' }], ['recitation', { reciter: '../1', surah: 1 }], ['recitation', { reciter: 7, surah: 115 }], ['himalayas', { q: 'x&y' }], ['rss', { url: {} }], ['rss', null]]) assert.equal((await f.get(k, p)).why, 'address', k); assert.equal(w.log.length, n);
});
test('robots.txt is read first for web pages and followed', async () => {
  const rules = (t) => make((u) => (u.endsWith('robots.txt') ? { body: t } : { body: '<html>' }));
  const a = rules('User-agent: *\nDisallow: /'); assert.equal((await a.f.get('posts')).why, 'robots'); assert.equal(a.w.log.length, 1);
  const b = rules('User-agent: *\nDisallow: /admin'); assert.equal((await b.f.get('posts')).why, 'new');
  const c = make((u) => (u.endsWith('robots.txt') ? { status: 404 } : { body: '<html>' })); assert.equal((await c.f.get('posts')).ok, true);
  const d = make((u) => (u.endsWith('robots.txt') ? { status: 503 } : { body: '<html>' })); assert.equal((await d.f.get('posts')).ok, false);
  assert.ok(robotsAllow('User-agent: *\nDisallow: /a\nAllow: /a/b', '/a/b/c')); assert.ok(!robotsAllow('User-agent: *\nDisallow: /*.xml$', '/x.xml')); assert.ok(robotsAllow('User-agent: bad\nDisallow: /', '/x')); assert.ok(!robotsAllow('User-agent: a\nUser-agent: *\nDisallow: /tj', '/tj/namaz'));
});
test('damaged notes, a clock set back and a full cache do no harm', async () => {
  const { f, w, dir } = make(() => ({})); await rss(f, 'https://a.example/f'); fs.writeFileSync(path.join(dir, 'index.json'), '{oops');
  const g = make(() => ({}), { dir }); assert.equal((await rss(g.f, 'https://a.example/f')).ok, true);
  w.t -= 400 * DAY; assert.equal((await rss(f, 'https://a.example/f')).why, 'new');
  for (let i = 0; i < 200; i++) await rss(f, `https://h${i}.example/f`); assert.ok(fs.readdirSync(dir).length <= 123, String(fs.readdirSync(dir).length));
});
test('answers that arrive together are all remembered', async () => {
  const { f, w } = make(() => ({})); const all = () => Promise.all(Array.from({ length: 30 }, (_, i) => rss(f, `https://h${i}.example/f`)));
  await all(); await all(); assert.equal(w.log.length, 30);
});
