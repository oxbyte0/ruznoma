/* The Alerts tab: where messages go, what is sent, and the plan of the next days, which the main process carries out. */
const ALERTS = (() => {
  // what can be sent. o: options with their first values. desk: this computer may show it too (it already reminds of the others by itself).
  // vars: the words a person can put into the text. late: how many minutes after its time a message is still worth sending
  const EV = {
    task: { icon: 'repeat', o: { lead: 10, which: 'all' }, vars: ['what', 'time', 'n'], late: 30 }, due: { icon: 'megaphone', o: { at: 540, days: 1 }, desk: 1, vars: ['what', 'day'], late: 600 },
    prayer: { icon: 'moon', o: { lead: 0, pr: [0, 1, 2, 3, 4] }, vars: ['what', 'time', 'n'], late: 15, need: () => prayOn() }, bill: { icon: 'receipt', o: { at: 540, days: 1 }, vars: ['what', 'day', 'sum'], late: 600 },
    people: { icon: 'gift', o: { at: 600 }, desk: 1, vars: ['what'], late: 600 }, morning: { icon: 'chart', o: { at: 450 }, desk: 1, vars: ['what'], late: 240 }, evening: { icon: 'book', o: { at: 1260 }, desk: 1, vars: ['what'], late: 180 }, habit: { icon: 'heart', o: { at: 1200 }, desk: 1, vars: ['what'], late: 120 },
    focus: { icon: 'zap', o: {}, vars: ['what'] }, budget: { icon: 'percent', o: { pct: 80 }, desk: 1, vars: ['what', 'n', 'sum'] }, news: { icon: 'news', o: { words: '' }, desk: 1, vars: ['what', 'link'] }, jobs: { icon: 'case', o: { words: '' }, desk: 1, vars: ['what', 'link'] },
    rate: { icon: 'coins', o: { cur: 'USD', dir: 'up', val: 0 }, desk: 1, vars: ['what', 'sum'] }, own: { icon: 'pencil', o: { at: 540, wd: [0, 1, 2, 3, 4, 5, 6] }, desk: 1, vars: ['time', 'day'], late: 120 }, safety: { icon: 'shield', o: {}, desk: 1, vars: [] }, update: { icon: 'down', o: {}, vars: [] },
  };
  const START = ['task', 'prayer', 'morning', 'bill'], SEV = 7;
  const num = (x, a, b, d) => (Number.isFinite(+x) && x !== '' && x !== null && +x >= a && +x <= b ? +x : d);
  // a saved or restored alert; every field gets a usable value
  const shape = (x) => {
    const ev = Object.hasOwn(EV, x.ev) ? x.ev : 'own', o = x.o && typeof x.o === 'object' ? x.o : {}, d = EV[ev].o, r = {};
    if ('at' in d) r.at = Math.round(num(o.at, 0, 1439, d.at)); if ('lead' in d) r.lead = o.lead === '' && ev === 'task' ? '' : [0, 5, 10, 15, 30, 60, 120].includes(o.lead) ? o.lead : d.lead; if ('days' in d) r.days = [0, 1, 2, 3, 7].includes(o.days) ? o.days : d.days;
    if ('which' in d) r.which = o.which === 'imp' ? 'imp' : 'all'; if ('pr' in d) r.pr = Array.isArray(o.pr) ? [0, 1, 2, 3, 4].filter((k) => o.pr.includes(k)) : d.pr; if ('wd' in d) r.wd = Array.isArray(o.wd) ? [0, 1, 2, 3, 4, 5, 6].filter((k) => o.wd.includes(k)) : d.wd;
    if ('pct' in d) r.pct = [50, 80, 90, 100].includes(o.pct) ? o.pct : 80; if ('words' in d) r.words = String(o.words ?? '').slice(0, 300); if ('cur' in d) { r.cur = Object.hasOwn(RATES.tjs, o.cur) && o.cur !== 'TJS' ? o.cur : 'USD'; r.dir = o.dir === 'down' ? 'down' : 'up'; r.val = num(o.val, 0, 1e9, 0); }
    return { ev, on: x.on !== false, ch: (Array.isArray(x.ch) ? x.ch : []).filter((c) => /^([a-f0-9]{12}|desk)$/.test(c)).slice(0, 20), text: typeof x.text === 'string' ? x.text.slice(0, 1000) : '', loud: x.loud === true, o: r, created: num(x.created, 0, 1e14, 0) };
  };
  const rules = () => all('alerts').sort((a, b) => a.created - b.created);

  /* ---------- texts ---------- */
  const textOf = (r, v = {}) => (r.text || L('a_' + r.ev)).replace(/\\n/g, '\n').replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '').replace(/\n{3,}/g, '\n\n').trim();
  const titleOf = (r) => (['morning', 'evening', 'own', 'news', 'jobs'].includes(r.ev) ? '' : L('e_' + r.ev));
  const some = (l, n = 10) => l.slice(0, n).join('\n') + (l.length > n ? '\n' + L('mMore', { n: l.length - n }) : '');
  // while a plan is made, the open tasks are looked up once and each day once
  let work = null;
  const dayTasks = (d) => { if (!work) return tasksOf(d, all('tasks').filter(isOpen)); return (work.days[d] ||= tasksOf(d, work.open)); };
  const tasksOf = (d, l) => l.filter((t) => t.date === d || t.slotDate === d).map((t) => ({ t, s: slotOf(t, d) })).sort((a, b) => (a.s?.at ?? 1e4) - (b.s?.at ?? 1e4));
  const oneLine = ({ t, s }) => (s ? hm(s.at) + ' ' : '') + (t.pri === 1 ? '❗ ' : '') + t.t;
  const birthdays = (d) => all('people').filter((p) => p.bday === d.slice(5)).map((p) => p.name), openBills = (d) => all('money').filter((x) => x.kind === 'bill' && !x.done && x.date === d), sumOf = (b) => MONEY.exact(b.amt, b.cur);
  const morning = (d) => {
    const l = dayTasks(d), late = all('tasks').filter((t) => isOpen(t) && t.date && t.date < d && t.slotDate !== d).length, b = openBills(d), bd = birthdays(d), p = prayers(d);
    return [L('mHello', { d: C('wd')[dow(d)] + ', ' + dayMonth(d) }), l.length ? some(l.map(oneLine)) : L('mNone'), late && L('mLate', { n: late }), b.length && L('toPayL', { x: b.map((x) => x.t + ' ' + sumOf(x)).join(', ') }), bd.length && L('bdayOf', { x: bd.join(', ') }), p.length && p.map((x) => x.name + ' ' + hm(x.at)).join(', ')].filter(Boolean).join('\n');
  };
  const evening = (d) => { const open = dayTasks(d), done = d > now().iso ? 0 : all('tasks').filter((t) => t.doneAt > msOf(d, 0) && dayAt(t.doneAt) === d).length, f = (dayOf(d).focus || []).reduce((a, x) => a + x.m, 0), nx = dayTasks(add(d, 1))[0]; return [L('eHello', { a: done, b: open.length }), open.length && some(open.map((x) => '• ' + x.t.t), 6), f && L('eFocus', { t: dur(f) }), nx && L('eNext', { x: oneLine(nx) })].filter(Boolean).join('\n'); };

  /* ---------- the plan ---------- */
  const inQuiet = (m, q) => (q.from <= q.to ? m >= q.from && m < q.to : m >= q.from || m < q.to);
  // the moment a message may go out: a quiet hour moves it to the end of the quiet time
  const allowed = (ms, r) => { const q = cfg().quiet; if (!q || r.loud || ['prayer', 'own', 'safety'].includes(r.ev)) return ms; const m = minAt(ms); if (!inQuiet(m, q)) return ms; const d = dayAt(ms); return msOf(q.to <= m ? add(d, 1) : d, q.to); };
  const item = (r, at, key, v) => ({ key: r.id + ':' + key, ev: r.ev, ch: r.ch, at: allowed(at, r), late: (EV[r.ev].late || 10) * MIN, title: titleOf(r), short: L('e_' + r.ev), text: textOf(r, v), loud: r.loud });
  const upcoming = (r, d) => {
    const o = r.o, at = 'at' in o ? msOf(d, o.at) : 0, k = d + (at ? '-' + o.at : ''), out = [], put = (ms, key, v) => out.push(item(r, ms, key, v));
    if (r.ev === 'task') for (const { t, s } of dayTasks(d)) { if (!s || (o.which === 'imp' && t.pri !== 1) || t.status === 'waiting') continue; const lead = o.lead === '' ? t.remind : o.lead; if (lead == null) continue; put(msOf(d, s.at - lead), `${t.id}-${d}-${s.at}-${lead}`, { what: t.t, time: hm(s.at), n: lead }); }
    else if (r.ev === 'prayer') for (const p of prayers(d)) { if (o.pr.includes(p.k)) put(msOf(d, p.at - o.lead), `${d}-${p.k}-${o.lead}`, { what: p.name, time: hm(p.at), n: o.lead }); }
    else if (r.ev === 'due') { const x = add(d, o.days), l = all('tasks').filter((t) => isOpen(t) && t.due === x); if (l.length) put(at, k, { what: l.map((t) => t.t).join(', '), day: nice(x) }); }
    else if (r.ev === 'bill') { const x = add(d, o.days), l = openBills(x); if (l.length) put(at, k, { what: l.map((b) => b.t).join(', '), day: nice(x), sum: l.map(sumOf).join(', ') }); }
    else if (r.ev === 'people') { const b = birthdays(d), w = all('people').filter((p) => dueOf(p) === d || (d === now().iso && dueOf(p) && dueOf(p) < d)).map((p) => p.name); if (b.length || w.length) put(at, k, { what: [b.length && L('bdayOf', { x: b.join(', ') }), w.length && L('writeTo_', { x: w.slice(0, 5).join(', ') })].filter(Boolean).join('\n') }); }
    else if (r.ev === 'morning') put(at, k, { what: morning(d) }); else if (r.ev === 'evening') put(at, k, { what: evening(d) });
    else if (r.ev === 'habit') { const done = dayOf(d).habits || [], l = all('habits').filter((h) => !done.includes(h.id)); if (l.length) put(at, k, { what: l.map((h) => h.t).join(', ') }); }
    else if (r.ev === 'own' && o.wd.includes(dow(d))) put(at, k, { time: hm(o.at), day: C('wd')[dow(d)] });
    return out;
  };
  let sentPlan = '', atRev = -1, atTime = 0, held = [];
  // counted again after a change, and every five minutes for what depends on the clock
  const plan = (force) => {
    if (!STORE.ready || !STORE.account) return; const t = Date.now(); if (!force && atRev === rev && t - atTime < 3e5) return; atRev = rev; atTime = t;
    const on = rules().filter((r) => r.on && r.ch.length && (!EV[r.ev].need || EV[r.ev].need())), d0 = now().iso, l = []; held = held.filter((x) => x.at > t);
    work = { open: all('tasks').filter(isOpen), days: {} }; try { for (const r of on) for (let i = 0; i < SEV; i++) l.push(...upcoming(r, add(d0, i))); } finally { work = null; }
    const list = [...held, ...l].filter((x) => x.text && x.at + x.late > t).sort((a, b) => a.at - b.at).slice(0, 600), of = (ev, keys) => { const r = on.find((x) => x.ev === ev); return r ? Object.fromEntries(keys.map((k) => [k, { ch: r.ch, title: titleOf(r), short: titleOf(r), text: L('a_' + k), loud: r.loud }])) : {}; };
    const words = { ...of('safety', ['wrong', 'signin', 'backup']), ...of('update', ['update']) }, s = JSON.stringify([list, words]); if (s !== sentPlan) { sentPlan = s; ask('plan', list, words).catch((e) => { sentPlan = ''; console.error(e.code || e); }); }
  };
  // something that has just happened. id: the same event is sent once
  const happen = (ev, id, v, test) => {
    if (!STORE.ready || STORE.guest) return;
    for (const r of rules()) if (r.on && r.ev === ev && r.ch.length && (!test || test(r))) { const x = item(r, Date.now(), id, v); if (x.at > Date.now()) { if (!held.some((h) => h.key === x.key)) held.push(x); sentPlan = ''; plan(true); } else ask('send', x).catch((e) => console.error(e.code || e)); }
  };
  const budgets = () => {
    if (!rules().some((r) => r.on && r.ev === 'budget')) return; const m = now().iso.slice(0, 7), b = cfg().budget || {}, by = Object.create(null); let whole = 0;
    for (const x of all('money')) if (x.kind === 'spend' && x.date?.slice(0, 7) === m) { const a = MONEY.convert(x.amt, x.cur), c = CAT.get(x.cat, 'spend').id; by[c] = (by[c] || 0) + a; whole += a; }
    for (const k in b) { const s = k === 'all' ? whole : by[k] || 0, n = Math.floor((s / b[k]) * 100); for (const p of [50, 80, 90, 100]) if (n >= p) happen('budget', `${m}-${k}-${p}`, { what: k === 'all' ? L('wholeMonth') : CAT.get(k, 'spend').name, n, sum: MONEY.fmt(s) }, (r) => r.o.pct === p); }
  };
  const wordsOf = (r) => r.o.words.toLowerCase().split(/[,;\n]/).map((x) => x.trim()).filter((x) => x.length > 1);
  // headlines and jobs of the last three days, at most five in one go for each alert
  const look = (k) => { for (const r of rules()) { if (!r.on || r.ev !== k || !r.ch.length) continue; const w = wordsOf(r); let n = 0; if (!w.length) continue; for (const x of NEWS.items(k)) { if (x.d && dn(x.d) < dn(now().iso) - 3) continue; const t = (x.t + ' ' + (x.c || '')).toLowerCase(); if (!w.some((q) => t.includes(q)) || n >= 5 || onceSeen(r.id, x.u)) continue; n++; happen(k, 'u' + hash(x.u), { what: x.c ? `${x.t}, ${x.c}` : x.t, link: x.u }, (q) => q.id === r.id); } } };
  const hash = (s) => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
  // kept by the page, so five new ones follow the first five instead of the same ones being tried again
  let marks = null; const onceSeen = (id, u) => { if (!marks) { try { marks = JSON.parse(onDevice('nseen') || '[]'); } catch { marks = []; } if (!Array.isArray(marks)) marks = []; } const k = id.slice(-6) + hash(u); if (marks.includes(k)) return true; marks = [...marks, k].slice(-400); onDevice('nseen', JSON.stringify(marks)); return false; };
  const rates = () => { for (const r of rules()) if (r.on && r.ev === 'rate' && r.o.val > 0) { const v = RATES.tjs[r.o.cur], hit = r.o.dir === 'up' ? v >= r.o.val : v <= r.o.val; if (hit) happen('rate', `${RATES.date}-${r.o.cur}-${r.o.dir}-${r.o.val}`, { what: r.o.cur, sum: v.toFixed(4) + ' TJS' }, (q) => q.id === r.id); } };
  let slowAt = 0;
  const tick = () => { if (!STORE.ready || !STORE.account) return; plan(); if (Date.now() - slowAt > 6e4) { slowAt = Date.now(); budgets(); look('news'); look('jobs'); rates(); } };

  /* ---------- the tab ---------- */
  const ask = asker(DESK.alerts); let A = null, defs = null;
  const chName = (id) => (id === 'desk' ? L('nDesk') : A?.channels.find((c) => c.id === id)?.name || ''), chLabel = (k) => L('ch_' + k).replace(/ \(.*/, '');
  const summary = (r) => {
    const o = r.o, w = [];
    if (r.ev === 'task') w.push(o.lead === '' ? L('nOwnLead') : o.lead ? L('nMinB', { n: o.lead }) : L('nAtB'), o.which === 'imp' && L('nImp')); else if (r.ev === 'prayer') w.push(o.lead ? L('nMinB', { n: o.lead }) : L('nAtB'), o.pr.length < 5 && o.pr.map((k) => C('pr')[k]).join(', '));
    else if ('at' in o) w.push(hm(o.at), 'days' in o && (o.days ? L('nDaysB', { t: N('day', o.days) }) : L('nDay0')), 'wd' in o && (o.wd.length === 7 ? L('nEvery') : o.wd.map((k) => C('w2')[k]).join(' '))); else if (r.ev === 'budget') w.push(o.pct + '%'); else if ('words' in o) w.push(o.words); else if (r.ev === 'rate') w.push(`${o.cur} ${L(o.dir === 'up' ? 'nUp' : 'nDown')} ${o.val}`);
    return w.filter(Boolean).join(', ');
  };
  const chTile = (c) => `<div class="mrow prot"><span class="stt ${c.bad ? 'no' : c.last ? 'on' : ''}" aria-hidden="true">${c.bad ? '!' : c.last ? ck : ''}</span><span class="grow"><b>${esc(c.name || chLabel(c.kind))}</b><span class="m ${c.bad ? 'bad' : 'mut'} sm">${c.bad ? esc(failText({ code: c.bad })) : chLabel(c.kind) + ', ' + (c.last ? L('nOn') : L('nNew'))}</span></span><button class="btn s" data-act="nTest" data-id="${c.id}">${L('nTest')}</button><button class="btn s" data-act="nEdit" data-id="${c.id}">${L('edit')}</button></div>`;
  const ruleRow = (r) => { const to = r.ch.map(chName).filter(Boolean), t = r.ev === 'own' && r.text ? r.text.split('\n')[0].slice(0, 80) : L('e_' + r.ev); return `<div class="mrow nrule ${r.on ? '' : 'paus'}"><input type="checkbox" class="swi" data-nrule="${esc(r.id)}" ${r.on ? 'checked' : ''} aria-label="${esc(t)}">${glyph(EV[r.ev].icon)}<button class="tb" data-act="nRule" data-id="${esc(r.id)}"><span class="t">${esc(t)}</span><span class="m">${esc(summary(r))}</span></button><span class="nto">${to.length ? to.slice(0, 3).map((x) => `<span class="chip s">${esc(x)}</span>`).join('') + (to.length > 3 ? `<span class="mut sm">+${to.length - 3}</span>` : '') : `<span class="bad sm">${L('nNoCh')}</span>`}</span></div>`; };
  const kinds = () => Object.keys(defs || {}).filter((k) => k !== 'telegram'), noTg = () => !!defs && !defs.telegram;
  const html = () => {
    if (STORE.guest) return `<div class="tile pitch"><div><h2>${L('nPitch')}</h2><button class="btn pri big" data-act="gate" data-id="create">${L('makeAcc')}</button></div></div>`; if (!A) return `<p class="emp">${L('loading')}</p>`;
    const rs = rules(), used = new Set(rs.map((r) => r.ev)), left = Object.keys(EV).filter((k) => (k === 'own' || ['news', 'jobs', 'rate'].includes(k) || !used.has(k)) && (!EV[k].need || EV[k].need())), q = cfg().quiet;
    const other = `<div class="row wrap gap">${kinds().map((k) => `<button class="chip" data-act="nNew" data-id="${k}">${chLabel(k)}</button>`).join('')}</div>`;
    return `<div class="mgrid"><div class="side"><div class="tile">${A.channels.length ? `<h2>${L('nWhere')}</h2>${A.channels.map(chTile).join('')}<details class="gap"><summary>${L('nAddCh')}</summary><div class="row wrap gap">${noTg() ? '' : '<button class="chip" data-act="nTg">Telegram</button>'}</div>${other}</details>` : noTg() ? `<h2>${L('nWhere')}</h2><p class="mut gap0">${L('mgX')}</p>${other}` : `<h2>${L('nPitch')}</h2><p class="gap0">${L('nPitchX')}</p><div class="row gap"><button class="btn pri big" data-act="nTg">${L('nTgGo')}</button></div><p class="mut sm gap">${L('nOther')}</p>${other}`}</div>
<div class="tile"><h2>${L('nWhat')}</h2>${rs.map(ruleRow).join('')}<h3 class="gap">${L('nMore')}</h3><div class="row wrap gap">${left.map((k) => `<button class="chip" data-act="nAdd" data-id="${k}">${glyph(EV[k].icon)} ${L('e_' + k)}</button>`).join('')}</div></div></div>
<div class="side"><div class="tile"><h2>${L('nQuiet')}</h2><label class="mrow"><span class="grow">${q ? hm(q.from) + ' – ' + hm(q.to) : L('nOff')}</span><button class="btn s" data-act="nQuiet">${L('nChange')}</button></label><p class="mut sm gap0">${L('nQuietX')}</p><label class="mrow"><span class="grow">${L('nLock')}</span><input type="checkbox" class="swi" data-nlock ${A.locked ? 'checked' : ''}></label><p class="mut sm gap0">${L('nLockX')}</p></div>
<div class="tile"><h2>${L('nLast')}</h2>${A.log.slice(0, 12).map((x) => `<div class="mrow"><span class="grow">${x.ev === 'test' ? L('nTest') : COLS['e_' + x.ev] ? L('e_' + x.ev) : esc(x.ev)}<span class="m sm ${x.why ? 'bad' : 'mut'}">${esc(x.name)}${x.name ? ', ' : ''}${x.why ? esc(failText({ code: x.why })) : L('nOkRow')}</span></span><span class="mut sm num">${nice(dayAt(x.at))} ${hm(minAt(x.at))}</span></div>`).join('') || `<p class="emp">${L('nNothing')}</p>`}</div></div></div>`;
  };
  const paint_ = () => { if (V.view === 'alerts') fSet('alBody', html()); };
  const load = async () => { if (!STORE.account) return paint_(); try { defs ||= await ask('fields'); A = await ask('about'); } catch (e) { console.error(e.code || e); } paint_(); };
  const draw = () => { paint_(); load(); };

  /* ---------- forms: places ---------- */
  const busy = (f) => VAULT.busyForm(async () => { await f($('sheet').elements); });
  const link = (href, l, cls = 's') => `<a class="btn ${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${l}</a>`;
  S.nTg = () => show('nTg', '', head(L('nTgGo')) + `<ol class="tips"><li>${L('tg1')}<div class="gap0">${link('https://t.me/BotFather', L('tgOpen'))}</div></li><li>${L('tg2')}</li></ol><div class="g">${fld(L('tgToken'), `<input name="token" type="password" data-raw required autocomplete="off" maxlength="5000" placeholder="123456789:AAE…">`, 1)}${fld(L('tgName'), inp('bot', 'Ruznoma', 'maxlength="64"'), 1)}<div class="w">${box('auto', L('tgAuto'), true)}</div></div>` + foot(0, L('next_')));
  let find = 0;
  SAVE.nTg = () => busy(async (el) => {
    const auto_ = el.auto.checked, bot = el.bot.value, r = await ask('tgStart', el.token.value), q = qrcode(0, 'M'); q.addData(r.link); q.make(); const c = q.getModuleCount(); let d = ''; for (let y = 0; y < c; y++) for (let x = 0; x < c; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    show('nTgWait', '', head(L('tgStart'), esc(L('tgStartX', { b: '@' + r.user }))) + `<div class="qrow"><svg viewBox="-3 -3 ${c + 6} ${c + 6}" role="img" aria-label="${L('tQr')}"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000" shape-rendering="crispEdges"/></svg><div>${link(r.link, L('tgGo'), 'pri')}<p class="mut gap" role="status">${L('tgWait')}</p><p class="mut sm gap">${esc(L('tgHand', { c: r.code }))}</p></div></div><p class="mut sm gap" id="tgSet" role="status"></p><details class="gap"><summary>${L('tgKnow')}</summary><p class="mut sm gap0">${L('tgKnowX')}</p><div class="row gap"><input name="chat" maxlength="40" autocomplete="off" aria-label="${L('f_chat')}" placeholder="123456789"><button type="submit" class="btn pri">${L('tgConnect')}</button></div></details><div class="ft"><span class="grow"></span>${btn('cancel', L('cancel'))}</div>`);
    if (auto_) setup({ name: bot });
    clearInterval(find); let turn = false; find = setInterval(async () => { if (sheet?.kind !== 'nTgWait') return clearInterval(find); if (turn) return; turn = true; try { const x = await ask('tgFind'); if (x && sheet?.kind === 'nTgWait') { clearInterval(find); await joined(x.id); } } catch (e) { if (e.code !== 'offline') { clearInterval(find); if (sheet?.kind === 'nTgWait') shut(); say(failText(e)); } } finally { turn = false; } }, 2500);
  });
  // the chat number was typed: nothing to wait for
  SAVE.nTgWait = (v) => busy(async () => { const x = await ask('tgChat', v.chat); clearInterval(find); await joined(x.id); });
  const joined = async (id) => { let e = null; try { await ask('test', id, L('nTestX')); } catch (x) { e = x; } await load(); begin(id); if (e) say(failText(e)); };
  // name, picture and texts of the bot; what happened is written under the code
  const setup = async (o) => {
    const put = (h) => { const e = $('tgSet'); if (e) e.innerHTML = h; }, names = (l) => l.map((k) => L('tg_' + k)).join(', '); put(L('tgDoing'));
    try { const r = await ask('tgSetup', o), ok = Object.keys(r.done).filter((k) => !r.done[k]), no = Object.keys(r.done).filter((k) => r.done[k]); setupName = o; put(r.used ? `${L('tgUsed')} <button type="button" class="btn s" data-act="nTgForce">${L('tgForce')}</button>` : [ok.length && esc(L('tgDid', { x: names(ok) })), no.length && esc(L('tgNot', { x: names(no) }))].filter(Boolean).join(' ')); } catch (e) { put(esc(failText(e))); }
  };
  let setupName = {};
  const FIRST = { ntfy: () => ({ server: 'https://ntfy.sh', topic: 'ruznoma-' + [...crypto.getRandomValues(new Uint8Array(12))].map((b) => (b % 36).toString(36)).join('') }), email: () => ({ host: 'smtp.gmail.com', port: '465' }), matrix: () => ({ server: 'https://matrix.org' }) };
  S.nCh = (id, kind) => {
    const c = A.channels.find((x) => x.id === id), k = c?.kind || kind, v = c ? c.show : FIRST[k]?.() || {}; if (!defs?.[k]) return;
    // the topic of ntfy is shown once, because it has to be typed into the phone
    show('nCh', JSON.stringify([id || '', k]), head(esc(c?.name || chLabel(k)), k !== 'telegram' && COLS['cx_' + k] ? L('cx_' + k) : '') + `<div class="g">${defs[k].map(([n, secret, free]) => fld(L('f_' + n), n === 'port' ? sel('port', [['465', '465 (TLS)'], ['587', '587 (STARTTLS)']], v.port) : `<input name="${n}" ${secret && !(k === 'ntfy' && n === 'topic') ? 'type="password" data-raw' : `value="${esc(v[n] ?? '')}"`} autocomplete="off" maxlength="2000" ${c && secret ? `placeholder="${L('fKeep')}"` : ''} ${!free && !(c && secret) && !['server', 'to'].includes(n) ? 'required' : ''}>`, ['url', 'token', 'topic', 'server', 'secret'].includes(n))).join('')}${fld(L('fName_'), inp('name', c?.name || '', 'maxlength="40"'), 1)}</div>${k === 'telegram' ? `<div class="gap">${btn('nTgAgain', L('tgAgain'), 's')}<p class="mut sm gap0" id="tgSet" role="status"></p></div>` : ''}` + (c ? `<div class="ft">${btn('nDel', L('del'), 'bad')}<span class="grow"></span>${btn('cancel', L('cancel'))}<button class="btn pri" type="submit">${L('save')}</button></div>` : foot(0, L('next_'))));
  };
  SAVE.nCh = (v, id) => busy(async (el) => { const [old, kind] = JSON.parse(id), f = {}; for (const [n] of defs[kind]) f[n] = el[n].value; const r = await ask('save', { id: old || undefined, kind, name: v.name || (old ? '' : chLabel(kind)), fields: f }); try { await ask('test', r.id, L('nTestX')); } catch (e) { if (!old) await ask('remove', r.id).catch(() => {}); throw e; } await load(); if (old) { shut(); say(L('nTestOk')); } else begin(r.id); });
  S.nDel = (id) => { const c = A.channels.find((x) => x.id === id); show('nDel', id, head(esc(L('nRemove', { x: c.name || chLabel(c.kind) })), L('nRemoveX')) + `<div class="ft"><span class="grow"></span>${btn('cancel', L('cancel'))}<button class="btn bad" type="submit">${L('del')}</button></div>`); };
  SAVE.nDel = (_v, id) => busy(async () => { A = await ask('remove', id); for (const r of rules()) if (r.ch.includes(id)) save('alerts', { ...r, ch: r.ch.filter((c) => c !== id) }); shut(); paint_(); });
  // after a place is connected: what should come there. The usual ones are ticked already, so one click is enough
  const begin = (id) => { const have = rules(), l = Object.keys(EV).filter((k) => !['own', 'news', 'jobs', 'rate'].includes(k) && (!EV[k].need || EV[k].need())); show('nFirst', id, head(esc(L('nReady', { x: chName(id) }))) + `<div class="optl two">${l.map((k) => box('e_' + k, L('e_' + k), have.length ? have.some((r) => r.ev === k && r.on) : START.includes(k))).join('')}</div>` + foot(0, L('nDoneB'))); };
  SAVE.nFirst = (v, id) => { shut(); for (const k of Object.keys(EV)) if (v['e_' + k]) { const l = rules().filter((r) => r.ev === k); if (l.length) l.forEach((r) => save('alerts', { ...r, on: true, ch: [...new Set([...r.ch, id])] })); else make(k, [id]); } say(L('nTestOk')); paint_(); };

  /* ---------- forms: what is sent ---------- */
  let nr = 0; const make = (ev, ch, more = {}) => { const id = uid(); STORE.put('alerts', id, shape({ ev, on: true, ch, created: Date.now() + nr++, ...more })); return id; };
  const places = (ev) => [...(A?.channels || []).map((c) => [c.id, c.name || chLabel(c.kind)]), ...(EV[ev].desk ? [['desk', L('nDesk')]] : [])];
  const sampleV = (ev) => { const d = now().iso, b = { what: L('e_' + ev), time: '14:30', day: nice(add(d, 1)), n: 10, sum: MONEY.exact(120, MONEY.cur()), link: 'https://example.com/' }; if (ev === 'morning') b.what = morning(d); if (ev === 'evening') b.what = evening(d); if (ev === 'prayer') b.what = C('pr')[1]; if (ev === 'rate') Object.assign(b, { what: 'USD', sum: RATES.tjs.USD.toFixed(4) + ' TJS' }); if (ev === 'task') b.what = all('tasks').find(isOpen)?.t || L('task'); return b; };
  S.nRule = (id, ev) => {
    const r = id ? byId('alerts', id) : { id: '', ...shape({ ev, on: true, ch: (A?.channels || []).map((c) => c.id), created: 0 }) }; if (!r) return; const o = r.o, k = r.ev, g = [];
    if (k === 'task') g.push(fld(L('nLead'), sel('lead', [['', L('nOwnLead')], [0, L('nAtB')], ...[5, 10, 15, 30, 60, 120].map((n) => [n, L('nMinB', { n })])], o.lead)), fld(L('nWhich'), sel('which', [['all', L('nAll')], ['imp', L('nImp')]], o.which)));
    if (k === 'prayer') g.push(fld(L('nLead'), sel('lead', [[0, L('nAtB')], ...[5, 10, 15, 30, 60].map((n) => [n, L('nMinB', { n })])], o.lead), 1), `<div class="w row wrap">${C('pr').map((x, i) => box('pr' + i, x, o.pr.includes(i))).join('')}</div>`);
    if ('at' in o) g.push(fld(L('nAtTime'), inp('at', hm(o.at), TIME + ' required'))); if ('days' in o) g.push(fld(L('nBefore'), sel('days', [[0, L('nDay0')], ...[1, 2, 3, 7].map((n) => [n, L('nDaysB', { t: N('day', n) })])], o.days)));
    if ('wd' in o) g.push(`<div class="w"><span class="lab">${L('nDays')}</span><div class="row wrap">${C('w2').map((x, i) => box('wd' + i, x, o.wd.includes(i))).join('')}</div></div>`); if ('pct' in o) g.push(fld(L('nPct'), sel('pct', [50, 80, 90, 100].map((n) => [n, n + '%']), o.pct), 1)); if ('words' in o) g.push(fld(L('nWords'), inp('words', o.words, 'required'), 1));
    if ('cur' in o) g.push(fld(L('nRateCur'), sel('cur', Object.keys(RATES.tjs).filter((c) => c !== 'TJS'), o.cur)), fld(L('nRateDir'), sel('dir', [['up', L('nUp')], ['down', L('nDown')]], o.dir)), fld(L('nVal'), inp('val', o.val || '', `inputmode="decimal" required placeholder="${RATES.tjs[o.cur].toFixed(2)}"`), 1));
    const vars = EV[k].vars, pl = places(k);
    if (k === 'own' || vars.length) g.push(fld(L('nText'), `<textarea name="text" rows="${['morning', 'evening'].includes(k) ? 2 : 3}" maxlength="1000" ${k === 'own' ? 'required' : ''}>${esc(r.text || (k === 'own' ? '' : L('a_' + k)))}</textarea>`, 1), vars.length ? `<div class="w"><div class="row wrap gap0">${vars.map((x) => `<button type="button" class="chip" data-act="nVar" data-id="{${x}}">{${x}}</button>`).join('')}</div></div>` : '', `<div class="w"><span class="lab">${L('nPreview')}</span><div class="nprev" id="nPrev"></div></div>`);
    show('nRule', JSON.stringify([id || '', k]), head(L('e_' + k)) + `<div class="g">${g.join('')}<div class="w"><span class="lab">${L('nToWhere')}</span><div class="row wrap">${pl.map(([c, n]) => box('ch_' + c, esc(n), r.ch.includes(c))).join('') || `<span class="mut">${L('nNoCh')}</span>`}</div>${EV[k].desk || ['update'].includes(k) ? '' : ``}</div><div class="w">${box('loud', L('nLoud'), r.loud)}</div></div>` + `<div class="ft">${id ? btn('nRDel', L('del'), 'bad') + btn('nDup', L('nDup')) : ''}<span class="grow"></span>${btn('cancel', L('cancel'))}<button class="btn pri" type="submit">${L('save')}</button></div>`);
    preview();
  };
  const preview = () => { if (sheet?.kind !== 'nRule' || !$('nPrev')) return; const [, ev] = JSON.parse(sheet.id), t = $('sheet').elements.text?.value ?? '', r = { ev, text: t }, h = titleOf(r); $('nPrev').textContent = (h ? h + '\n' : '') + (t || ev !== 'own' ? textOf(r, sampleV(ev)) : ''); };
  $('sheet').addEventListener('input', preview);
  const read = (v, id, ev) => { const old = id ? byId('alerts', id) : null, o = {}, d = EV[ev].o; for (const k in d) if (k in v) o[k] = ['at'].includes(k) ? toMin(v[k]) : ['days', 'pct'].includes(k) ? +v[k] : k === 'lead' ? (v[k] === '' ? '' : +v[k]) : k === 'val' ? MONEY.num(v[k]) : v[k]; if ('pr' in d) o.pr = [0, 1, 2, 3, 4].filter((k) => v['pr' + k]); if ('wd' in d) o.wd = [0, 1, 2, 3, 4, 5, 6].filter((k) => v['wd' + k]); const text = (v.text || '') === L('a_' + ev) ? '' : v.text || ''; return shape({ ev, on: old ? old.on : true, created: old?.created || Date.now(), loud: v.loud, text, o, ch: Object.keys(v).filter((k) => k.startsWith('ch_') && v[k]).map((k) => k.slice(3)) }); };
  SAVE.nRule = (v, id) => { const [old, ev] = JSON.parse(id), f = $('sheet').elements, no = (e, m) => { e?.focus(); say(L(m)); }; if (ev === 'own' && !v.text) return no(f.text, 'nNeedT'); const r = read(v, old, ev); if ('words' in r.o && !wordsOf(r).length) return no(f.words, 'nNeedW'); if ('val' in r.o && !r.o.val) return no(f.val, 'nNeedV'); if ('wd' in r.o && !r.o.wd.length) return no(f.wd0, 'nNeedD'); shut(); STORE.put('alerts', old || uid(), r); atTime = 0; paint_(); };
  S.nQuiet = () => { const q = cfg().quiet || { from: 1380, to: 420 }; show('nQuiet', '', head(L('nQuiet'), L('nQuietX')) + `<div class="g"><div class="w">${box('on', L('turnOn'), true)}</div>${fld(L('nQFrom'), inp('from', hm(q.from), TIME))}${fld(L('nQTo'), inp('to', hm(q.to), TIME))}</div>` + foot()); };
  SAVE.nQuiet = (v) => { const a = toMin(v.from), b = toMin(v.to); shut(); setCfg({ quiet: v.on && a != null && b != null && a !== b ? { from: a, to: b } : null }); paint_(); };

  document.addEventListener('change', async (e) => { const id = e.target.dataset?.nrule; if (id) { const r = byId('alerts', id); if (r) save('alerts', { ...r, on: e.target.checked }); paint_(); } if (e.target.dataset?.nlock != null) { try { A = await ask('locked', e.target.checked); } catch (x) { say(failText(x)); } paint_(); } });
  const act = {
    nTg: () => S.nTg(), nNew: (e) => S.nCh('', e.dataset.id), nTgForce: () => setup({ ...setupName, force: true }), nTgAgain: () => setup({ id: JSON.parse(sheet.id)[0], force: true }), nEdit: (e) => S.nCh(e.dataset.id), nDel: () => { const id = JSON.parse(sheet.id)[0]; S.nDel(id); },
    nTest: async (e) => { e.disabled = true; try { A = await ask('test', e.dataset.id, L('nTestX')); say(L('nTestOk')); } catch (x) { say(failText(x)); } await load(); if (e.isConnected) e.disabled = false; },
    // one click for most; the ones that need a word or a number open their form
    nAdd: (e) => { const ev = e.dataset.id, ch = places(ev).map(([c]) => c); if (['own', 'news', 'jobs', 'rate'].includes(ev) || !ch.length) return S.nRule('', ev); const id = make(ev, ch); paint_(); say(L('nAdded', { x: L('e_' + ev) }), L('nChange'), () => S.nRule(id)); },
    nRule: (e) => S.nRule(e.dataset.id), nRDel: () => { const id = JSON.parse(sheet.id)[0], r = byId('alerts', id); shut(); STORE.put('alerts', id, null); paint_(); say(L('deleted', { x: L('e_' + r.ev) }), L('undo'), () => { save('alerts', r); paint_(); }); },
    nDup: () => { const r = byId('alerts', JSON.parse(sheet.id)[0]); shut(); const id = make(r.ev, r.ch, { ...bare(r), created: Date.now() }); paint_(); S.nRule(id); }, nQuiet: () => S.nQuiet(),
    nVar: (e) => { const t = $('sheet').elements.text; t.setRangeText(e.dataset.id, t.selectionStart, t.selectionEnd, 'end'); t.focus(); preview(); },
  };
  return { draw, act, shape, load, plan, happen, tick, EV, get state() { return A; } };
})();
