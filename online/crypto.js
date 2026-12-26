'use strict';
/* The part of node:crypto that the program uses, on top of @noble/ciphers and @noble/hashes. The same input gives the same bytes
   as in the desktop program; test/online.test.js compares the two. */
const { Buffer } = require('buffer');
const { gcm } = require('@noble/ciphers/aes.js'), { scryptAsync } = require('@noble/hashes/scrypt.js'), { hkdf } = require('@noble/hashes/hkdf.js'), { hmac } = require('@noble/hashes/hmac.js');
const { sha256, sha512 } = require('@noble/hashes/sha2.js'), { sha1 } = require('@noble/hashes/legacy.js');
const ALGO = { sha1, sha256, sha512 }, raw = (x) => (typeof x === 'string' ? Uint8Array.from(Buffer.from(x, 'utf8')) : Uint8Array.from(x)), join = (l) => Uint8Array.from(Buffer.concat(l.map((x) => Buffer.from(x))));
const out = (b, e) => { const r = Buffer.from(b); return e ? r.toString(e) : r; }, piece = (x, e) => (typeof x === 'string' ? Buffer.from(x, e || 'utf8') : x);
const randomBytes = (n) => { const b = Buffer.alloc(n); for (let i = 0; i < n; i += 65536) globalThis.crypto.getRandomValues(b.subarray(i, i + 65536)); return b; };
const randomInt = (a, b) => { const lo = b === undefined ? 0 : a, n = (b === undefined ? a : b) - lo, top = Math.floor(2 ** 48 / n) * n; for (;;) { const x = randomBytes(6).readUIntBE(0, 6); if (x < top) return lo + (x % n); } };
const runner = (h) => { const o = { update: (x, e) => { h.update(raw(piece(x, e))); return o; }, digest: (e) => out(h.digest(), e) }; return o; };
const algo = (n) => { if (!Object.hasOwn(ALGO, n)) throw new Error('unknown hash'); return ALGO[n]; };
module.exports = {
  randomBytes, randomInt, randomUUID: () => globalThis.crypto.randomUUID(),
  timingSafeEqual: (a, b) => { if (a.length !== b.length) throw new RangeError('length'); let d = 0; for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i]; return d === 0; },
  createHash: (n) => runner(algo(n).create()), createHmac: (n, k) => runner(hmac.create(algo(n), raw(k))),
  hkdfSync: (n, key, salt, info, len) => Uint8Array.from(hkdf(algo(n), raw(key), raw(salt), raw(info), len)).buffer,
  scrypt: (pw, salt, len, { N, r, p, maxmem }, cb) => { scryptAsync(raw(pw), raw(salt), { N, r, p, dkLen: len, maxmem: maxmem + 1024 }).then((k) => cb(null, Buffer.from(k)), cb); },
  createCipheriv(_n, key, iv) { const parts = []; let aad, tag; return { setAAD(x) { aad = raw(x); }, update(x) { parts.push(x); return Buffer.alloc(0); }, final() { const c = gcm(raw(key), raw(iv), aad).encrypt(join(parts)); tag = Buffer.from(c.slice(-16)); return Buffer.from(c.subarray(0, -16)); }, getAuthTag: () => tag }; },
  createDecipheriv(_n, key, iv) { const parts = []; let aad, tag; return { setAAD(x) { aad = raw(x); }, setAuthTag(x) { if (x.length !== 16) throw new Error('tag'); tag = x; }, update(x) { parts.push(x); return Buffer.alloc(0); }, final: () => Buffer.from(gcm(raw(key), raw(iv), aad).decrypt(join([...parts, tag]))) }; },
};
