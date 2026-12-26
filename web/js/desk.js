/* What the page asks the main process for: disk, network, tray, vault and account. */
const DESK = window.desk;
const WEB = DESK.web === true;             // the version for a browser has no tray, no folders and no news sites
if (WEB) document.documentElement.dataset.web = '';
// small things the page remembers (the calculator's list, the tasbih, a running timer). They are kept with the
// person's items, so they are encrypted; only size, theme and language stay readable, for the first paint.
const PREFS = { ...DESK.prefs };
const OPEN_KEYS = ['size', 'look', 'ui', 'light'];
{ let moved = false; try { for (const k of Object.keys(localStorage)) { const n = k.replace(/^ruznoma\./, ''); if (k === n || OPEN_KEYS.includes(n)) continue; if (n !== 'local' && !(n in PREFS)) { PREFS[n] = localStorage.getItem(k); moved = true; } localStorage.removeItem(k); } } catch { /* storage is off: nothing to move */ } if (moved) DESK.set('prefs/main', PREFS).catch(console.error); }
let prefT = 0;
const keepPrefs = () => { clearTimeout(prefT); prefT = 0; if (STORE.guest || !STORE.ready) return Promise.resolve(); return DESK.set('prefs/main', { ...PREFS }).catch(console.error); };
const onDevice = (k, v) => {
  if (OPEN_KEYS.includes(k)) try { if (v === undefined) return localStorage.getItem('ruznoma.' + k) || ''; v ? localStorage.setItem('ruznoma.' + k, v) : localStorage.removeItem('ruznoma.' + k); return v; } catch { return v === undefined ? '' : null; }
  if (v === undefined) return typeof PREFS[k] === 'string' ? PREFS[k] : '';
  if (PREFS[k] === String(v)) return v; if (v === '') delete PREFS[k]; else PREFS[k] = String(v); prefT ||= setTimeout(keepPrefs, 400); return v;
};
// whether the program starts with the computer; asked once, so the settings can show it at once
const BOOT = { on: false, async ask() { this.on = await DESK.autostart().catch(() => false); }, async set(x) { if (x !== this.on || x) this.on = await DESK.autostart(x === true).catch(() => false); } };
BOOT.ask();
/* Requests to the account and the vault answer with a value or with a short code for what went wrong. */
const failure = (r) => Object.assign(new Error(r.code), { code: r.code, ms: r.ms });
const asker = (f) => async (...a) => { const r = await f(...a); if (!r.ok) throw failure(r); return r.value; };
const askVault = asker(DESK.vault), ACC = asker(DESK.account), PW = async (what, ...a) => (STORE.guest ? sampleVault[what](...a) : askVault(what, ...a));
