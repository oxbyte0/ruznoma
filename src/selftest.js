'use strict';
/* Ruznoma --self-test: shows that this copy works on this computer. It uses a folder of its own that is deleted afterwards, never
   the data of a person. The result is one line of JSON and the code 0 or 1, for the release job and for administrators. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const selfTest = async ({ app, BrowserWindow, page, Session, keeper }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ruznoma-test-')), done = {}, step = async (name, f) => { const t = Date.now(); try { await f(); done[name] = Date.now() - t; } catch (e) { done[name] = 'failed: ' + String(e.message).slice(0, 200); } };
  const need = (x, m) => { if (!x) throw new Error(m); };
  try {
    await step('account', async () => {
      const outside = { clip: { read: () => '', write() {} }, idle: () => 0, changed() {}, notify() {}, loader: () => ({ codec: {}, close() {} }), alerts: {} }, pw = 'yellow tractor 58 minaret', make = () => new Session(dir, { outside, keeper });
      const s = make(); await s.create({ name: 'Test', password: pw }); await s.set('lists/tasks/a', { t: 'walnut' }); await s.passwords().save({ title: 'x', password: 'tangerine' }); await s.lock();
      const all = (p) => fs.readdirSync(p, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? all(path.join(p, f.name)) : [fs.readFileSync(path.join(p, f.name))])); need(!Buffer.concat(all(dir)).includes('walnut'), 'an item is readable on the disk');
      const b = make(); await b.signIn(b.accounts.list()[0].id, pw); need(b.items()['lists/tasks/a']?.t === 'walnut' && b.passwords().list().length === 1, 'saved items did not come back'); await b.lock();
    });
    await step('window', async () => {
      const w = new BrowserWindow({ show: false, webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false } });
      try { await w.loadURL(page); await new Promise((r) => { setTimeout(r, 1500); }); const n = await w.webContents.executeJavaScript('[typeof window.gate?.do, typeof require, document.styleSheets.length, !!document.getElementById("step")]'); need(n[0] === 'function' && n[1] === 'undefined' && n[2] > 0 && n[3], 'the first page did not come up: ' + n); } finally { w.destroy(); }
    });
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  const ok = Object.values(done).every(Number.isFinite), line = JSON.stringify({ ok, version: app.getVersion(), electron: process.versions.electron, system: `${process.platform} ${process.arch} ${os.release()}`, ...done });
  return { ok, line };
};

module.exports = { selfTest };
