'use strict';
/* All cryptography of the program, built on node:crypto.
   Password to key: scrypt with 128 MB of memory. Data: AES-256-GCM, a new random nonce for every write,
   and a label bound to each piece, so one encrypted piece cannot be put in the place of another. */
const crypto = require('node:crypto');

const COST = { N: 2 ** 17, r: 8, p: 1 };
const MAX_COST = 2 ** 20;
const random = (n) => crypto.randomBytes(n);
const wipe = (...bufs) => bufs.forEach((b) => Buffer.isBuffer(b) && b.fill(0));
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const sha256 = (x) => crypto.createHash('sha256').update(x).digest();

// the same password typed on another keyboard or system gives the same bytes
const normal = (password) => Buffer.from(String(password).normalize('NFKC'), 'utf8');

const stretch = (password, salt, { N, r, p } = COST) => new Promise((resolve, reject) => {
  // the numbers come from a file on the disk: refuse ones that would weaken the key or eat all memory
  if (![N, r, p].every(Number.isInteger) || N < 1024 || N > MAX_COST || N & (N - 1) || r !== 8 || p < 1 || p > 4) { reject(new Error('bad cost')); return; }
  crypto.scrypt(normal(password), salt, 32, { N, r, p, maxmem: 160 * N * r }, (e, k) => (e ? reject(e) : resolve(k)));
});
const derive = (key, label, salt = Buffer.alloc(0)) => Buffer.from(crypto.hkdfSync('sha256', key, salt, 'ruznoma/' + label, 32));

const seal = (key, data, label) => {
  const iv = random(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  c.setAAD(Buffer.from('ruznoma/1/' + label));
  const body = Buffer.concat([c.update(Buffer.isBuffer(data) ? data : Buffer.from(data, 'utf8')), c.final()]);
  return Buffer.concat([Buffer.from([1]), iv, c.getAuthTag(), body]);
};
// throws when the key, the label or a single byte is not right
const unseal = (key, box, label) => {
  const b = Buffer.isBuffer(box) ? box : Buffer.from(String(box), 'base64');
  if (b.length < 29 || b[0] !== 1) throw new Error('not an encrypted piece');
  const d = crypto.createDecipheriv('aes-256-gcm', key, b.subarray(1, 13), { authTagLength: 16 });
  d.setAAD(Buffer.from('ruznoma/1/' + label));
  d.setAuthTag(b.subarray(13, 29));
  return Buffer.concat([d.update(b.subarray(29)), d.final()]);
};

/* ---------- one-time codes, RFC 4226 and RFC 6238 ---------- */
const B32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const to32 = (buf) => { let bits = 0, v = 0, out = ''; for (const b of buf) { v = (v << 8) | b; bits += 8; while (bits >= 5) { out += B32[(v >>> (bits - 5)) & 31]; bits -= 5; } v &= 255; } return bits ? out + B32[(v << (5 - bits)) & 31] : out; };
const from32 = (s) => { const t = String(s).toUpperCase().replace(/[\s=-]/g, ''); if (!t || /[^A-Z2-7]/.test(t)) return null; let bits = 0, v = 0; const out = []; for (const c of t) { v = (v << 5) | B32.indexOf(c); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } v &= 255; } return Buffer.from(out); };
const hotp = (secret, counter, { digits = 6, algo = 'sha1' } = {}) => {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(counter));
  const h = crypto.createHmac(algo, secret).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 10 ** digits).padStart(digits, '0');
};
const totp = (secret, ms = Date.now(), o = {}) => hotp(secret, Math.floor(ms / 1000 / (o.period || 30)), o);
// the counter a code belongs to, one step early or late, or -1. A step at or before `last` was used already.
const checkTotp = (secret, code, ms, last = -1) => {
  const t = String(code).replace(/\s/g, ''), now = Math.floor(ms / 30000);
  let hit = -1;
  if (!/^\d{6}$/.test(t)) return hit;
  for (const c of [now - 1, now, now + 1]) if (same(hotp(secret, c), t) && c > last) hit = c;
  return hit;
};

// even odds for every value, no remainder bias
const below = (n) => crypto.randomInt(n);

module.exports = { COST, random, wipe, same, sha256, stretch, derive, seal, unseal, to32, from32, hotp, totp, checkTotp, below };
