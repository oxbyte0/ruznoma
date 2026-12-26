'use strict';
/* The actions a page may ask the main process for. Only plain data goes through.
   The main process checks for each one which page is asking. */
const { contextBridge, ipcRenderer } = require('electron');

const ask = (name) => (...a) => ipcRenderer.invoke(name, ...a);
if (location.pathname === '/gate.html') contextBridge.exposeInMainWorld('gate', { do: ask('gate-do') });
else {
  contextBridge.exposeInMainWorld('desk', {
    ...Object.fromEntries(['load', 'set', 'forget', 'get', 'save', 'notify', 'tray', 'autostart', 'folder', 'busy', 'diag', 'plan', 'graphics', 'shield', 'full', 'visit', 'gate', 'lock', 'account', 'vault', 'alerts', 'update', 'notes'].map((n) => [n, ask(n)])),
    prefs: ipcRenderer.sendSync('prefs'),
    onGo: (cb) => ipcRenderer.on('tray-go', (_e, where) => cb(String(where))),
    onEvent: (cb) => ipcRenderer.on('event', (_e, what, more) => cb(String(what), more)),
    onVaultLocked: (cb) => ipcRenderer.on('vault-locked', () => cb()),
  });
}
