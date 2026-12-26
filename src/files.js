'use strict';
/* Pictures and other files of notes. Each is one encrypted file, named by the SHA-256 of its content under a key of the account,
   so the same picture is kept once and its name says nothing about it. A file never changes after it was written, which makes
   copying to a backup or a synced folder safe at any moment. */
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ID = /^[a-f0-9]{64}$/;
const MAX = 200e6;
const fail = (code) => Object.assign(new Error(code), { code });

class Files {
  constructor(dir, { key, seal, unseal }) { Object.assign(this, { dir, key, seal, unseal }); fs.mkdirSync(dir, { recursive: true, mode: 0o700 }); for (const f of fs.readdirSync(dir)) if (f.endsWith('.tmp')) fs.rmSync(path.join(dir, f), { force: true }); }
  at(id) { if (!ID.test(id)) throw fail('gone'); return path.join(this.dir, id); }
  async put(bytes) {
    const b = Buffer.from(bytes.buffer ?? bytes, bytes.byteOffset ?? 0, bytes.byteLength); if (!b.length) throw fail('empty'); if (b.length > MAX) throw fail('tooBig');
    const id = crypto.createHmac('sha256', this.key).update(b).digest('hex'), to = this.at(id);
    if (!fs.existsSync(to)) { const tmp = to + '.tmp'; try { await fs.promises.writeFile(tmp, this.seal(b), { mode: 0o600 }); await fs.promises.rename(tmp, to); } catch (e) { await fs.promises.rm(tmp, { force: true }).catch(() => {}); throw e; } }
    return { id, size: b.length };
  }
  async get(id) { let b; try { b = await fs.promises.readFile(this.at(id)); } catch { throw fail('gone'); } return this.unseal(b); }
  list() { return fs.readdirSync(this.dir).filter((f) => ID.test(f)); }
  // removes what no note names any more; a file has to be unused for a day, so an undone change finds it again
  clean(used, now = Date.now()) { const keep = new Set(used); let n = 0; for (const id of this.list()) if (!keep.has(id) && now - fs.statSync(this.at(id)).mtimeMs > 864e5) { fs.rmSync(this.at(id), { force: true }); n++; } return n; }
}
// copies the files that the other folder does not have; they are encrypted already
const copyMissing = (from, to) => { let l; try { l = fs.readdirSync(from).filter((f) => ID.test(f)); } catch { return 0; } if (!l.length) return 0; fs.mkdirSync(to, { recursive: true, mode: 0o700 }); const have = new Set(fs.readdirSync(to)); let n = 0; for (const f of l) if (!have.has(f)) { const tmp = path.join(to, f + '.tmp'); fs.copyFileSync(path.join(from, f), tmp); fs.renameSync(tmp, path.join(to, f)); n++; } return n; };

module.exports = { Files, copyMissing, ID, MAX };
