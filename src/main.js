'use strict';
/* Ruznoma for the desktop. This file owns the window, the tray and the disk; the page itself runs without any
   access to them, except through the actions in preload.js, each of which checks what it is given. */
const { app, BrowserWindow, Menu, Notification, Tray, clipboard, dialog, ipcMain, nativeImage, powerMonitor, protocol, safeStorage, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { diag } = require('./diag');
const { Fetcher } = require('./fetcher');
const { Session } = require('./session');
const { page } = require('./page');
const { autostart } = require('./autostart');
const { tidy } = require('./tidy');
const { Updater } = require('./update');
const policy = require('./policy').read();
const { Power } = require('./power');
const { Graphics } = require('./graphics');
const { selfTest } = require('./selftest');
const { kindOf, installer } = require('./install');
const { request, lookup } = require('./request');
const { send: mail } = require('./smtp');

// Switches that let another program drive the window or read its memory are refused in the packed program. Whoever can start
// programs as this user can still replace the files of the program itself; this only closes the easy way.
const PACKED = __dirname.includes('.asar');
const REFUSED = /^--?(remote-debugging-(port|pipe|address|targets)|remote-allow-origins|inspect(-\w+)*|js-flags|load-extension|disable-extensions-except|user-data-dir|disable-web-security|no-sandbox-and-elevated|renderer-cmd-prefix|utility-cmd-prefix|browser-subprocess-path|proxy-server|proxy-pac-url|host-(resolver-)?rules|ignore-certificate-errors(-\w+)*|ssl-key-log-file|log-net-log|enable-logging)(=|$)/i;
{ const bad = PACKED && process.argv.slice(1).find((x) => REFUSED.test(x)); if (bad) { process.stderr.write(`Ruznoma does not start with ${bad.split('=')[0]}\n`); app.exit(2); process.exit(2); } }

// where the button "Support the project" leads; without an address in package.json there is no button
const donate = (() => { const u = require('../package.json').donate; try { return new URL(u).protocol === 'https:' ? u : ''; } catch { return ''; } })();
const HOME = 'app://ruznoma/index.html';
const GATE = 'app://ruznoma/gate.html';           // signing in; it has none of the person's items and loads none of the program's code
const MAC = process.platform === 'darwin';
const TEST = process.argv.includes('--self-test');
const HIDDEN = process.argv.includes('--hidden');
const DAY = 24 * 36e5;
let win = null;
let tray = null;
let who = null;            // the session: an account, a guest who only looks around, or nobody yet
let gateFor = '';
let updater = null;
let power = null;
let place = '';            // the tab that was open when the page was closed to save memory
const hosts = new Map();   // when each site was last asked
let quitting = false;
let told = false;
let occupied = false;      // the page says it is in use: a form, the focus timer
let started = Date.now();
let falls = [];

/* ---------- a short log, for when something goes wrong ---------- */
const logFile = () => path.join(app.getPath('userData'), 'ruznoma.log');
// one line per event: time, level, and a short message. Over 1 MB the file rolls to .old (so at most two files are kept).
const write = (level, m) => {
  const line = `${new Date().toISOString()} ${level.padEnd(5)} ${tidy(m)}\n`;
  try {
    if (fs.statSync(logFile(), { throwIfNoEntry: false })?.size > 1e6) fs.renameSync(logFile(), logFile() + '.old');
    fs.appendFileSync(logFile(), line, { mode: 0o600 });
  } catch { /* a full or read-only disk must not stop the program */ }
};
const log = (m) => write('info', m);
log.warn = (m) => write('warn', m);
log.error = (m) => write('error', m);
process.on('uncaughtException', (e) => log.error(e.stack || e));
process.on('unhandledRejection', (e) => log.error('rejected: ' + (e?.stack || e)));

if (process.env.RUZNOMA_DATA) app.setPath('userData', path.resolve(process.env.RUZNOMA_DATA));
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, codeCache: true } }]);
app.setAppUserModelId('tj.ruznoma.desktop');
const pictures = new Graphics(app.getPath('userData'), { log: (m) => log(m) });
if (!TEST && pictures.begin()) app.disableHardwareAcceleration();
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (TEST) app.setPath('userData', fs.mkdtempSync(path.join(app.getPath('temp'), 'ruznoma-self-')));
app.enableSandbox();

/* ---------- window ---------- */
const boundsFile = () => path.join(app.getPath('userData'), 'window.json');
const bounds = () => { try { const b = JSON.parse(fs.readFileSync(boundsFile(), 'utf8')); return ['width', 'height'].every((k) => Number.isInteger(b[k]) && b[k] >= 320 && b[k] < 10000) ? { width: b.width, height: b.height, max: b.max === true } : {}; } catch { return {}; } };
const keepBounds = () => { if (!win || win.isDestroyed() || win.isMinimized()) return; try { fs.writeFileSync(boundsFile(), JSON.stringify({ ...win.getNormalBounds(), max: win.isMaximized() })); } catch (e) { log('window size: ' + e.message); } };
const outside = (url) => { let u; try { u = new URL(url); } catch { return; } if (u.protocol === 'https:') shell.openExternal(u.href).catch((e) => log('link: ' + e.message)); };

const show = () => {
  if (!win || win.isDestroyed()) { create(true); power?.look(); return; }
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
};

const mood = () => send('power', power && { ...power.mood(), weak: pictures.weak() });
const create = (visible) => {
  const b = bounds();
  win = new BrowserWindow({
    width: b.width || 1280, height: b.height || 860, minWidth: 340, minHeight: 480, show: false, title: 'Ruznoma', backgroundColor: '#121715',
    icon: path.join(__dirname, '..', 'build', 'icon.png'), autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, spellcheck: false, backgroundThrottling: false, devTools: !app.isPackaged },
  });
  const w = win.webContents;
  win.once('ready-to-show', () => pictures.drawn());
  if (visible) { win.wanted = true; win.once('ready-to-show', () => { if (b.max) win.maximize(); win.show(); }); }
  for (const ev of ['show', 'hide', 'minimize', 'restore']) win.on(ev, () => { win.wanted = false; power?.look(); });
  w.on('did-finish-load', () => mood());
  // closing the window leaves the program in the tray, so reminders keep coming
  win.on('close', (e) => {
    keepBounds();
    if (quitting || !tray) return;
    e.preventDefault();
    win.hide();
    if (!told) { told = true; tell(words.stays); }
  });
  win.on('closed', () => { win = null; });
  w.setWindowOpenHandler(({ url }) => { outside(url); return { action: 'deny' }; });
  w.on('will-navigate', (e, url) => { if (![HOME, GATE].includes(url.split('#')[0])) { e.preventDefault(); outside(url); } });
  w.on('render-process-gone', (_e, d) => {
    if (d.reason === 'clean-exit' || quitting) return;
    log.error('page stopped: ' + d.reason);
    falls = falls.filter((t) => Date.now() - t < 10 * 6e4).concat(Date.now());
    if (falls.length > 5) { log('too many stops, waiting ten minutes'); setTimeout(reload, 10 * 6e4); } else setTimeout(reload, 500 * falls.length);
  });
  let stuck = 0;
  w.on('unresponsive', () => { log('page does not answer'); clearTimeout(stuck); stuck = setTimeout(() => { if (win && !win.isDestroyed()) w.forcefullyCrashRenderer(); }, 30000); });
  w.on('responsive', () => clearTimeout(stuck));
  w.on('did-fail-load', (_e, code, text, url, main) => { if (main && code !== -3) { log.error('load failed: ' + text); setTimeout(reload, 2000); } });
  // errors and warnings from the page itself
  w.on('console-message', (e, level = e.level, message = e.message, line_ = e.lineNumber, src = e.sourceId) => { const n = { warning: 2, error: 3 }[level] ?? level; if (n >= 2) write(n >= 3 ? 'error' : 'warn', `page: ${String(message).slice(0, 400)} (${String(src).split('/').pop()}:${line_})`); });
  w.loadURL(where());
};
const where = () => (who.mode && !gateFor ? HOME + place : GATE + (gateFor ? '#' + gateFor : ''));
const reload = () => { started = Date.now(); occupied = false; if (win && !win.isDestroyed()) win.webContents.loadURL(where()); else if (!quitting && power?.state !== 'asleep') create(false); };
// a page that has run for days starts afresh, but only while hidden, silent and not in use
const refresh = () => { if (Date.now() - started > DAY && win && !win.isDestroyed() && !win.isVisible() && !win.webContents.isCurrentlyAudible() && !occupied) { log('daily fresh start'); reload(); } };

/* ---------- tray and messages ---------- */
let words = { open: 'Open Ruznoma', quit: 'Quit', stays: 'Ruznoma keeps running in the tray and will remind you.', next: '', add: 'Add a task', today: 'Today', prayer: 'Prayer', money: 'Money', news: 'News', focus: 'Focus', vault: 'Passwords', lock: 'Lock' };
let tongue = 'en';
// kept here and not taken from the page, so the page cannot change what the person agrees to
const ASK = { en: ['Send alerts to this address on your own network?', 'Cancel', 'Allow'], ru: ['Отправлять уведомления на этот адрес в вашей сети?', 'Отмена', 'Разрешить'], tg: ['Огоҳиҳо ба ин суроға дар шабакаи шумо фиристода шаванд?', 'Бекор', 'Иҷозат'] };
const text = (x, n) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, n) : '');
const tell = (body) => { if (!Notification.isSupported()) return; const n = new Notification({ title: 'Ruznoma', body, icon: path.join(__dirname, '..', 'build', 'icon.png') }); n.on('click', show); n.show(); };
const send = (what, more) => { if (who?.mode && win && !win.isDestroyed()) win.webContents.send('event', what, more); };
const sendGo = (to) => { show(); if (!who.mode || gateFor || !win) return; const w = win.webContents, go = () => w.send('tray-go', to); if (w.isLoading()) w.once('did-finish-load', go); else go(); };
const menu = () => Menu.buildFromTemplate([
  ...(words.next ? [{ label: words.next, enabled: false }, { type: 'separator' }] : []),
  { label: words.open, click: show },
  { label: words.add, click: () => sendGo('add') },
  { type: 'separator' },
  ...['today', 'focus', 'prayer', 'money', 'news', 'vault'].map((k) => ({ label: words[k], click: () => sendGo(k) })),
  { type: 'separator' },
  ...(who.mode === 'account' ? [{ label: words.lock, click: () => who.lock() }] : []),
  { label: words.quit, click: () => { quitting = true; app.quit(); } },
]);
const makeTray = () => {
  try {
    tray = new Tray(nativeImage.createFromPath(path.join(__dirname, '..', 'build', process.platform === 'win32' ? 'icon.ico' : MAC ? 'trayTemplate.png' : 'tray.png')));
    tray.setToolTip('Ruznoma');
    tray.setContextMenu(menu());
    if (!MAC) tray.on('click', show);           // on a Mac a click opens the menu
  } catch (e) { tray = null; log('no tray: ' + e.message); }
};

/* ---------- actions the pages may ask for ---------- */
const from = (e, url) => e.senderFrame?.url.split('#')[0] === url && e.sender === win?.webContents && e.senderFrame === win.webContents.mainFrame;
const handle = (name, f) => ipcMain.handle(name, (e, ...a) => { if (!from(e, HOME) || !who.mode) throw new Error('not allowed'); return f(...a); });
// a group of actions behind one name. An expected refusal comes back as a short code, never as an error text with details.
const group = (name, url, table) => ipcMain.handle(name, async (e, what, ...a) => {
  if (!from(e, url)) throw new Error('not allowed');
  const t = table();
  if (typeof what !== 'string' || !Object.hasOwn(t, what)) throw new Error('unknown action');
  try { return { ok: true, value: await t[what](...a) }; } catch (x) { if (!x.code) log.error(`${name} ${what}: ${x.stack || x}`); return { ok: false, code: x.code || 'error', ms: x.ms, score: x.score }; }
});
const NAME = /^[^\\/:*?"<>|\u0000-\u001f]{1,120}\.(json|ics|opml|png|csv|txt|key)$/;
const saveFile = async (name, data) => {
  const r = await dialog.showSaveDialog(win, { defaultPath: path.join(app.getPath('downloads'), name) });
  if (r.canceled || !r.filePath) return false;
  await fs.promises.writeFile(r.filePath, data, { mode: 0o600 });
  return true;
};
const FILES = { key: { name: 'Ruznoma', extensions: ['key'] }, backup: { name: 'Ruznoma', extensions: ['ruznoma', 'json'] }, import: { name: 'CSV, JSON', extensions: ['csv', 'json'] }, any: { name: '*', extensions: ['*'] } }, SIZE = { key: 1000, backup: 6e8, import: 3e7, any: 2e8 };
const openFolder = async () => { const r = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'] }); return r.canceled ? '' : r.filePaths[0] || ''; };
const openFile = async (kind) => {
  const r = await dialog.showOpenDialog(win, { properties: ['openFile'], filters: [FILES[kind], { name: '*', extensions: ['*'] }] });
  if (r.canceled || !r.filePaths[0]) return null;
  if ((await fs.promises.stat(r.filePaths[0])).size > SIZE[kind]) throw Object.assign(new Error('badFile'), { code: 'badFile' });
  if (kind === 'any') return { name: path.basename(r.filePaths[0]), bytes: await fs.promises.readFile(r.filePaths[0]) };
  return { name: path.basename(r.filePaths[0]), dir: path.dirname(r.filePaths[0]), text: await fs.promises.readFile(r.filePaths[0], 'utf8') };
};
// a question from the program itself: the page can neither press it nor hide it
const askHost = async (host) => { const r = await dialog.showMessageBox(win, { type: 'question', title: 'Ruznoma', message: ASK[tongue][0], detail: host, buttons: ASK[tongue].slice(1), defaultId: 0, cancelId: 0, noLink: true }); return r.response === 1; };
// the operating system's own secret store. On Linux without a keyring the engine would only pretend, so it counts as absent.
const keeper = {
  available: () => { try { return safeStorage.isEncryptionAvailable() && !(process.platform === 'linux' && ['basic_text', 'unknown', undefined].includes(safeStorage.getSelectedStorageBackend?.())); } catch { return false; } },
  protect: (b) => safeStorage.encryptString(b.toString('base64')), reveal: (b) => Buffer.from(safeStorage.decryptString(b), 'base64'),
};
const actions = () => {
  ipcMain.on('prefs', (e) => { e.returnValue = from(e, HOME) ? who.items()['prefs/main'] || {} : {}; });
  handle('load', () => ({ data: who.items(), state: who.state, guest: who.mode === 'guest', version: app.getVersion(), platform: process.platform, donate, policy: policy.managed ? policy.rules : null, account: who.mode === 'account' ? who.accounts.about() : null }));
  handle('set', (k, v) => who.set(k, v));
  handle('forget', () => who.forget());
  handle('get', (name, params, force) => { if (name === 'leaks') throw new Error('not allowed'); return who.get(name, params, force); });
  handle('notify', (body) => { const b = text(body, 300); if (b) tell(b); });
  handle('busy', (x) => { occupied = x === true; });
  handle('graphics', (m) => { if (m === undefined) return pictures.about(); const r = pictures.set(m); mood(); if (r.again) setTimeout(() => { quitting = true; app.relaunch(); app.quit(); }, 400); return r; });
  handle('plan', (l) => who.setPlan(l));
  handle('shield', (on) => win.setContentProtection(on === true));
  handle('full', (on) => win.setFullScreen(on === true));
  handle('visit', (id) => { const { openable } = require('./vault'), u = who.vault ? openable(who.vault.row(String(id)).url) : ''; if (/^https?:/.test(u)) return shell.openExternal(u); return null; });
  handle('gate', (to) => { gateFor = ['create', 'signin'].includes(to) ? to : ''; if (gateFor) reload(); });
  handle('lock', () => who.lock());
  group('account', HOME, () => who.account());
  group('vault', HOME, () => who.passwords());
  group('notes', HOME, () => who.noteActions());
  group('alerts', HOME, () => who.alertActions());
  group('update', HOME, () => ({ about: () => updater.about(), check: () => updater.check(), auto: (on) => updater.setAuto(on), apply: () => updater.apply({ hidden: !win?.isVisible() }), page: () => { if (updater.from) return shell.openExternal(`https://github.com/${updater.from.repo}/releases/latest`); return null; } }));
  group('gate-do', GATE, () => ({ ...who.gate(), guest: () => { if (!who.mode) who.guest(); }, enter: () => { if (!who.mode) throw Object.assign(new Error('again'), { code: 'again' }); who.held = null; gateFor = ''; setImmediate(reload); }, words: (o) => setWords(o) }));
  const setWords = (o) => {
    if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(words)) { const t = text(o[k], k === 'stays' ? 200 : 100); if (t || k === 'next') words[k] = t; }
    if (Object.hasOwn(ASK, o.lang)) tongue = o.lang;
    tray?.setToolTip(words.next || 'Ruznoma');
    tray?.setContextMenu(menu());
  };
  handle('tray', setWords);
  handle('autostart', (on) => autostart(app, on, log));
  handle('folder', () => shell.openPath(app.getPath('userData')));
  handle('diag', () => diag(app.getPath('userData'), app.getVersion()));
  handle('save', async (name, data) => {
    if (!policy.rules.plainExport && /^ruznoma-.*\.json$/i.test(String(name))) throw new Error('not allowed');
    if (typeof name !== 'string' || !NAME.test(name) || !(typeof data === 'string' || data instanceof Uint8Array) || data.length > 5e7) throw new Error('not a file');
    return saveFile(name, data);
  });
};

/* ---------- start and end ---------- */
if (TEST) {
  const late = setTimeout(() => { process.stdout.write('{"ok":false,"why":"no answer in 90 seconds"}\n'); app.exit(1); }, 90000);
  app.on('window-all-closed', () => {});
  app.whenReady().then(async () => {
    page(protocol, path.join(__dirname, '..', 'web')); const at = app.getPath('userData');
    const r = await selfTest({ app, BrowserWindow, page: GATE, Session, keeper: null }); clearTimeout(late); process.stdout.write(r.line + '\n');
    const out = process.argv.find((x) => x.startsWith('--self-test-file='))?.slice(17); if (out) fs.writeFileSync(out, r.line + '\n');     // a Windows program with a window has no output
    app.once('quit', () => { try { fs.rmSync(at, { recursive: true, force: true }); } catch { /* the system clears its temporary folder */ } }); app.exit(r.ok ? 0 : 1);
  }).catch((e) => { process.stdout.write(JSON.stringify({ ok: false, why: String(e.message) }) + '\n'); app.exit(1); });
} else if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', show);
  app.on('web-contents-created', (_e, w) => w.on('will-attach-webview', (e) => e.preventDefault()));
  // otherwise the engine downloads a spelling dictionary from Google by itself
  app.on('session-created', (s) => { s.setSpellCheckerLanguages([]); s.setSpellCheckerEnabled(false); });
  app.on('child-process-gone', (_e, d) => { if (d.type !== 'GPU' || quitting || d.reason === 'clean-exit') return; log.error('graphics process stopped: ' + d.reason); if (pictures.fell()) { log('starting again without the graphics card'); quitting = true; app.relaunch(); app.quit(); } });
  app.whenReady().then(async () => {
    pictures.none = !/enabled/.test(app.getGPUFeatureStatus().gpu_compositing || '');
    const dir = app.getPath('userData');
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    log(`start ${app.getVersion()}, Electron ${process.versions.electron}, ${process.platform} ${process.arch}`);
    fs.rmSync(path.join(dir, 'cache-web'), { recursive: true, force: true });     // downloads of older versions, which were not encrypted
    const loader = (at, codec) => new Fetcher(at, { request, lookup, version: app.getVersion(), log, codec, hosts });
    updater = new Updater(path.join(dir, 'updates'), {
      version: app.getVersion(), from: require('../package.json').update, kind: kindOf({ packed: app.isPackaged && policy.rules.updates }), request, log,
      install: installer({ leave: () => { quitting = true; app.quit(); }, again: (execPath) => app.relaunch({ execPath, args: [] }) }),
      changed: () => { if (updater.state.ready && updater.state.ready.version !== toldOf) { toldOf = updater.state.ready.version; (who?.alerts || who?.far?.o)?.emit('update'); } send('update'); },
    });
    let toldOf = updater.state.ready?.version || '';
    if (policy.bad) log.error('policy: ' + policy.bad);
    who = new Session(dir, { log, keeper, rules: policy.rules, outside: { clip: { read: () => clipboard.readText(), write: (t) => (t ? clipboard.writeText(t) : clipboard.clear()) }, openFile, openFolder, saveFile, soon: () => power?.soon(), idle: () => powerMonitor.getSystemIdleTime(), notify: tell, loader, alerts: { request, lookup, mail, ask: askHost, picture: () => fs.readFileSync(path.join(__dirname, '..', 'build', 'bot.jpg')) }, changed: (why) => { if (why === 'alerts' || why === 'sync') send(why); else if (why === 'vault') win?.webContents.send('vault-locked'); else { win?.setContentProtection(false); words.next = ''; tray?.setToolTip('Ruznoma'); tray?.setContextMenu(menu()); reload(); } } } });
    if (updater.waiting) try { await updater.apply({ hidden: HIDDEN }); return; } catch (e) { log.error('update: ' + (e.code || e.message)); }
    page(protocol, path.join(__dirname, '..', 'web'));
    const s = session.defaultSession;
    const may = (p) => p === 'clipboard-sanitized-write';
    s.setPermissionRequestHandler((_w, p, ok) => ok(may(p)));
    s.setPermissionCheckHandler((_w, p) => may(p));
    s.on('will-download', (e) => e.preventDefault());
    // without this menu a Mac has no Cmd+C, Cmd+V and Cmd+Q
    Menu.setApplicationMenu(MAC ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }]) : null);
    actions();
    makeTray();
    create(!(HIDDEN || updater.wasHidden() || (MAC && app.getLoginItemSettings().wasOpenedAtLogin)) || !tray);
    updater.start();
    setInterval(refresh, 30 * 6e4);
    power = new Power({
      visible: () => !!win && !win.isDestroyed() && (win.wanted || (win.isVisible() && !win.isMinimized())), battery: () => powerMonitor.isOnBatteryPower(),
      busy: () => occupied || !tray || who.mode === 'guest' || !!gateFor || !!win?.webContents.isCurrentlyAudible(),
      close: () => { if (!win || win.isDestroyed()) return; place = who.mode ? (/#[a-z]{1,12}$/.exec(win.webContents.getURL())?.[0] || '') : ''; who.setAway(true); keepBounds(); win.destroy(); },
      open: () => { who.setAway(false); if (!win) create(false); place = ''; }, tell: mood, due: () => who.due(), run: () => who.tick(),
    });
    if (!app.isPackaged && +process.env.RUZNOMA_NAP) require('./power').TIMES.ac.sleep = +process.env.RUZNOMA_NAP;      // for the measurement in test/power.py
    power.start();
    for (const ev of ['on-battery', 'on-ac', 'resume', 'unlock-screen']) powerMonitor.on(ev, () => { power.look(); if (ev === 'resume') who.wake(); });
    for (const ev of ['lock-screen', 'suspend']) powerMonitor.on(ev, () => who.asleep());
  }).catch((e) => { log('start: ' + e.stack); dialog.showErrorBox('Ruznoma', 'Could not start. Details: ' + logFile()); app.exit(1); });
  if (MAC) app.on('activate', () => { if (who) show(); });
  app.on('window-all-closed', () => { if (!tray || quitting) app.quit(); });
  app.on('before-quit', () => { quitting = true; keepBounds(); });
  // the last changes reach the disk before the program ends
  let flushed = false;
  app.on('will-quit', (e) => { if (flushed || !who) return; e.preventDefault(); Promise.race([who.end().catch((x) => log.error(x.message)), new Promise((r) => setTimeout(r, 5000))]).finally(() => { flushed = true; log('end'); app.exit(0); }); });
  for (const sig of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(sig, () => { quitting = true; app.quit(); });
}
