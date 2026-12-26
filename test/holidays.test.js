'use strict';
const test = require('node:test'), assert = require('node:assert'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const load = (zone, li = 0) => { const c = vm.createContext({ city: () => ({ zone }), LI: li }); vm.runInContext(fs.readFileSync(path.join(__dirname, '../web/js/holidays.js'), 'utf8') + ';globalThis.H=HOLIDAYS', c); return c.H; };
test('holidays and money follow the country of the city', () => {
  const tj = load('Asia/Dushanbe', 2), uz = load('Asia/Samarkand', 1); assert.equal(tj.of('2027-03-24'), 'Наврӯз'); assert.equal(tj.of('2027-06-27'), 'Рӯзи Ваҳдати миллӣ'); assert.equal(tj.of('2027-06-28'), ''); assert.equal(uz.of('2027-09-01'), 'День независимости'); assert.equal(uz.of('2027-09-09'), '');
  assert.deepEqual([tj, uz, load('Asia/Almaty'), load('Asia/Bishkek'), load('Asia/Ashgabat'), load('Europe/Paris'), load('constructor')].map((h) => h.money()), ['TJS', 'UZS', 'KZT', 'KGS', 'TMT', 'USD', 'USD']); assert.equal(load('Europe/Paris').of('2027-01-01'), '');
});
test('every date is real and every name has three languages', () => { const h = load('Asia/Dushanbe'); for (const l of Object.values(h.T)) for (const [d, k] of Object.entries(l)) { const x = new Date(`2027-${d.slice(0, 2)}-${d.slice(2)}T00:00:00Z`); assert.equal(x.toISOString().slice(5, 10).replace('-', ''), d); assert.equal(h.N[k].split(' | ').length, 3); } });
