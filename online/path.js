'use strict';
/* node:path for addresses with "/". */
const norm = (p) => { const out = []; for (const x of p.split('/')) { if (!x || x === '.') continue; if (x === '..') { if (out.length && out.at(-1) !== '..') out.pop(); else if (p[0] !== '/') out.push(x); } else out.push(x); } return (p[0] === '/' ? '/' : '') + out.join('/') || (p[0] === '/' ? '/' : '.'); };
const isAbsolute = (p) => p[0] === '/', join = (...a) => norm(a.filter(Boolean).join('/')), resolve = (...a) => { let r = ''; for (const x of a) r = isAbsolute(x) ? x : r + '/' + x; return norm(r[0] === '/' ? r : '/' + r); };
const basename = (p, e) => { const b = p.replace(/\/+$/, '').split('/').pop(); return e && b.endsWith(e) ? b.slice(0, -e.length) : b; }, dirname = (p) => { if (/^\/+$/.test(p)) return '/'; const i = p.replace(/\/+$/, '').lastIndexOf('/'); return i < 0 ? '.' : p.slice(0, i) || '/'; }, extname = (p) => /^\.*$/.test(basename(p)) ? '' : /[^/](\.[^./]*)$/.exec(p)?.[1] || '';
const relative = (a, b) => { const x = resolve(a).split('/').filter(Boolean), y = resolve(b).split('/').filter(Boolean); while (x.length && x[0] === y[0]) { x.shift(); y.shift(); } return [...x.map(() => '..'), ...y].join('/'); };
module.exports = { sep: '/', isAbsolute, join, resolve, basename, dirname, extname, relative, normalize: norm, posix: null };
module.exports.posix = module.exports;
