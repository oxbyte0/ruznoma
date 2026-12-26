/* The outer page of the web version: it holds the worker with the keys and shows the sign-in page or the program in a frame. */
(() => {
  const say = (t) => { document.getElementById('say').textContent = t; }, lang = (() => { try { return localStorage.getItem('ruznoma.ui') || navigator.language.slice(0, 2); } catch { return 'en'; } })(), T = (en, ru, tg) => (lang === 'ru' ? ru : lang === 'tg' ? tg : en);
  if (top !== self) return say(T('Ruznoma does not run inside another page.', 'Ruznoma не работает внутри другой страницы.', 'Ruznoma дар дохили саҳифаи дигар кор намекунад.'));
  if (!window.isSecureContext || !navigator.locks || !window.indexedDB || !window.Worker) return say(T('This browser is too old, or the address does not start with https.', 'Браузер устарел, или адрес начинается не с https.', 'Браузер кӯҳна аст ё суроға бо https сар намешавад.'));
  const start = () => {
    const w = new Worker('worker.js'), waits = new Map(); let n = 0, frame = null, state = {}, prefs = {}; const on = { go: null, event: null, vault: null };
    const call = (name, a) => new Promise((ok, no) => { waits.set(++n, [ok, no]); w.postMessage({ id: n, name, a }); }), later = (name) => (...a) => call(name, a), nothing = async () => null;
    const pick = (o, read) => new Promise((ok) => { const i = Object.assign(document.createElement('input'), { type: 'file', ...o }); i.onchange = async () => { try { ok(await read([...i.files])); } catch { ok(null); } }; i.addEventListener('cancel', () => ok(null)); i.click(); });
    const file = async (f) => ({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
    const tell = (t) => { try { if (window.Notification?.permission === 'granted') new Notification('Ruznoma', { body: t, icon: 'icon.png' }); } catch { /* a phone allows this only to a service worker */ navigator.serviceWorker?.ready.then((r) => r.showNotification('Ruznoma', { body: t, icon: 'icon.png' })); } };
    const ASK = {
      open: (kind) => pick({ accept: { key: '.key', backup: '.ruznoma,.json', import: '.csv,.json' }[kind] || '' }, (l) => (l[0] ? file(l[0]) : null)),
      folder: () => pick({ webkitdirectory: true, multiple: true }, async (l) => { const out = []; let size = 0; for (const f of l.slice(0, 20000)) { if (size + f.size > 5e8 || f.size > 5e7) continue; size += f.size; out.push({ name: (f.webkitRelativePath || f.name).split('/').slice(1).join('/') || f.name, bytes: new Uint8Array(await f.arrayBuffer()) }); } return out; }),
      allow: async () => false, update: async () => { const r = await navigator.serviceWorker?.getRegistration(); await r?.update(); return { version: '', kind: 'web', state: {}, on: true }; },
    };
    // what the frames find as window.desk and window.gate
    window.ruznoma = {
      get prefs() { return prefs; }, gate: { do: later('gate') },
      desk: { ...Object.fromEntries(['load', 'set', 'forget', 'get', 'save', 'plan', 'gate', 'lock', 'account', 'vault', 'alerts', 'update', 'notes', 'visit'].map((k) => [k, later(k)])),
        notify: async (t) => { if (window.Notification?.permission === 'default') await Notification.requestPermission().catch(() => {}); tell(t); }, full: async (x) => { try { await (x ? document.documentElement.requestFullscreen() : document.fullscreenElement && document.exitFullscreen()); } catch { /* the browser said no */ } },
        tray: nothing, folder: nothing, busy: nothing, shield: nothing, diag: nothing, autostart: async () => false, onGo: (f) => { on.go = f; }, onEvent: (f) => { on.event = f; }, onVaultLocked: (f) => { on.vault = f; } },
      seen: () => { const t = Date.now(); if (t - (state.seen || 0) > 5000) { state.seen = t; w.postMessage({ seen: t }); } },
    };
    w.onerror = (e) => { e.preventDefault(); say(T('Ruznoma could not start. Reload the page.', 'Не удалось запустить Ruznoma. Обновите страницу.', 'Ruznoma оғоз нашуд. Саҳифаро нав кунед.') + ' ' + (e.message || '')); };
    w.onmessage = async ({ data: m }) => {
      if (m.id) { const [ok, no] = waits.get(m.id) || []; waits.delete(m.id); m.error ? no?.(Object.assign(new Error(m.error), { code: m.code })) : ok?.(m.value); }
      else if (m.show) { prefs = m.prefs; on.go = on.event = on.vault = null; const f = Object.assign(document.createElement('iframe'), { title: 'Ruznoma', allow: 'clipboard-write; fullscreen', src: (m.show === 'app' ? 'app.html' : 'gate.html') + (m.hash ? '#' + m.hash : '') }); frame?.remove(); frame = f; say(''); document.body.append(f); f.focus(); }
      else if (m.event) on.event?.(m.event, m.more); else if (m.vault) on.vault?.(); else if (m.notify) tell(m.notify); else if (m.clip !== undefined) (frame?.contentWindow.navigator.clipboard || navigator.clipboard).writeText(m.clip).catch(() => {});
      else if (m.save) { const u = URL.createObjectURL(new Blob([m.bytes])), a = Object.assign(document.createElement('a'), { href: u, download: m.save }); a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000); } else if (m.visit) window.open(m.visit, '_blank', 'noopener,noreferrer');
      else if (m.ask) w.postMessage({ answer: m.ask, value: await (ASK[m.what]?.(...m.a) ?? null) }); else if (m.broken) say(T('The browser does not let Ruznoma keep data here (private window?).', 'Браузер не разрешает хранить здесь данные (приватное окно?).', 'Браузер намегузорад, ки маълумот ин ҷо нигоҳ дошта шавад (равзанаи хусусӣ?).'));
    };
    navigator.storage?.persist?.().catch(() => {});           // asks the browser not to clear the data when space runs low
  };
  // two tabs that write the same files would overwrite each other
  navigator.locks.request('ruznoma', { ifAvailable: true }, (l) => { if (!l) { say(T('Ruznoma is open in another tab.', 'Ruznoma уже открыта в другой вкладке.', 'Ruznoma дар варақаи дигар кушода аст.')); navigator.locks.request('ruznoma', () => location.reload()); return null; } start(); return new Promise(() => {}); });
  navigator.serviceWorker?.register('sw.js').catch(() => {});
})();
