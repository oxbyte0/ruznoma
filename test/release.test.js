'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { next, repoOf, sign, publicOf } = require('../scripts/release');
const { FILES, open } = require('../src/update');

test('the next version', () => { assert.equal(next('2.9.9', 'patch'), '2.9.10'); assert.equal(next('2.9.9', 'minor'), '2.10.0'); assert.equal(next('2.9.9', 'major'), '3.0.0'); assert.equal(next('2.9.9', '4.0.1'), '4.0.1'); assert.equal(next('2.9.9', 'x'), ''); });
test('the repository is read from its address', () => { for (const u of ['https://github.com/a/ruznoma.git', 'git@github.com:a/ruznoma.git', 'https://github.com/a/ruznoma']) assert.equal(repoOf(u), 'a/ruznoma'); assert.equal(repoOf('https://gitlab.com/a/b'), ''); });
test('the release job signs what an installed copy accepts, and stops with a wrong key or a missing file', async () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 're-')), k = crypto.generateKeyPairSync('ed25519').privateKey, key = k.export({ type: 'pkcs8', format: 'der' }).toString('base64'), info = { version: '9.8.7', update: { key: publicOf(k) } };
  await assert.rejects(sign(d, { key, info }), /missing/); for (const f of Object.values(FILES)) fs.writeFileSync(path.join(d, f), f); await sign(d, { key, info });
  const m = open(fs.readFileSync(path.join(d, 'update.json'), 'utf8'), info.update.key); assert.equal(m.version, '9.8.7'); assert.equal(Object.keys(m.files).length, 5); assert.match(fs.readFileSync(path.join(d, 'SHA256SUMS.txt'), 'utf8'), /update\.json/);
  const other = crypto.generateKeyPairSync('ed25519').privateKey.export({ type: 'pkcs8', format: 'der' }).toString('base64'); await assert.rejects(sign(d, { key: other, info }), /does not belong/); await assert.rejects(sign(d, { key: '', info }), /UPDATE_KEY is missing/);
});
test('a project without a key gets checksums and no update list', async () => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 're-')); for (const f of Object.values(FILES)) fs.writeFileSync(path.join(d, f), f); await sign(d, { key: '', info: { version: '9.8.7', update: { repo: '', key: '' } } }); assert.ok(!fs.existsSync(path.join(d, 'update.json'))); assert.equal(fs.readFileSync(path.join(d, 'SHA256SUMS.txt'), 'utf8').trim().split('\n').length, 5); });
test('the private key is not in the project', (t) => { if (!fs.existsSync(path.join(__dirname, '../.git'))) return t.skip('not a git folder'); const root = path.join(__dirname, '..'); for (const f of require('node:child_process').execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).trim().split('\n')) if (fs.statSync(path.join(root, f), { throwIfNoEntry: false })?.isFile() && fs.statSync(path.join(root, f)).size < 2e6) assert.ok(!fs.readFileSync(path.join(root, f)).includes('MC4CAQAw' + 'BQYDK2Vw'), f); return undefined; });
