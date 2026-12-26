/* Starts the page and connects it: buttons, keys, the clock, reminders, dragging. */

/* ---------- task reminders: fire once when a task's time, minus its lead, arrives ---------- */
const taskReminders = (n, c) => {
  if (!STORE.ready || STORE.guest) return;
  for (const t of all('tasks')) {
    if (!isOpen(t) || t.remind == null || t.date !== n.iso) continue;
    const s = slotOf(t, n.iso); if (!s) continue;
    const at = (s.at - t.remind) * 60, key = 'r' + t.id + n.iso;
    if (n.sec >= at && n.sec < at + 90 && lastS < at && !fired.has(key)) {
      fired.add(key);
      const m = t.remind ? L('taskSoon', { t: t.t, h: hm(s.at) }) : t.t;
      say(m, L('open'), () => { go('today'); });
      note(m); c.sound && chime();
    }
  }
};
/* ---------- the clock: once a second ---------- */
const fired = new Set(); let lastS = now().sec, lastM = -1, lastD = now().iso, trayT = '';
const tick = () => {
  const n = now(), nx = nextPrayer(), c = cfg(), P = prayers(n.iso);
  // the same words stand on Today and on top of Prayer
  const put = (id, x) => { const e = $(id); if (e.textContent !== x) e.textContent = x; }, both = (k, x) => { put('nx' + k, x); if (nx) put('px' + k, x); };
  if (nx) {
    const cur = [...P].reverse().find((p) => p.at <= n.min && p.end >= n.min), f0 = P[0].at, ram = PRAYER.hijri(n.iso).m === 9;
    both('Name', L(nx.date !== n.iso ? 'nextAtTom' : 'nextAt', { p: nx.name, h: hm(nx.at) })); both('Left', clk(nx.left)); put('hName', nx.name); put('hLeft', clk(nx.left));
    both('Now', (cur ? L('nowTill', { p: cur.name, h: hm(cur.end) }) : n.min < f0 ? L('nowTill', { p: C('pr')[4], h: hm(f0 - 1) }) : L('between')) + (!ram ? '' : n.min < f0 ? '. ' + L('suhoor', { h: hm(f0) }) : n.min < P[3].at ? '. ' + L('iftar', { h: hm(P[3].at) }) : ''));
  } else {
    const t = forDay(n.iso).filter(isOpen).map((x) => ({ x, s: slotOf(x, n.iso) })).filter((q) => q.s && q.s.at * 60 > n.sec).sort((a, b) => a.s.at - b.s.at)[0];
    both('Name', t ? L('nextAt', { p: t.x.t, h: hm(t.s.at) }) : L('timeNow')); both('Left', t ? clk(t.s.at * 60 - n.sec) : hm(n.min)); both('Now', t ? '' : L('nothingNext'));
  }
  $('hPray').hidden = !nx; $('hFoc').hidden = !foc; if (foc) put('hBig', clk(fShown()));
  document.title = foc?.kind === 'work' ? L('titleFocus', { t: clk(fShown()) }) : nx && nx.left < 3600 ? L('titleIn', { p: nx.name, n: Math.ceil(nx.left / 60) }) : 'Ruznoma';
  fTick();
  if (nx) {
    const k = nx.date + nx.k; if (c.lead && nx.left <= c.lead * 60 && nx.left > c.lead * 60 - 90 && !fired.has(k)) { fired.add(k); const m = L('inMin', { p: nx.name, n: Math.ceil(nx.left / 60), h: hm(nx.at) }); say(m); note(m); c.sound && chime(); }
    for (const p of P) { const s = p.at * 60; if (n.sec >= s && n.sec < s + 90 && lastS < s && n.iso === lastD && !fired.has(n.iso + p.k + 's')) { fired.add(n.iso + p.k + 's'); const m = L('timeFor', { p: p.name }); say(m, L('prayed'), () => pray(n.iso, p.k, true)); note(m); c.sound && chime(); } }
  }
  taskReminders(n, c);
  lastS = n.sec; if (n.iso !== lastD) { lastD = n.iso; lastS = 0; flushNote(true); if (!noteT) $('note').value = ''; render(); }
  if (lastM !== n.min) { const first = lastM < 0; lastM = n.min; if (!first) render(); const tt = nx ? nx.name + ' ' + hm(nx.at) : ''; if (tt + LI !== trayT) { trayT = tt + LI; DESK.tray({ next: tt, open: L('dOpen'), quit: L('dQuit'), lang: LANGS[LI][0], stays: L('dStays'), lock: L('lockAll'), ...Object.fromEntries(['today', 'focus', 'prayer', 'money', 'news', 'vault'].map((k) => [k, L(k)])), add: L('addTask') }).catch(console.error); } }
  TOOLS.tick(); MONEY.tick();
};

/* ---------- prayers, habits and the note of the day ---------- */
// a mark made while the prayer lasts is "in time". Later nobody can know from the mark alone, so it says "time not known" and asks.
const mark = (d, k, s) => { const v = dayOf(d), p = [0, 1, 2, 3, 4].map((i) => !!v.prayed?.[i]), l = [0, 1, 2, 3, 4].map((i) => v.plog?.[i] || null); p[k] = ['t', 'l', 'm', 'u'].includes(s); l[k] = s ? { s, at: Date.now() } : null; setDay(d, { prayed: p, plog: l }); };
const lasts = (d, k) => { const n = now(), p = prayers(d)[k], m = n.min + (dn(n.iso) - dn(d)) * 1440; return !!p && m >= p.at && m <= p.end; };
const pray = (d, k, v) => {
  const on = v ?? !logOf(d, k), t = on && lasts(d, k); mark(d, k, on ? (t ? 't' : 'u') : ''); if (!on) return;
  if (!t) say(L('pMarked', { p: C('pr')[k] }), L('pWhen'), () => S.pray(d, k)); if (d === now().iso) anchor(d, k);
};
S.pray = (d, k) => { const s = logOf(d, k); show('pray', d + '|' + k, head(L('pLogT'), C('pr')[k] + ', ' + nice(d))+ `<div class="optl">${[['t', 'pT'], ['l', 'pL'], ['m', 'pM'], ['x', 'pX'], ['n', 'pN'], ['', 'pClear']].map(([x, l]) => `<label class="row"><input type="radio" name="s" value="${x}" ${x === s ? 'checked' : ''}> ${L(l)}</label>`).join('')}</div><div class="gap">${box('q', L('pToQaza'), false)}</div>` + foot()); };
SAVE.pray = (v, id) => { const [d, k] = id.split('|'), s = v.s; if (s === undefined) return; mark(d, +k, s); if (v.q && s === 'x') { const z = [...(cfg().qaza || [0, 0, 0, 0, 0])]; z[+k]++; setCfg({ qaza: z }); } };
// habits written as "... after Fajr" come up at the moment that prayer is ticked
const anchor = (d, k) => { const h = all('habits').find((x) => new RegExp('(?:after|после|баъд аз|баъди) (?:' + PRAYER_WORDS[k] + ')', 'i').test(x.t) && !dayOf(d).habits?.includes(x.id)); if (h) say(L('nextHabit', { x: h.t }), L('tickDone'), () => setDay(d, { habits: [...(dayOf(d).habits || []), h.id] })); };
let noteT = 0, noteD = now().iso;
const flushNote = (roll) => { if (!noteT) return; clearTimeout(noteT); if (!STORE.ready) { noteT = setTimeout(() => flushNote(roll), 500); return; } noteT = 0; setDay(noteD, { note: $('note').value }); if (roll) $('note').value = ''; };

/* ---------- calendar file ---------- */
const ics = () => {
  const c = cfg(), d0 = now().iso, z = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ''), t = (s) => String(s).replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, ' '), O = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ruznoma//Prayer//EN', 'X-WR-CALNAME:' + t(L('prayer') + ' ' + CITY.name(city().id))];
  for (let i = 0; i < 60; i++) { const d = add(d0, i), of = pt(d).official; for (const p of prayers(d)) O.push('BEGIN:VEVENT', 'UID:' + d + '-' + p.k + '@ruznoma', 'DTSTAMP:' + z(Date.now()), 'DTSTART:' + z(msOf(d, p.at)), 'DTEND:' + z(msOf(d, p.at + c.reserve)), 'SUMMARY:' + t(p.name), 'DESCRIPTION:' + t(L(of ? 'icsOff' : 'icsDesc')), 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + t(p.name), 'TRIGGER:-PT' + c.lead + 'M', 'END:VALARM', 'END:VEVENT'); }
  return O.concat('END:VCALENDAR', '').join('\r\n');
};

/* ---------- what buttons do ---------- */
const ACT = {
  plan, shut, cancel, settings: () => S.settings(), about: () => S.about(), calAdd: () => S.task(null, { date: V.calD || now().iso }), habits: () => S.habits(), import: () => S.import(), report: () => S.report(), help: () => S.help(), wipe: () => S.wipe(), palette: () => { palI = 0; S.palette(); },
  task: (e) => { if (e?.dataset.drag && justDragged) return; S.task(e?.dataset.id); }, person: (e) => S.person(e?.dataset.id), draft: (e) => S.draft(e.dataset.id), wrote: (e) => logTouch(e.dataset.id),
  tick: (e) => { const t = byId('tasks', e.dataset.id); if (t) setStatus(t.id, isOpen(t) ? 'done' : 'todo'); },
  late: () => { const d = now().iso, l = all('tasks').filter((t) => isOpen(t) && t.date && t.date < d); l.forEach((t) => save('tasks', moved(t, d))); say(L('movedN', { n: l.length }), L('undo'), () => putBack(l, ['date', 'origin', 'slot', 'slotDate'])); },
  nodate: () => { const d = now().iso, l = all('tasks').filter((t) => isOpen(t) && !t.date && t.slotDate !== d && t.status !== 'waiting').sort(rank).slice(0, 8); l.forEach((t) => save('tasks', { ...t, date: d })); say(L('movedN', { n: l.length }), L('undo'), () => putBack(l, ['date', 'slot', 'slotDate'])); return l; },
  tf: (e) => { V.tf = e.dataset.id; paint(); }, proj: (e) => { V.proj = V.proj === e.dataset.id ? '' : e.dataset.id; paint(); }, pf: (e) => { V.pf = e.dataset.id; paint(); },
  mon: (e) => { V.mon += +e.dataset.id; paint(); }, thism: () => { V.mon = 0; paint(); }, wk: (e) => { V.wk += +e.dataset.id; paint(); },
  pray: (e) => { const d = e.dataset.d, k = +e.dataset.id; d !== now().iso && logOf(d, k) ? S.pray(d, k) : pray(d, k); }, hab: (e) => { const h = dayOf(e.dataset.d).habits || [], id = e.dataset.id; setDay(e.dataset.d, { habits: h.includes(id) ? h.filter((x) => x !== id) : [...h, id] }); },
  dark: () => { setLook({ look: document.documentElement.dataset.mode === 'dark' ? 'light' : 'dark' }); },
  sound: () => { const s = !cfg().sound; setCfg({ sound: s }); if (s) chime(); say(L(s ? 'soundMsg' : 'soundOff')); },
  focusOn: (e) => { if (foc) return say(L('finishFirst')); fSel = e.dataset.id; fStart(); if (foc) { V.ft = 'timer'; go('focus'); } },
  ...FACT, ...STUDY.act,
  del: () => {
    if (sheet.kind === 'sItem') return MONEY.delItem();
    if (sheet.kind === 'cat') { const id = sheet.id, k = fv().k; shut(); return CAT.used(id, k).length ? S.catDel(id) : CAT.remove(id); }
    if (sheet.kind === 'fprof') { const l = cfg().fprofs, id = sheet.id, f = cfg().fprof; shut(); setCfg({ fprofs: l.filter((p) => p.id !== id), ...(f === id ? { fprof: 'classic' } : {}) }); fDraw(); return say(L('deleted', { x: l.find((p) => p.id === id)?.name || '' }), L('undo'), () => { setCfg({ fprofs: l, fprof: f }); fDraw(); }); }
    if (sheet.kind === 'card' || sheet.kind === 'deck') { const id = sheet.id, k = sheet.kind, d = byId(k + 's', id), cs = k === 'deck' ? all('cards').filter((c) => c.deck === id) : []; shut(); if (!d) return; STORE.put(k + 's', id, null); cs.forEach((c) => STORE.put('cards', c.id, null)); if (k === 'deck') STUDY.act.cBack(); fDraw(); return say(L('deleted', { x: (d.t || d.f).slice(0, 60) }), L('undo'), () => { save(k + 's', d); cs.forEach((c) => save('cards', c)); fDraw(); }); }
    const l = { task: 'tasks', person: 'people', shop: 'shops' }[sheet.kind] || 'money', x = byId(l, sheet.id); shut(); if (!x) return; STORE.put(l, x.id, null); say(L('deleted', { x: x.t || x.name || L('spend') }), L('undo'), () => save(l, x));
  },
  log: (e) => { logTouch(e.dataset.id, $('lg').value.trim()); const v = fv(), id = e.dataset.id; S.person(id); fill(v, ['next', 'lg']); },
  copyMsg: () => copy($('msg').value), copyLog: async () => { const id = sheet.id, t = $('msg').value, lang = fv().lang; if (await copy(t)) { shut(); setCfg({ lang }); logTouch(id, t.slice(0, 160), byId('people', id)?.link); } },
  // lines that start with a dash become tasks, after the person has looked at them
  extract: () => {
    const n = $('note').value.trim(); if (!n) return say(L('noteFirst'));
    const l = n.split('\n').filter((x) => /^\s*([-*•–—]|\[ \])\s*/.test(x)).slice(0, 50).map((x) => parse(x.replace(/^\s*([-*•–—]|\[ \])\s*/, '').trim())).filter((x) => x.t).map((x) => ({ ...x, sure: true }));
    const have = new Set(all('tasks').filter(isOpen).map((t) => t.t.toLowerCase())); l.forEach((x) => { if (have.has(x.t.toLowerCase())) { x.dup = true; x.sure = false; } });
    l.length ? S.extract(l) : say(L('dashHint'));
  },
  ics: () => down('namaz-' + city().id.replace(/[^\w-]/g, '') + '.ics', ics(), L('icsOk')),
  tool: (e) => TOOLS.open(e.dataset.id), more: () => S.more(), goTo: (e) => { const v = e.dataset.id; shut(); go(v); },
  ...MONEY.act, ...FAITH.act, ...NEWS.act, ...AUTO.act, ...VAULT.act, ...ACCOUNT.act, ...GUIDE.act, ...HIFZ.act, ...PROGRESS.act, ...BACKUPS.act, ...ALERTS.act, ...UPDATES.act, ...NOTES.act,
  flGo: (e) => { const q = e.dataset.id; $('tSearch').value = $('tSearch').value.trim() === q ? '' : q; drawTasks(); }, flSave: () => { const q = $('tSearch').value.trim(), l = cfg().filters || [], has = l.some((f) => f.q === q); setCfg({ filters: has ? l.filter((f) => f.q !== q) : [...l, { q }] }); if (has) $('tSearch').value = ''; drawTasks(); },
  pick: (e) => { const a = e.dataset.do, q = $('pq').value.trim(), id = e.dataset.id; shut(); if (a.startsWith('note:')) NOTES.open(a.slice(5)); else if (a.startsWith('go:')) go(a.slice(3)); else if (a.startsWith('tool:')) { go('tools'); TOOLS.open(a.slice(5)); } else if (/^(yTab|nTab|fTab):/.test(a)) { const [t, v] = a.split(':'); V[{ yTab: 'pt', nTab: 'nt', fTab: 'ft' }[t]] = v; go({ yTab: 'prayer', nTab: 'news', fTab: 'focus' }[t]); } else if (a === 'addq') { const t = addTask(q); t && say(L('added', { x: t.t })); } else run(a, { dataset: { id } }); },
};
// these work before the saved items have arrived
const LOOK = new Set(['mTab', 'fTab', 'ffull', 'shut', 'cancel', 'thism', 'palette', 'pick', 'tf', 'proj', 'pf', 'mon', 'wk', 'copyMsg', 'tool', 'dark', 'more', 'help', 'goTo', 'yTab', 'nTab', 'nGroup', 'jFilter', 'mmon', 'mnow', 'mall', 'sura', 'tbCount', 'tbReset', 'aNext', 'aStop', 'feedCopy', 'opml', 'rTab', 'progGo']);
const run = (k, b) => { if (STORE.guest && !GUEST.may(k)) return GUEST.no(); if (!STORE.ready && !LOOK.has(k)) return say(L('wait')); if (Object.hasOwn(ACT, k)) ACT[k](b); };
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act],[data-go]'); if (!b || b.disabled) { if (e.target === $('scrim') && sheet?.kind === 'palette') shut(); return; } if (b.dataset.go) return go(b.dataset.go); run(b.dataset.act, b); });
// the kinds that are named here close the form themselves, when all went well
$('sheet').addEventListener('submit', async (e) => { e.preventDefault(); const { kind, id } = sheet || {}; if (kind === 'palette') return $('pal').querySelector('.hi')?.click(); if (!STORE.ready) return say(L('wait')); if (!kind || !Object.hasOwn(SAVE, kind)) return; const v = fv(), bad = wrong(kind, v); if (bad) { bad[0]?.focus(); return say(L(bad[1])); } if (['import', 'welcome', 'postLoad', 'cImport', 'language'].includes(kind) || /^[avn][A-Z]/.test(kind)) return SAVE[kind](v, id); const me = sheet; shut(); SAVE[kind](v, id, me); });
$('sheet').addEventListener('input', (e) => { if (e.target.id === 'pq') { palI = 0; pal(); } });
$('sheet').addEventListener('change', async (e) => {
  if ((e.target.name === 'lang' || e.target.name === 'tpl') && sheet.kind === 'draft') { const p = byId('people', sheet.id), v = fv(), cur = $('msg').value, untouched = Object.keys(TEMPLATES).some((k) => TALK.some((l) => tpl(k, p, l) === cur)); if (untouched || e.target.name === 'tpl') $('msg').value = tpl(v.tpl, p, v.lang); }
});
$('cap').addEventListener('submit', (e) => { e.preventDefault(); if (!STORE.ready) return say(L('wait')); const t = addTask($('capIn').value); if (!t) return say(L('typeTask')); $('capIn').value = ''; const x = tTime(t); say(L('added', { x: t.t }) + ', ' + (t.date ? nice(t.date) + (x != null ? ' ' + hm(x) : '') : L('noDateLow')), L('undo'), () => STORE.put('tasks', t.id, null)); });
$('note').addEventListener('input', () => { if (!noteT) noteD = now().iso; clearTimeout(noteT); noteT = setTimeout(() => flushNote(), 900); }); $('note').addEventListener('blur', () => flushNote());
$('tSearch').addEventListener('input', () => drawTasks());
$('tBody').addEventListener('click', (e) => { const c = e.target.closest('.cd'); if (c && !e.target.closest('button')) { if (phone()) { V.calD = c.dataset.day; return drawTasks(); } if (STORE.guest) return GUEST.no(); S.task(null, { date: c.dataset.day }); } });

/* ---------- keys ---------- */
document.addEventListener('keydown', (e) => {
  const ty = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName);
  if ((e.ctrlKey || e.metaKey) && (e.code === 'KeyK' || e.key.toLowerCase() === 'k')) { e.preventDefault(); return sheet ? null : ACT.palette(); }
  if (sheet && e.target.id === 'lg' && e.key === 'Enter') { e.preventDefault(); return $('sheet').querySelector('[data-act=log]').click(); }
  if (sheet) { if (e.key === 'Escape') { e.preventDefault(); return cancel(); } if (sheet?.kind === 'palette' && /Arrow(Up|Down)/.test(e.key)) { e.preventDefault(); palI = Math.max(0, palI + (e.key === 'ArrowDown' ? 1 : -1)); pal(); }
    if (e.key === 'Tab' && sheet) { const f = [...$('sheet').querySelectorAll('button,input,select,textarea,a')].filter((x) => x.offsetParent), i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0]?.focus(); } } return; }
  if (!ty && (e.ctrlKey || e.metaKey) && (e.code === 'KeyZ' || e.key.toLowerCase() === 'z') && undo && undo.rev === rev && Date.now() - undo.at < 6e4) { e.preventDefault(); return undo.go(); }
  if (ty || e.ctrlKey || e.metaKey || e.altKey) return; if (V.view === 'tools' && TOOLS.key(e)) return e.preventDefault();
  const k = { KeyN: 'n', KeyP: 'p', KeyF: 'f' }[e.code] || e.key; if (k === 'n') { e.preventDefault(); $('capIn').focus(); } else if (k === 'p') run('plan'); else if (k === 'f') run('fgo'); else if (/^[1-9]$/.test(e.key)) go(Object.keys(DRAW)[e.key - 1]);
});

/* ---------- OK on a TV remote steps through a list field ---------- */
document.addEventListener('keydown', (e) => { const s = e.target; if (e.key !== 'Enter' || s.tagName !== 'SELECT' || document.documentElement.dataset.size !== 'tv') return; e.preventDefault(); s.selectedIndex = (s.selectedIndex + 1) % s.options.length; s.dispatchEvent(new Event('change', { bubbles: true })); });

/* ---------- arrow keys of a TV remote: move the focus to the nearest control in that direction ---------- */
document.addEventListener('keydown', (e) => {
  const dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], a = document.activeElement;
  if (!dir || document.documentElement.dataset.size !== 'tv' || e.defaultPrevented || sheet?.kind === 'palette' || (/INPUT|TEXTAREA/.test(a.tagName) && a.type !== 'checkbox' && dir[0])) return;
  if (a.tagName === 'SELECT') e.preventDefault();
  const all_ = [...(sheet ? $('sheet') : document).querySelectorAll('button:not(:disabled),a[href],input,select,textarea')].filter((x) => x !== a && x.offsetParent && !x.classList.contains('skip')), mid = (r) => [r.left + r.width / 2, r.top + r.height / 2];
  if (a === document.body || !a.offsetParent) { e.preventDefault(); return all_[0]?.focus(); }
  const [x, y] = mid(a.getBoundingClientRect()); let best = null, bd = Infinity;
  for (const n of all_) { const [u, v] = mid(n.getBoundingClientRect()), along = (u - x) * dir[0] + (v - y) * dir[1], r = n.getBoundingClientRect(), q = a.getBoundingClientRect(), over = dir[0] ? Math.min(r.bottom, q.bottom) > Math.max(r.top, q.top) : Math.min(r.right, q.right) > Math.max(r.left, q.left), off = Math.abs((u - x) * dir[1]) + Math.abs((v - y) * dir[0]); if (along < 4) continue; const s = along + off * (over ? 0.3 : 2.5) + (over ? 0 : 200); if (s < bd) { bd = s; best = n; } }
  if (best) { e.preventDefault(); best.focus(); best.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
});

/* ---------- drag on the day lane, and between board columns ---------- */

$('lane').addEventListener('pointerdown', (e) => { if (STORE.guest) return; const b = e.target.closest('[data-drag]'); if (!b || e.button) return; const t = byId('tasks', b.dataset.drag); const touch = e.pointerType === 'touch', me = drag = { b, t, x: e.clientX, at: slotOf(t, now().iso).at, w: $('lane').getBoundingClientRect().width, on: false, held: !touch }; if (touch) setTimeout(() => { if (drag === me) { me.held = true; b.style.outline = '.1875rem solid var(--acc)'; } }, 350); });
// a finger that moves at once scrolls the strip; holding a block first picks it up
$('lane').addEventListener('touchmove', (e) => { if (drag?.held) e.preventDefault(); }, { passive: false });
addEventListener('pointermove', (e) => { if (!drag?.held) return; const dx = e.clientX - drag.x; if (!drag.on && Math.abs(dx) < 5) return; if (!drag.on) { drag.on = true; drag.b.setPointerCapture(e.pointerId); } drag.to = Math.max(W[0], Math.min(1435, Math.round((drag.at + (dx / drag.w) * (W[1] - W[0])) / 5) * 5)); drag.b.style.left = xOf(drag.to) + '%'; drag.b.firstElementChild.textContent = hm(drag.to); });
const drop = () => { if (!drag) return; const { t, on, to } = drag; drag = null; if (on && to != null) { justDragged = true; setTimeout(() => { justDragged = false; }, 60); const s = slotOf(t, now().iso); save('tasks', s.fix ? { ...t, time: to, rel: null } : { ...t, slot: to, pin: now().iso }); say(L('movedTo', { h: hm(to) }), L('undo'), () => save('tasks', t)); } render(); };
addEventListener('pointerup', drop); addEventListener('pointercancel', () => { drag = null; render(); });
$('lane').addEventListener('click', (e) => { if (e.target.closest('.blk') || justDragged) return; if (STORE.guest) return GUEST.no(); const r = $('lane').getBoundingClientRect(), m = Math.round((W[0] + ((e.clientX - r.left) / r.width) * (W[1] - W[0])) / 15) * 15; S.task(null, { date: now().iso, time: Math.min(1425, m) }); });
$('tBody').addEventListener('dragstart', (e) => { const c = e.target.closest('.crd,.crd_'); if (c) e.dataTransfer.setData('text/plain', c.dataset.id); });
$('tBody').addEventListener('dragover', (e) => { const c = e.target.closest('.col,.cd'); if (!c) return; e.preventDefault(); document.querySelectorAll('.over').forEach((x) => x !== c && x.classList.remove('over')); c.classList.add('over'); });
$('tBody').addEventListener('drop', (e) => { const c = e.target.closest('.col,.cd'), id = e.dataTransfer.getData('text/plain'); if (!c) return; e.preventDefault(); c.classList.remove('over'); const t = byId('tasks', id); if (t && c.dataset.day) { if (t.date !== c.dataset.day) { save('tasks', moved(t, c.dataset.day)); say(nice(c.dataset.day), L('undo'), () => save('tasks', t)); } return; } if (t && t.status !== c.dataset.col) setStatus(id, c.dataset.col); });

/* ---------- the lock: what is being typed is saved first ---------- */
ACT.lockAll = async () => { flushNote(); await Promise.all([STORE.settled(), keepPrefs()]); await DESK.lock(); };

/* ---------- reminders for the time the program is locked; private words stay out ---------- */
let planned = '';
const sendPlan = () => {
  if (!STORE.ready || !STORE.account) return; const t = Date.now(), l = [];
  for (const d of [now().iso, add(now().iso, 1)]) { for (const p of prayers(d)) { l.push({ at: msOf(d, p.at), text: L('timeFor', { p: p.name }) }); if (cfg().lead) l.push({ at: msOf(d, p.at - cfg().lead), text: L('inMin', { p: p.name, n: cfg().lead, h: hm(p.at) }) }); } for (const x of all('tasks')) if (isOpen(x) && x.remind != null && x.date === d) { const s = slotOf(x, d); if (s) l.push({ at: msOf(d, s.at - x.remind), text: L('taskDueLocked'), full: x.remind ? L('taskSoon', { t: x.t, h: hm(s.at) }) : x.t }); } }
  if (foc && foc.paused == null && foc.end) l.push({ at: foc.end, text: L(foc.kind === 'work' ? 'focusOver' : 'breakOver') });
  const s = JSON.stringify(l.filter((x) => x.at > t).sort((a, b) => a.at - b.at)); if (s !== planned) { planned = s; DESK.plan(JSON.parse(s)).catch(console.error); }
};

/* ---------- start ---------- */
useLang(); go(location.hash.slice(1) || 'today');
addEventListener('hashchange', () => { const v = location.hash.slice(1); if (Object.hasOwn(DRAW, v) && v !== V.view) go(v); });
addEventListener('resize', render); document.addEventListener('visibilitychange', () => { if (document.hidden) flushNote(); else { tick(); render(); } });
/* One timer for everything. On the screen it goes once a second, for the countdowns. In the tray it goes once a minute, or at the end
   of a focus block or a timer, and nothing is drawn. */
let beatT = 0, dueAt = {};
const each = (k, ms, f) => { const t = Date.now(); if (!(t < dueAt[k])) { dueAt[k] = t + ms; f(); } };
const beat = () => {
  clearTimeout(beatT); tick(); const slow = POWER.battery ? 2 : 1;
  each('alerts', 5000, ALERTS.tick); each('plan', 15000, sendPlan); each('auto', 20000 * slow, AUTO.tick); each('notes', 6e5, NOTES.tidy);
  const t = Date.now(), ends = [foc && foc.paused == null && foc.end, TOOLS.until()].filter((x) => x > t); beatT = setTimeout(beat, POWER.hidden ? Math.max(500, Math.min(60000 - (t % 60000) + 300, ...ends.map((x) => x - t + 50))) : 1000 - (t % 1000) + 5);
};
const POWER = { weak: false, look() { const l = onDevice('light'); document.documentElement.toggleAttribute('data-save', l === 'on' || (l !== 'off' && (this.battery || this.weak))); }, hidden: false, battery: false, dirty: false, set(m) { if (!m) return; const back = this.hidden && !m.hidden; this.hidden = m.hidden === true; this.battery = m.battery === true; this.weak = m.weak === true; this.look(); if (back) { flushNote(); render(); } beat(); } };
POWER.look(); beat();
STORE.boot(render, (k) => say(L(k))).then(() => { dueAt = {}; if (STORE.donate) { $('donB').href = STORE.donate; $('donB').hidden = false; } });
DESK.onGo((to) => { if (sheet?.kind === 'language' || sheet?.kind === 'welcome') return; if (to === 'add') { go('today'); $('capIn').focus(); } else if (Object.hasOwn(DRAW, to)) go(to); });
DESK.onVaultLocked(() => VAULT.locked());
