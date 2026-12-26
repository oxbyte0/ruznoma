'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const H = require('../web/js/hifz-plan'), C = require('../web/js/closest'), T = require('../web/js/translit');
const box = {}; vm.createContext(box); vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/lib/fsrs.js'), 'utf8') + ';globalThis.F=FSRS', box); const F = box.F;
const q = JSON.parse(fs.readFileSync(path.join(__dirname, '../web/data/quran.json'), 'utf8')), close = JSON.parse(fs.readFileSync(path.join(__dirname, '../web/data/similar.json'), 'utf8'));
const DAY = 864e5, T0 = Date.UTC(2026, 11, 25, 4), sched = F.fsrs({ request_retention: 0.9, enable_fuzz: false, maximum_interval: 3650 });
const live = (s) => ({ due: new Date(s.due), stability: s.stability, difficulty: s.difficulty, scheduled_days: s.days, elapsed_days: 0, reps: s.reps, lapses: s.lapses, learning_steps: s.steps, state: s.state, last_review: new Date(s.last) }), flat = (x, born) => ({ due: +x.due, stability: x.stability, difficulty: x.difficulty, reps: x.reps, lapses: x.lapses, state: x.state, steps: x.learning_steps, days: x.scheduled_days, last: +x.last_review, born });
const steps = H.stepsOf(sched, F.createEmptyCard(new Date(T0)), 3, T0), surah = (s) => q[s - 1].map((t, i) => ({ k: `${s}:${i + 1}`, w: C.words(t).length, s: null })), last = () => [114, 113, 112, 111, 110, 109, 108, 107, 106, 105, 104, 103, 102, 101, 100, 99, 98, 97, 96, 95, 94, 93].flatMap(surah);
const answer = (v, t, g) => { const r = sched.next(v.s ? live(v.s) : F.createEmptyCard(new Date(t)), new Date(t), g); v.s = flat(r.card, v.s?.born ?? t); };
// one day: everything that is on is answered, also the verses that come back within the day
const oneDay = (vs, d, limit, grade = () => 3) => { let t = T0 + d * DAY, spent = 0, n = 0; const end = T0 - 4 * 36e5 + (d + 1) * DAY; for (let i = 0; i < 400; i++) { const p = H.today(vs, { limit, spent, now: t, end, sp: null }), v = [...p.old, ...p.recent, ...p.fresh][0]; if (!v) break; spent += v.s ? H.costOld(v.w) : H.costNew(v.w); if (!v.s) n++; answer(v, t, grade(v)); t += 6e4; } return { spent, n }; };

test('the text of the Quran is the one that was checked', () => { assert.equal(q.length, 114); assert.equal(q.flat().length, 6236); assert.equal(crypto.createHash('sha256').update(JSON.stringify(q)).digest('hex'), 'fd19720a6a81d82bbfb3748ca79adc0bdb6b3751bad6b73a9c6cc4504765e003'); });
test('no day is planned over its limit, and new verses wait while old ones do', () => {
  for (let i = 0; i < 300; i++) { const vs = last().slice(0, 20 + (i % 60)).map((v, j) => (((j * 7919 + i * 31) % 10) < 7 ? { ...v, s: { due: T0 - ((j * 13 + i) % 40) * DAY, stability: 1 + (j % 30), difficulty: 5, reps: 3, lapses: 0, state: 2, steps: 0, days: 5, last: T0 - 45 * DAY, born: T0 - (j % 60) * DAY } } : v)), limit = 120 + (i % 20) * 60, p = H.today(vs, { limit, now: T0, end: T0 + DAY, sp: null });
    assert.ok(p.sec <= limit || p.old.length + p.recent.length + p.fresh.length === 1); if (p.later) assert.equal(p.fresh.length, 0); assert.equal(new Set([...p.old, ...p.recent, ...p.fresh].map((v) => v.k)).size, p.old.length + p.recent.length + p.fresh.length); }
});
test('a verse longer than the whole day still gets its turn', () => { const p = H.today(surah(2).slice(281, 282), { limit: 300, now: T0, end: T0 + DAY, sp: null }); assert.equal(p.fresh.length, 1); });
test('ten missed days lose nothing: every verse is still there and the load is spread', () => {
  const vs = last(); for (let d = 0; d < 20; d++) oneDay(vs, d, 900); const known = vs.filter((v) => v.s).length; assert.ok(known > 40, String(known));
  let peak = 0; for (let d = 30; d < 45; d++) peak = Math.max(peak, oneDay(vs, d, 900).spent); assert.ok(peak <= 900 + 700, String(peak)); assert.ok(vs.filter((v) => v.s).length >= known); assert.equal(H.today(vs, { limit: 900, now: T0 + 45 * DAY, end: T0 + 45.8 * DAY, sp: null }).later, 0);
});
test('a forgotten verse returns sooner than a known one', () => { const a = { w: 5, s: null }, b = { w: 5, s: null }; for (const [v, g] of [[a, 1], [b, 4]]) { answer(v, T0, 3); answer(v, T0 + DAY, 3); answer(v, T0 + 4 * DAY, g); } assert.ok(a.s.due < b.s.due - DAY); assert.ok(H.gradeOf(4, 1) === 2 && H.gradeOf(1, 3) === 1 && H.gradeOf(4, 0) === 4); });
test('the end date is close to what a person who does every day gets', () => { for (const limit of [600, 900, 1800]) { const vs = last(), f = H.forecast(vs, { limit, now: T0, sp: null, steps }); let d = 0; while (vs.some((v) => !v.s) && d < 400) oneDay(vs, d++, limit); assert.ok(Math.abs(d - f) <= Math.max(3, d * 0.2), `${limit}: said ${f}, took ${d}`); } });
test('the whole Quran is planned in well under a second; more minutes never end later', () => { const all = q.flatMap((_, i) => surah(i + 1)), t = Date.now(), r = [15, 30, 60, 120].map((m) => H.forecast(all, { limit: m * 60, now: T0, sp: null, steps })); assert.ok(Date.now() - t < 1200, `${Date.now() - t} ms`); for (let i = 1; i < r.length; i++) assert.ok((r[i] ?? 9e9) <= (r[i - 1] ?? 9e9), String(r)); assert.ok(r[3] > 300); });
test('the speed follows the person, slowly and within limits', () => { let s = null; for (let i = 0; i < 100; i++) s = H.learn(s, 'n', 100, 200); assert.ok(s.n > 1.8 && s.n <= 4); s = H.learn(s, 'r', 100, 1e9); assert.ok(s.r <= 1.21); for (let i = 0; i < 1000; i++) s = H.learn(s, 'r', 100, 0); assert.ok(s.r >= 0.3); });

test('close verses: every pair points to verses that exist, both ways for the listed ones, never to itself', () => {
  let n = 0; for (const [k, l] of Object.entries(close)) for (const x of l) { const y = x.replace('~', ''); for (const z of [k, y]) { const [s, a] = z.split(':').map(Number); assert.ok(q[s - 1]?.[a - 1], z); } assert.notEqual(k, y); n++; } assert.ok(n > 5000);
  for (const [a, b] of [['2:58', '7:161'], ['55:13', '~55:16'], ['94:5', '~94:6']]) assert.ok(close[a].includes(b), a);
});
test('words that are shown are cut from the text and put together give it back', () => { for (const s of [1, 2, 36, 55, 112]) for (const t of q[s - 1]) assert.equal(C.cut(t).map(C.flat).join(' '), C.words(t).join(' ')); const [x, y] = C.compare(q[1][57], q[6][160]); assert.ok(x.some((z) => !z) && y.some((z) => !z) && x.filter(Boolean).length === y.filter(Boolean).length); });
test('verses in Latin letters', () => {
  const v = (s, a) => T.verse(q[s - 1][a - 1]); assert.equal(v(1, 1), 'Bismi llaahi r-rahmaani r-raheem'); assert.equal(v(1, 7), "Siraata lladheena an'amta 'alayhim ghayri l-maghdoobi 'alayhim walaa d-daalleen"); assert.equal(v(112, 4), 'Walam yakun lahoo kufuwan ahad'); assert.equal(v(108, 1), "Innaa a'taynaaka l-kawthar");
  for (const s of q) for (const t of s) assert.match(T.verse(t), /^[A-Za-z' -]+$/);
});
