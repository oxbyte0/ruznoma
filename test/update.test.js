'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Updater, seal, newer, FILES } = require('../src/update');
const { kindOf, installer } = require('../src/install');

const pair = () => { const k = crypto.generateKeyPairSync('ed25519'); return { priv: k.privateKey, pub: k.publicKey.export({ type: 'spki', format: 'der' }).toString('base64') }; };
const K = pair(), sha = (b) => crypto.createHash('sha512').update(b).digest('hex'), BIG = crypto.randomBytes(300000);
const list = (version, file = BIG, more = {}, key = K.priv) => seal({ v: 1, version, notes: 'New', files: { appimage: { size: file.length, sha512: sha(file) } }, ...more }, key);
const make = (o = {}) => {
  const dir = o.dir || fs.mkdtempSync(path.join(os.tmpdir(), 'up-')), w = { t: 1.8e12, asked: [], list: list('2.2.0'), file: BIG, installed: [], dir };
  w.request = async (url, headers, x) => {
    w.asked.push([url, headers]); const u = new URL(url); if (w.offline) throw new Error('net');
    if (u.hostname === 'github.com') return { status: 302, headers: { location: w.to || 'https://release-assets.githubusercontent.com' + u.pathname }, body: '' };
    if (u.pathname.endsWith('update.json')) return w.list ? { status: 200, headers: {}, body: Buffer.from(w.list) } : { status: 404, headers: {}, body: Buffer.from('') };
    const from = headers.Range && !w.noRange ? +/=(\d+)-/.exec(headers.Range)[1] : 0, b = w.file.subarray(from, w.cut ? from + w.cut : undefined), s = x.into(from ? 206 : 200, {}); let n = 0; for (let i = 0; i < b.length; i += 65536) { s.write(b.subarray(i, i + 65536)); n += Math.min(65536, b.length - i); x.onPiece(n); } await new Promise((r) => { s.end(r); }); if (w.cut) throw new Error('cut'); return { status: from ? 206 : 200, headers: {}, bytes: n };
  };
  const u = new Updater(dir, { version: o.version || '2.1.0', from: 'from' in o ? o.from : { repo: 'me/ruznoma', key: K.pub }, kind: o.kind ?? 'appimage', request: w.request, now: () => w.t, install: async (...a) => { w.installed.push(a); } }); return { u, w };
};
const code = (p, c) => assert.rejects(async () => p(), (e) => { assert.equal(e.code, c); return true; });

test('versions are compared as numbers', () => { assert.ok(newer('2.10.0', '2.9.9')); assert.ok(!newer('2.1.0', '2.1.0')); assert.ok(!newer('2.0.9', '2.1.0')); assert.ok(!newer('3.0.0-beta', '2.0.0')); assert.ok(!newer('', '1.0.0')); });
test('finds, downloads, checks and installs a new version', async () => {
  const { u, w } = make(); const a = await u.check(); assert.equal(a.ready, '2.2.0'); assert.equal(a.notes, 'New'); assert.ok(w.asked.some(([x]) => x === 'https://github.com/me/ruznoma/releases/download/v2.2.0/' + FILES.appimage)); assert.ok(u.waiting); await u.apply({ hidden: true }); assert.equal(w.installed[0][3], '2.2.0'); assert.equal(sha(fs.readFileSync(w.installed[0][1])), w.installed[0][2]);
  const after = make({ dir: w.dir, version: '2.2.0' }); assert.equal(after.u.about().ready, ''); assert.ok(after.u.wasHidden()); assert.ok(!after.u.wasHidden()); assert.ok(!fs.readdirSync(w.dir).some((f) => f.includes('AppImage')));
  const same = make({ dir: w.dir }); same.u.state.ready = { version: '2.2.0' }; same.u.state.tried = '2.2.0'; assert.ok(!same.u.waiting, 'one try by itself, no endless circle');
});
test('refused: another key, a changed list, an old version, a list for something else', async () => {
  for (const [l, c] of [[list('2.2.0', BIG, {}, pair().priv), 'badSign'], [list('2.2.0').replace(/"sig":"(.)/, (_, x) => `"sig":"${x === 'A' ? 'B' : 'A'}`), 'badSign'], ['{}', 'badList'], ['<html>', 'badList'], [list('2.0.0'), 'newest'], [list('2.1.0'), 'newest'], [list('9.9.9', BIG, { v: 2 }), 'badList'], [list('../../x'), 'badList'], [list('2.2.0', BIG, { files: {} }), 'noFile']]) { const { u, w } = make(); w.list = l; const a = await u.check(); assert.equal(a.said, c); assert.equal(a.ready, ''); }
  const { u, w } = make(); const j = JSON.parse(w.list); j.list = Buffer.from(Buffer.from(j.list, 'base64').toString().replace('2.2.0', '2.9.0')).toString('base64'); w.list = JSON.stringify(j); assert.equal((await u.check()).said, 'badSign');
  const raw = Buffer.from(JSON.stringify({ v: 1, version: '2.2.0', files: {} })), plain = JSON.stringify({ list: raw.toString('base64'), sig: crypto.sign(null, raw, K.priv).toString('base64') }), x = make(); x.w.list = plain; assert.equal((await x.u.check()).said, 'badSign', 'a signature made for another purpose');
});
test('a swapped file is refused and removed', async () => { const { u, w } = make(); w.file = crypto.randomBytes(300000); const a = await u.check(); assert.equal(a.said, 'badLoad'); assert.equal(a.ready, ''); assert.ok(!fs.readdirSync(w.dir).some((f) => f.includes('AppImage'))); });
test('a state file written by another program installs nothing', async () => {
  const { u, w } = make(); await u.check(); const evil = Buffer.from('evil'), f = path.join(w.dir, 'state.json'), j = JSON.parse(fs.readFileSync(f, 'utf8'));
  for (const list_ of [list('9.0.0', evil, {}, pair().priv), JSON.stringify({ version: '9.0.0' }), j.list.replace(/"sig":".{6}/, '"sig":"AAAAAA')]) { fs.writeFileSync(f, JSON.stringify({ ...j, ready: { version: '9.0.0', sha512: sha(evil), size: 4 }, list: list_ })); fs.writeFileSync(path.join(w.dir, '9.0.0-' + FILES.appimage), evil); const x = make({ dir: w.dir }); assert.equal(x.u.waiting, false); await code(() => x.u.apply(), 'nothing'); assert.deepEqual(x.w.installed, []); }
  fs.writeFileSync(f, JSON.stringify(j)); assert.ok(make({ dir: w.dir }).u.waiting, 'the real one still counts');
});
test('a file changed on the disk after the download is not installed', async () => { const { u, w } = make(); await u.check(); fs.writeFileSync(u.file('2.2.0'), 'evil'); await code(() => u.apply(), 'badLoad'); assert.deepEqual(w.installed, []); });
test('a cut download goes on where it stopped, or starts again when the site cannot do that', async () => {
  for (const noRange of [false, true]) { const { u, w } = make(); w.cut = 100000; assert.equal((await u.check()).said, 'offline'); w.cut = 0; w.noRange = noRange; const a = await u.check(); assert.equal(a.ready, '2.2.0'); assert.equal(w.asked.filter(([, h]) => h.Range === 'bytes=100000-').length > 0, true); }
});
test('only the sites of GitHub are followed', async () => { for (const to of ['https://evil.org/x', 'http://github.com/x', 'https://githubusercontent.com.evil.org/x', 'https://github.com:8443/x', 'file:///etc/passwd']) { const { u, w } = make(); w.to = to; assert.equal((await u.check()).said, 'address'); } });
test('a site that goes back to an older version is refused', async () => { const { u, w } = make(); w.list = list('2.5.0'); await u.check(); w.list = list('2.3.0'); assert.equal((await u.check()).said, 'older'); });
test('no release yet, no internet, no address: nothing breaks', async () => {
  const { u, w } = make(); w.list = ''; assert.equal((await u.check()).said, 'none'); w.offline = true; assert.equal((await u.check()).said, 'offline'); for (const from of [null, {}, { repo: 'x', key: K.pub }, { repo: 'a/b/../c', key: K.pub }, { repo: 'a/b', key: '' }]) assert.equal(make({ from }).u.can, false); assert.equal(make({ kind: '' }).u.can, false);
  fs.writeFileSync(path.join(w.dir, 'state.json'), '{"ready":{"version":"../../x"},"auto":1'); assert.equal(make({ dir: w.dir }).u.about().ready, '');
});
test('how this copy was installed', () => {
  const k = (o) => kindOf({ packed: true, env: {}, exists: () => true, ...o }); assert.equal(k({ platform: 'win32', exe: 'C:/x/Ruznoma.exe' }), 'win'); const app = '/Applications/Ruznoma.app/Contents/MacOS/Ruznoma'; assert.equal(k({ platform: 'darwin', arch: 'arm64', exe: app }), 'macArm'); assert.equal(k({ platform: 'darwin', arch: 'x64', exe: app }), 'macIntel'); for (const exe of ['/private/var/folders/x/AppTranslocation/y/d/Ruznoma.app/Contents/MacOS/Ruznoma', '/Volumes/Ruznoma/Ruznoma.app/Contents/MacOS/Ruznoma', '/usr/bin/x']) assert.equal(k({ platform: 'darwin', arch: 'arm64', exe }), ''); assert.equal(k({ platform: 'win32', exists: () => false }), ''); assert.equal(k({ platform: 'linux', env: { APPIMAGE: '/a' } }), 'appimage'); assert.equal(k({ platform: 'linux', exe: '/opt/Ruznoma/ruznoma' }), 'deb'); assert.equal(k({ platform: 'linux', exe: '/home/x/ruznoma' }), ''); assert.equal(k({ packed: false }), '');
});
test('the AppImage is swapped whole, and a folder without permission is said', { skip: process.platform === 'win32' }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ai-')), to = path.join(d, 'My Ruznoma.AppImage'), f = path.join(d, 'new'); fs.writeFileSync(to, 'old'); fs.writeFileSync(f, 'new'); const did = [], go = installer({ leave: () => did.push('leave'), again: (p) => did.push(p), env: { APPIMAGE: to } });
  await go('appimage', f, ''); assert.equal(fs.readFileSync(to, 'utf8'), 'new'); assert.ok(fs.statSync(to).mode & 0o100); assert.deepEqual(did, [to, 'leave']); assert.deepEqual(fs.readdirSync(d).sort(), ['My Ruznoma.AppImage', 'new']);
  await assert.rejects(installer({ leave() { did.push('no'); }, again() {}, env: { APPIMAGE: '/proc/nothing/x' } })('appimage', f, '')); assert.ok(!did.includes('no'));
});
test('on a Mac the program is swapped as a whole, and the old one stays when the new one is bad', { skip: process.platform === 'win32' }, async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'mac-')), app = path.join(d, 'My Ruznoma.app'), exe = path.join(app, 'Contents/MacOS/Ruznoma'), put = (v) => { fs.mkdirSync(path.dirname(exe), { recursive: true }); fs.writeFileSync(exe, v); }, now = () => fs.readFileSync(exe, 'utf8'), did = []; put('old');
  const go = (o = {}) => installer({ exe, leave: () => did.push('leave'), again: (p) => did.push(p), run: (cmd, a, _o, f) => { if (cmd.endsWith('ditto')) { if (o.unzip) return f(new Error('x')); for (const n of o.names || ['Ruznoma.app']) { fs.mkdirSync(path.join(a[3], n, 'Contents/MacOS'), { recursive: true }); fs.writeFileSync(path.join(a[3], n, 'Contents/MacOS/Ruznoma'), 'new'); } return f(null); } return f(o.sign ? new Error('bad') : null); } })('macArm', 'x.zip', '');
  for (const o of [{ unzip: 1 }, { sign: 1 }, { names: [] }, { names: ['a.app', 'b.app'] }]) { await code(() => go(o), 'install'); assert.equal(now(), 'old'); assert.deepEqual(fs.readdirSync(d), ['My Ruznoma.app']); } assert.deepEqual(did, []);
  await go(); assert.equal(now(), 'new'); assert.deepEqual(did, [exe, 'leave']); assert.deepEqual(fs.readdirSync(d), ['My Ruznoma.app']);
});
test('the administrator’s part checks the sum of its own copy', { skip: process.platform !== 'linux' }, async () => {
  const { AS_ADMIN } = require('../src/install'), { spawnSync } = require('node:child_process'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'deb-')), f = path.join(d, 'a b.deb'); fs.writeFileSync(f, 'pack'); fs.writeFileSync(path.join(d, 'dpkg'), `#!/bin/sh\ncat "$2" > "${d}/did"\n`, { mode: 0o755 });
  const run = (s) => spawnSync('/bin/sh', ['-c', AS_ADMIN, 'sh', f, s], { env: { PATH: d + ':/usr/bin:/bin' } }).status; assert.notEqual(run(sha(Buffer.from('other'))), 0); assert.ok(!fs.existsSync(path.join(d, 'did'))); assert.equal(run(sha(Buffer.from('pack'))), 0); assert.equal(fs.readFileSync(path.join(d, 'did'), 'utf8'), 'pack');
});
test('on Windows the installer runs without questions, and the program ends only after it has started', async () => {
  const { EventEmitter } = require('node:events'), did = []; const go = installer({ leave: () => did.push('leave'), again: () => {}, start: (f, a, o) => { did.push([f, a, o.detached]); const p = new EventEmitter(); p.unref = () => {}; setImmediate(() => p.emit('spawn')); return p; } }); await go('win', 'C:/u.exe', ''); assert.deepEqual(did, [['C:/u.exe', ['/S', '--updated', '--force-run'], true], 'leave']);
  const bad = installer({ leave: () => did.push('no'), again() {}, start: () => { const p = new EventEmitter(); setImmediate(() => p.emit('error', Object.assign(new Error(), { code: 'EACCES' }))); return p; } }); await code(() => bad('win', 'x', ''), 'denied'); assert.ok(!did.includes('no'));
});
test('a release reaches the copies one after another; a click, or an urgent one, does not wait', async () => {
  const T = 1.8e12, at = (h) => new Date(T - h * 36e5).toISOString(), one = async (h, turn, more = {}, alone = true) => { const { u, w } = make(); u.state.turn = turn; w.list = list('2.2.0', BIG, { made: at(h), ...more }); return (await u.check(alone)).said; };
  assert.equal(await one(1, 0.5), 'soon'); assert.equal(await one(25, 0.5), 'ready'); assert.equal(await one(1, 0), 'ready'); assert.equal(await one(49, 0.999), 'ready'); assert.equal(await one(1, 0.9, { urgent: true }), 'ready'); assert.equal(await one(1, 0.9, {}, false), 'ready');
  const { u, w } = make(), t = u.state.turn; u.save({}); assert.equal(make({ dir: w.dir }).u.state.turn, t, 'the turn stays the same after a restart');
});
