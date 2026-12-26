'use strict';
/* Drawing on computers with no graphics card, an old one or a broken driver.
   The choice of the person is kept beside the program's data. Without a choice the program draws with the card, notices when that
   fails (the graphics process dies twice in ten minutes, or the last two starts never got to a drawn window) and then draws with
   the processor. A "weak" computer also gets the light look: no motion, no blur, no shadows. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const MODES = ['auto', 'card', 'cpu'], TEN = 6e5;
class Graphics {
  constructor(dir, { log = () => {}, now = Date.now, cores = os.cpus().length, memory = os.totalmem() } = {}) {
    Object.assign(this, { file: path.join(dir, 'graphics.json'), log, now, cores, memory, falls: [] }); let j = {}; try { j = JSON.parse(fs.readFileSync(this.file, 'utf8')) || {}; } catch { /* the first start */ }
    this.mode = MODES.includes(j.mode) ? j.mode : 'auto'; this.failed = j.failed === true; this.starts = Number.isInteger(j.starts) ? j.starts : 0;
  }
  save() { try { fs.mkdirSync(path.dirname(this.file), { recursive: true, mode: 0o700 }); fs.writeFileSync(this.file + '.tmp', JSON.stringify({ mode: this.mode, failed: this.failed, starts: this.starts }), { mode: 0o600 }); fs.renameSync(this.file + '.tmp', this.file); } catch (e) { this.log('graphics: ' + e.message); } }
  // before the engine starts: true when it has to draw with the processor
  begin() { if (this.starts >= 2 && !this.failed) { this.failed = true; this.log('graphics: two starts without a window, the processor draws now'); } this.starts++; this.save(); this.soft = this.mode === 'cpu' || (this.mode === 'auto' && this.failed); return this.soft; }
  drawn() { if (this.starts) { this.starts = 0; this.save(); } }
  // the graphics process died; true when the program should start again and draw with the processor
  fell() { const t = this.now(); this.falls = this.falls.filter((x) => t - x < TEN).concat(t); if (this.soft || this.mode !== 'auto' || this.falls.length < 2) return false; this.failed = true; this.save(); return true; }
  set(mode) { if (!MODES.includes(mode)) throw new Error('unknown mode'); const was = this.soft; this.mode = mode; if (mode !== 'cpu') this.failed = false; this.save(); return { ...this.about(), again: was !== (mode === 'cpu') }; }
  weak() { return this.soft || this.none === true || this.cores <= 2 || this.memory < 4.5e9; }
  about() { return { mode: this.mode, soft: this.soft === true, weak: this.weak() }; }
}
module.exports = { Graphics, MODES };
