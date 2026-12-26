'use strict';
/* Read-only facts about the computer, for the diagnostics tool. No commands are run and nothing is changed;
   only the standard library is read. CPU use is the share of busy time between two calls. */
const os = require('node:os');
const fs = require('node:fs');

let prev = null;
const cpuBusy = () => os.cpus().reduce((a, c) => { for (const k in c.times) a[k === 'idle' ? 'idle' : 'busy'] = (a[k === 'idle' ? 'idle' : 'busy'] || 0) + c.times[k]; return a; }, {});

const disk = (dir) => { try { const s = fs.statfsSync(dir); return { total: s.blocks * s.bsize, free: s.bavail * s.bsize }; } catch { return null; } };

const diag = (dataDir, version) => {
  const now = cpuBusy();
  let cpu = null;
  if (prev) { const b = now.busy - prev.busy, i = now.idle - prev.idle; if (b + i > 0) cpu = Math.max(0, Math.min(100, Math.round((b / (b + i)) * 100))); }
  prev = now;
  const cpus = os.cpus();
  return {
    app: version,
    electron: process.versions.electron,
    chrome: process.versions.chrome,
    node: process.versions.node,
    platform: process.platform,
    arch: process.arch,
    release: os.release(),
    cores: cpus.length,
    model: (cpus[0]?.model || '').replace(/\s+/g, ' ').trim().slice(0, 60),
    cpu,
    load: os.loadavg()[0],
    memTotal: os.totalmem(),
    memFree: os.freemem(),
    procMem: process.memoryUsage().rss,
    uptime: Math.round(os.uptime()),
    appUptime: Math.round(process.uptime()),
    disk: disk(dataDir),
  };
};

module.exports = { diag };
