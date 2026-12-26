'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const dir = path.join(__dirname, '../web/js'), file = (f) => fs.readFileSync(path.join(dir, f), 'utf8'), files = fs.readdirSync(dir).filter((f) => f.endsWith('.js'));
const box = { document: { documentElement: {}, querySelectorAll: () => [] }, navigator: {} }; vm.createContext(box); vm.runInContext(['lang.js', 'words.js', 'words-more.js', 'words-alerts.js', 'words-notes.js'].map(file).join('\n') + ';globalThis.C_=COLS;globalThis.N_=COUNT', box);
const words = box.C_, code = files.filter((f) => f !== 'gate.js').map((f) => [f, file(f)]), html = fs.readFileSync(path.join(__dirname, '../web/index.html'), 'utf8');

test('every text exists in three languages', () => { for (const [k, v] of Object.entries(words)) { assert.equal(v.length, 3, k); for (const x of v) assert.ok(x.trim(), k); } for (const [k, v] of Object.entries(box.N_)) assert.equal(v.length, 3, k); });
test('every text the page asks for exists', () => {
  const miss = new Set(); for (const [f, s] of code) for (const m of s.matchAll(/(?<![\w.])L\('([\w-]+)'(?! \+)/g)) if (!Object.hasOwn(words, m[1])) miss.add(f + ': ' + m[1]); for (const m of html.matchAll(/data-l[apt]?="([\w-]+)"/g)) if (!Object.hasOwn(words, m[1])) miss.add('index.html: ' + m[1]);
  for (const [f, s] of code) for (const m of s.matchAll(/(?<![\w.])N\('(\w+)'/g)) if (!Object.hasOwn(box.N_, m[1])) miss.add(f + ' N: ' + m[1]); assert.deepEqual([...miss], []);
});
test('names in braces are the same in the three languages', () => { const bad = []; for (const [k, v] of Object.entries(words)) { const l = v.map((x) => [...new Set([...x.matchAll(/(?<!\{)\{(\w+)\}/g)].map((m) => m[1]))].sort().join()); if (l[0] !== l[1] || l[1] !== l[2]) bad.push(`${k}: ${l.join(' | ')}`); } assert.deepEqual(bad, []); });
test('no scolding and no advertising words', () => { const bad = /\b(streak|lost your|you failed|don't break|seamless|powerful|unlock(s|ed)? your|elevate|revolutionary|smart|effortless)\b/i; for (const [k, v] of Object.entries(words)) assert.ok(!bad.test(v[0]), `${k}: ${v[0]}`); });
test('the page has no script inside its text and asks for no outside address', () => { assert.ok(!/ on\w+="/.test(html)); for (const m of html.matchAll(/(?:src|href)="([^"]+)"/g)) assert.ok(!/^(https?:)?\/\//.test(m[1]), m[1]); });
