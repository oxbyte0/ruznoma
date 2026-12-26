'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { find } = require('../src/page');
const { quote } = require('../src/autostart');

const root = path.resolve(__dirname, '../web');
test('only the page\'s own files are served', () => {
  assert.equal(find(root, 'app://ruznoma/index.html').file, path.join(root, 'index.html'));
  assert.equal(find(root, 'app://ruznoma/').type, 'text/html; charset=utf-8');
  for (const u of ['app://other/index.html', 'https://ruznoma/index.html', 'app://ruznoma/..%2f..%2fpackage.json', 'app://ruznoma/%2e%2e/src/main.js', 'app://ruznoma/x%00.js', 'app://ruznoma/%zz', 'app://ruznoma/a.exe']) { const f = find(root, u); assert.ok(!f || f.file.startsWith(root + path.sep), u); }
  assert.equal(find(root, 'app://ruznoma/..%2f..%2fpackage.json'), null);
});
test('a start command with spaces and signs stays one word', () => assert.equal(quote('/home/a b/$x%".AppImage'), '"/home/a b/\\\\$x%%\\\\".AppImage"'));
test('job sites are asked only for the words of the professions on the page', () => {
  const { PROFS, SOURCES, TOPICS } = require('../web/js/topics'), { JOBS, SOURCES: S } = require('../src/sources');
  assert.deepEqual([...new Set(Object.values(PROFS).map((p) => p[3]))].sort(), [...JOBS].sort());
  assert.equal(S.himalayas.url({ q: 'anything else' }), null); assert.equal(S.jobicy.url({}), null);
  for (const [id, , lang, topics, feed, site] of SOURCES) { assert.match(id, /^[a-z0-9]+$/); assert.ok(['en', 'ru', 'tg'].includes(lang)); assert.ok(topics.length && topics.every((t) => Object.hasOwn(TOPICS, t)), id); assert.equal(new URL(feed).protocol, 'https:'); assert.equal(new URL(site).protocol, 'https:'); }
  assert.equal(new Set(SOURCES.map((s) => s[0])).size, SOURCES.length);
});
