'use strict';
/* How hard a password is to guess (zxcvbn: common passwords, names, dates, keyboard patterns), and making new ones. */
const { below } = require('./crypto');

let judge = null;
const score = (password, hints = []) => {
  const p = String(password); if (!p) return { score: 0, guesses: 0 };
  judge ??= require('./lib/zxcvbn');
  const r = judge(p.slice(0, 72), hints.filter(Boolean));           // longer input makes the check slow and changes nothing
  return { score: r.score, guesses: Math.round(r.guesses_log10 * 10) / 10 };
};

const SETS = { lower: 'abcdefghijkmnopqrstuvwxyz', upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ', digits: '23456789', symbols: '!@#$%&*+-=?._' };
const ALL = { lower: 'abcdefghijklmnopqrstuvwxyz', upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', symbols: '!@#$%^&*()+-=?._~' };
const clamp = (x, a, b, d) => (Number.isInteger(x) ? Math.min(b, Math.max(a, x)) : d);
const make = (o = {}) => {
  if (o.kind === 'words') {
    const W = require('./lib/words.json'), n = clamp(o.words, 3, 12, 5), sep = ['-', '.', '_', ' ', ','].includes(o.sep) ? o.sep : '-';
    const w = Array.from({ length: n }, () => W[below(W.length)]).map((x) => (o.caps ? x[0].toUpperCase() + x.slice(1) : x));
    if (o.digit) { const i = below(n); w[i] += below(10); }
    return { value: w.join(sep), bits: Math.floor(n * Math.log2(W.length) + (o.digit ? Math.log2(10 * n) : 0)) };
  }
  if (o.kind === 'pin') { const n = clamp(o.length, 4, 12, 6); return { value: Array.from({ length: n }, () => below(10)).join(''), bits: Math.floor(n * Math.log2(10)) }; }
  const src = o.similar ? ALL : SETS, sets = ['lower', 'upper', 'digits', 'symbols'].filter((k) => o[k] !== false).map((k) => src[k]); if (!sets.length) sets.push(src.lower);
  const n = Math.max(sets.length, clamp(o.length, 8, 128, 20)), every = sets.join('');
  // drawn again until every chosen kind is present, so no place in the password is special
  for (;;) { const v = Array.from({ length: n }, () => every[below(every.length)]).join(''); if (sets.every((s) => [...v].some((c) => s.includes(c)))) return { value: v, bits: Math.floor(n * Math.log2(every.length)) }; }
};

module.exports = { score, make };
