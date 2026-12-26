'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { Power, TIMES, LONGEST } = require('../src/power');

const make = () => {
  const w = { t: 1e12, on: true, busy: false, bat: false, due: Infinity, did: [], at: 0, beats: 0, f: null };
  const p = new Power({ now: () => w.t, set: (f, ms) => { w.f = f; w.at = w.t + ms; return 1; }, clear: () => { w.f = null; }, visible: () => w.on, busy: () => w.busy, battery: () => w.bat, close: () => w.did.push('close'), open: () => w.did.push('open'), tell: (m) => { w.mood = m; }, due: () => w.due, run: () => { w.beats++; if (w.due <= w.t) w.due = Infinity; } });
  p.start(); return { p, w, go: (ms) => { const end = w.t + ms; while (w.f && w.at <= end) { w.t = w.at; w.f(); } w.t = end; } };
};
test('hidden and unused, the page is closed; opened again at once when it is wanted', () => { const { p, w, go } = make(); go(36e5); assert.deepEqual(w.did, []); w.on = false; p.look(); assert.deepEqual(w.mood, { hidden: true, battery: false }); go(TIMES.ac.sleep + LONGEST); assert.deepEqual(w.did, ['close']); w.on = true; p.look(); assert.deepEqual(w.did, ['close', 'open']); assert.equal(p.state, 'awake'); });
test('never while a form, a timer or sound is in use', () => { const { p, w, go } = make(); w.busy = true; w.on = false; p.look(); go(5 * 36e5); assert.deepEqual(w.did, []); w.busy = false; go(5 * 6e4); assert.deepEqual(w.did, ['close']); });
test('it comes back for a moment every hour, less often on battery', () => { for (const bat of [false, true]) { const { p, w, go } = make(); w.bat = bat; w.on = false; p.look(); go(24 * 36e5); const n = w.did.filter((x) => x === 'open').length; assert.ok(bat ? n >= 7 && n <= 8 : n >= 22 && n <= 24, String(n)); assert.ok(Math.abs(w.did.filter((x) => x === 'close').length - n) <= 1); } });
test('the clock wakes for what is due, and otherwise twice a minute', () => { const { w, go } = make(); go(0); w.beats = 0; go(6e5); assert.equal(w.beats, 20); const at = w.t + 7000; w.due = at; w.f(); let hit = 0; const run = w.beats; go(6900); assert.ok(w.due === at); go(200); assert.equal(w.due, Infinity); assert.ok(w.beats - run <= 2, String(hit)); });
