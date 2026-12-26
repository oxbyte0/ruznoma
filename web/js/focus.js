/* The focus timer. A profile says how long to work and rest and what surrounds it; a run is a row of blocks.
   The timer stops before the next prayer, logs the minutes to the day and the task, and keeps running when the page reloads. */
const F_KINDS = ['work', 'short', 'long'];
const PROFILE = (x) => { const n = (v, a, b, d) => (Number.isFinite(+v) ? Math.min(b, Math.max(a, Math.round(+v))) : d); return x && typeof x === 'object' && /^[\w-]{1,40}$/.test(x.id) ? { id: x.id, name: String(x.name || '').slice(0, 40), work: n(x.work, 5, 180, 25), short: n(x.short, 1, 60, 5), long: n(x.long, 1, 90, 15), rounds: n(x.rounds, 1, 8, 4), flow: x.flow === true, next: x.next === true, guard: x.guard !== false, sound: ['', 'brown', 'pink', 'rain', 'tick'].includes(x.sound) ? x.sound : '' } : null; };
const F_BUILT = [['classic', 25, 5, 15, 4], ['deep', 50, 10, 30, 3], ['long', 90, 20, 30, 2], ['study', 40, 10, 20, 3], ['gentle', 15, 5, 15, 4]].map(([id, work, short, long, rounds]) => ({ ...PROFILE({ id, work, short, long, rounds }), built: true })).concat({ ...PROFILE({ id: 'flow', work: 90, short: 5, long: 15, rounds: 1, flow: true }), built: true });
const profiles = () => [...F_BUILT, ...(cfg().fprofs || [])], profile = (id = cfg().fprof) => profiles().find((p) => p.id === id) || F_BUILT[0], pName = (p) => (p.built ? L('fp_' + p.id) : p.name || L('noName'));

let foc = null, fSel = '', fWant = '', fRate = null, fFull = false;
try { foc = JSON.parse(onDevice('focus') || 'null'); if (foc && !(F_KINDS.includes(foc.kind) && Number.isFinite(foc.len) && foc.len >= 0 && (foc.flow ? Number.isFinite(foc.from) : Number.isFinite(foc.end)))) foc = null; } catch { foc = null; }
let fRound = Math.max(1, +onDevice('fround') || 1);
const fKeep = () => onDevice('focus', foc ? JSON.stringify(foc) : '');
const fRoom = () => { const nx = nextPrayer(); return nx && profile().guard ? { nx, room: Math.floor(nx.left / 60) - 5 } : { nx: null, room: Infinity }; };
// seconds left, or seconds passed when the profile counts up
const fPassed = () => (foc.paused ?? (Date.now() - foc.from) / 1000), fLeft = () => (foc.flow ? Infinity : foc.paused ?? Math.max(0, (foc.end - Date.now()) / 1000)), fShown = () => (foc.flow ? fPassed() : Math.ceil(fLeft()));

const fStart = (kind = 'work') => {
  const p = profile(); audio(); let m = p[kind], cut = '';
  if (kind === 'work') { const { nx, room } = fRoom(); if (room < 5) return say(L('soonP', { p: nx.name, t: dur(nx.left / 60) })); if (room < m) { m = room; cut = nx.name; } }
  const flow = p.flow && kind === 'work', t = Date.now();
  foc = { kind, prof: p.id, task: kind === 'work' ? fSel : '', want: kind === 'work' ? fWant.slice(0, 200) : '', cut, ...(flow ? { flow: true, from: t, len: cut ? m * 60 : 0 } : { len: m * 60, end: t + m * MIN }) }; fRate = null; fKeep();
  if (foc.task) { const x = byId('tasks', foc.task); if (x?.status === 'todo') save('tasks', { ...x, status: 'doing' }); }
  NOISE.play(kind === 'work' ? p.sound : ''); fDraw(); if (cut) say(L('shortened', { t: dur(m), p: cut }));
};
const fNextKind = () => (fRound >= profile().rounds ? 'long' : 'short');
// ends the block: full when its time is over, otherwise the person ended it early
const fStop = (full) => {
  const f = foc, p = profile(f.prof); if (!f) return; foc = null; fKeep(); NOISE.stop();
  if (f.kind === 'work') {
    const sec = f.flow ? f.paused ?? (Date.now() - f.from) / 1000 : f.len - (full ? 0 : f.paused ?? Math.max(0, (f.end - Date.now()) / 1000)), m = Math.min(1440, Math.round(sec / 60));
    if (m > 0) { const at = full && f.paused == null && f.end ? f.end : Date.now(), d = dayAt(at); setDay(d, { focus: [...(dayOf(d).focus || []), { m, task: f.task, at, prof: f.prof, ...(f.want ? { want: f.want } : {}) }] }); const t = f.task && byId('tasks', f.task); if (t) save('tasks', { ...t, spent: (t.spent || 0) + m }); fRate = { d, at }; fWant = ''; say(L('logged', { t: dur(m) })); }
    fBreak = f.flow ? Math.max(3, Math.min(30, Math.round(m / 5))) : 0;
  } else { fBreak = 0; fRound = f.kind === 'long' ? 1 : fRound + 1; onDevice('fround', String(fRound)); }
  if (full) { cfg().sound && chime(); note(L(f.kind === 'work' ? 'focusOver' : 'breakOver')); ALERTS.happen('focus', String(Date.now()), { what: L(f.kind === 'work' ? 'focusOver' : 'breakOver') }); if (p.next) return fStart(f.kind === 'work' ? fNextKind() : 'work'); fReady = f.kind === 'work' ? 'break' : 'work'; } else fReady = f.kind === 'work' ? 'break' : 'work';
  render(); fDraw();
};
let fReady = 'work', fBreak = 0;
const fPause = () => {
  if (!foc) return; if (foc.paused != null) {
    if (foc.kind === 'work') { const { nx, room } = fRoom(); if (room < 1) return say(L('soonP', { p: nx.name, t: dur(nx.left / 60) })); if (!foc.flow) { foc.cut = ''; if (foc.paused > room * 60) { foc.len -= foc.paused - room * 60; foc.paused = room * 60; foc.cut = nx.name; } } }
    if (foc.flow) foc.from = Date.now() - foc.paused * 1000; else foc.end = Date.now() + foc.paused * 1000; delete foc.paused; if (foc.kind === 'work') NOISE.play(profile(foc.prof).sound);
  } else { foc.paused = foc.flow ? fPassed() : fLeft(); NOISE.stop(); } fKeep(); fDraw();
};

/* ---------- drawing ---------- */
// the whole run as blocks, each as wide as it is long; the one that runs fills up
const fTrack = () => { const p = profile(foc?.prof); if (p.flow) return ''; const b = []; for (let i = 1; i <= p.rounds; i++) { b.push(['work', i, p.work]); b.push(i === p.rounds ? ['long', i, p.long] : ['short', i, p.short]); } const at = b.findIndex(([k, i]) => i === Math.min(fRound, p.rounds) && (foc ? k === foc.kind : fReady === 'work' ? k === 'work' : k !== 'work')); return `<div class="track" role="img" aria-label="${esc(L('roundOf', { a: Math.min(fRound, p.rounds), b: p.rounds }))}">${b.map(([k, , m], i) => `<div class="${k}${i < at ? ' over' : ''}${i === at ? ' cur' : ''}" style="flex:${m}"><i></i><span class="num">${m}</span></div>`).join('')}</div>`; };
const fButtons = () => (foc ? `<button class="btn pri big" data-act="fpause">${L(foc.paused != null ? 'resume' : 'pause')}</button><button class="btn big" data-act="fstop">${L(foc.kind === 'work' ? 'finish' : 'endBreak')}</button>` : fReady === 'break' ? `<button class="btn pri big" data-act="fbreak">${L('takeBreakT', { t: dur(fBreak || profile()[fNextKind()]) })}</button><button class="btn big" data-act="fskip">${L('skipBreak')}</button>` : `<button class="btn pri big" data-act="fgo">${L('startFocus')}</button>`);
const fWords = () => { const p = profile(); if (foc) return foc.paused != null ? L('paused') : foc.kind !== 'work' ? L('brk') : foc.cut ? L('endsBefore', { p: foc.cut }) : foc.flow ? L('flowOn') : L('endsAt', { h: hm(minAt(foc.end)) }); if (fReady === 'break') return L('wellDone'); const { nx, room } = fRoom(); return !nx ? L('ready') : !p.flow && room < p.work && room >= 5 ? L('willStop', { t: dur(room), p: nx.name }) : L('freeUntil', { p: nx.name, t: dur(nx.left / 60) }); };
const fSet = (id, h) => { const e = $(id); if (e && e._h !== h) { const a = document.activeElement, k = e.contains(a) && a.dataset.act, t = e.contains(a) && a.id && /INPUT|TEXTAREA|SELECT/.test(a.tagName) ? { id: a.id, v: a.value, at: a.selectionStart } : null; e._h = h; e.innerHTML = h; if (t && $(t.id)) { const x = $(t.id); x.value = t.v; x.focus({ preventScroll: true }); try { x.setSelectionRange(t.at, t.at); } catch { /* a list has no caret */ } } else if (k) e.querySelector(`[data-act="${k}"],.pri`)?.focus({ preventScroll: true }); } };
const fClock = () => (foc ? clk(fShown()) : fReady === 'break' ? clk((fBreak || profile()[fNextKind()]) * 60) : profile().flow ? '00:00' : clk(profile().work * 60));
const fRateHtml = () => (fRate ? `<div class="frate"><span>${L('howFocused')}</span>${[1, 2, 3].map((n) => `<button class="btn s" data-act="frate" data-id="${n}">${L('rate' + n)}</button>`).join('')}</div>` : '');
const fDraw = () => {
  const p = profile(foc?.prof), on = !!foc, d = now().iso, dd = dayOf(d), tot = (dd.focus || []).reduce((a, f) => a + f.m, 0), goal = cfg().goal;
  // Today has a short form of the same timer
  $('tfLab').textContent = on ? L(foc.kind === 'work' ? 'focus' : 'brk') : L('focus') + ', ' + pName(p); $('tfGo').textContent = on ? L(foc.paused != null ? 'resume' : 'pause') : fReady === 'break' ? L('takeBreak') : L('start'); $('now').classList.toggle('run', on);
  fTick(); if (V.view === 'focus') {
    const T = [['timer', L('fTimerT')], ['cards', L('fCards')], ['stats', L('fStats')]]; fSet('fTabs', T.map(([k, l]) => `<button data-act="fTab" data-id="${k}" aria-pressed="${V.ft === k}">${l}</button>`).join(''));
    $('fTimer').hidden = V.ft !== 'timer'; $('fBody').hidden = V.ft === 'timer'; $('fSub').textContent = L('focusToday', { t: dur(tot) });
    if (V.ft === 'cards') STUDY.draw(); else if (V.ft === 'stats') fSet('fBody', fStats());
    else {
      const ts = all('tasks').filter(isOpen).sort((a, b) => (b.date === d) - (a.date === d) || rank(a, b)), v = foc?.task || fSel;
      fSet('fStage', `<div class="fhead"><span id="fKind">${esc(on && foc.kind !== 'work' ? L('brk') : pName(p))}</span><button class="btn s ico" data-act="ffull" aria-label="${L('fullScreen')}" title="${L('fullScreen')}">${icon('full')}</button></div><div class="fbig num" id="fBig"></div><p class="fmsg" id="fMsg"></p>${fTrack()}<div class="fbtns">${fButtons()}</div>${fRateHtml()}
<div class="fform"><label><span>${L('focusTask')}</span><select id="fTask" ${on ? 'disabled' : ''}>${opt([['', L('noTask')], ...ts.map((x) => [x.id, x.t])], ts.some((x) => x.id === v) ? v : '')}</select></label><label><span>${L('fWant')}</span><input id="fWantI" maxlength="200" autocomplete="off" placeholder="${L('fWantH')}" value="${esc(on ? foc.want || '' : fWant)}" ${on ? 'disabled' : ''}></label></div>
<form class="inl" id="fMind"><input id="fMindI" maxlength="300" autocomplete="off" aria-label="${L('fMind')}" placeholder="${L('fMindH')}"><button class="btn" type="submit">${L('setAside')}</button></form>`);
      const mine = (id) => id === (foc?.prof || cfg().fprof), cur = profile(foc?.prof);
      fSet('fSide', `<div class="tile"><div class="sh"><h2 class="grow">${L('fProfiles')}</h2><button class="btn s" data-act="fprof">${L('newProfile')}</button></div><div class="plst" role="radiogroup" aria-label="${L('fProfiles')}">${profiles().map((x) => `<div class="pr${mine(x.id) || cur.id === x.id ? ' on' : ''}"><button class="tb" role="radio" aria-checked="${cur.id === x.id}" data-act="fpick" data-id="${esc(x.id)}" ${on ? 'disabled' : ''}><span class="t">${esc(pName(x))}</span><span class="m num">${x.flow ? L('flowShort') : [x.work, x.short, x.long].join(' / ') + ' ' + C('hm')[1].trim() + ', ×' + x.rounds}</span></button><button class="btn s ico quiet" data-act="fprof" data-id="${esc(x.id)}" aria-label="${esc(L('editX', { x: pName(x) }))}">${icon('set')}</button></div>`).join('')}</div></div>
<div class="tile"><div class="sh"><h2 class="grow">${L('fSound')}</h2></div><div class="seg wrapseg">${[['', L('none')], ['brown', L('sBrown')], ['pink', L('sPink')], ['rain', L('sRain')], ['tick', L('sTick')]].map(([k, l]) => `<button data-act="fsound" data-id="${k}" aria-pressed="${(NOISE.on || cur.sound) === k}">${l}</button>`).join('')}</div></div>
<div class="tile"><div class="sh"><h2 class="grow">${L('fGoal')}</h2><button class="btn s" data-act="fgoal">${L('edit')}</button></div><p class="goalp"><b class="num">${dur(tot)}</b> <span class="mut">${goal ? L('ofGoal', { t: dur(goal) }) : ''}</span></p>${goal ? `<div class="bg"><i style="width:${Math.min(100, (tot / goal) * 100)}%"></i></div>` : ''}${(dd.focus || []).slice(-5).reverse().map((f) => { const t = f.task && byId('tasks', f.task); return `<div class="mrow"><span class="grow">${esc(t ? t.t : f.want || L('noTask'))}<span class="m mut sm">${f.at ? hm(minAt(f.at) - f.m) + '–' + hm(minAt(f.at)) : ''}${f.q ? ', ' + L('rate' + f.q).toLowerCase() : ''}</span></span><b class="num">${dur(f.m)}</b></div>`; }).join('')}</div>`);
      fTick();
    }
  }
  if (fFull) fSet('fFull', `<div class="fin"><p class="fw" id="ffKind"></p><div class="fbig num" id="ffBig"></div><p class="fmsg" id="ffMsg"></p>${fTrack()}<p class="fwant">${esc(foc?.want || (foc?.task && byId('tasks', foc.task)?.t) || '')}</p><div class="fbtns">${fButtons()}<button class="btn big" data-act="ffull">${L('leaveFull')}</button></div>${fRateHtml()}</div>`); $('fFull').hidden = !fFull; if (fFull) fTick();
};
// once a second. A long silence means the computer slept: a block that counts up must not count the sleep
let fSeen = Date.now();
const fTick = () => {
  const gap = Date.now() - fSeen; fSeen = Date.now(); if (foc?.flow && foc.paused == null && gap > 12e4) { foc.from = Math.min(Date.now(), foc.from + gap); fKeep(); }
  const put = (id, x) => { const e = $(id); if (e && e.textContent !== x) e.textContent = x; }, t = fClock(), w = fWords();
  put('tfBig', t); put('fBig', t); put('fMsg', w); put('ffBig', t); put('ffMsg', w); put('ffKind', foc && foc.kind !== 'work' ? L('brk') : pName(profile(foc?.prof)));
  if (!foc) return; const part = foc.flow ? 0 : 1 - fLeft() / foc.len; document.querySelectorAll('.track .cur i').forEach((e) => { e.style.transform = `scaleX(${Math.max(0, Math.min(1, part))})`; });
  if (!STORE.ready || foc.paused != null) return; if (!foc.flow && fLeft() <= 0) fStop(true); else if (foc.flow && foc.len && fPassed() >= foc.len) fStop(true);
};

/* ---------- statistics ---------- */
const fStats = () => {
  const d = now().iso, days = Array.from({ length: 84 }, (_, i) => add(d, i - 83 + (6 - dow(d)))), S_ = (x) => (dayOf(x).focus || []).reduce((a, f) => a + f.m, 0), top = Math.max(60, ...days.map(S_)), last = Array.from({ length: 30 }, (_, i) => add(d, i - 29)).flatMap((x) => (dayOf(x).focus || []).map((f) => ({ ...f, d: x })));
  if (!last.length && !days.some(S_)) return `<div class="tile"><p class="emp">${L('noStats')}</p></div>`;
  const sum = last.reduce((a, f) => a + f.m, 0), hrs = Array(24).fill(0), good = Array(24).fill(0), gN = Array(24).fill(0), byP = {}, byT = {};
  for (const f of last) { if (f.at) { const h = Math.floor((((minAt(f.at) - f.m / 2) % 1440) + 1440) % 1440 / 60); hrs[h] += f.m; if (f.q) { good[h] += f.q; gN[h]++; } } const p = f.prof || ''; (byP[p] ||= { m: 0, q: 0, n: 0 }).m += f.m; if (f.q) { byP[p].q += f.q; byP[p].n++; } const t = f.task && byId('tasks', f.task), k = t?.proj || ''; byT[k] = (byT[k] || 0) + f.m; }
  const hx = Math.max(1, ...hrs), best = good.map((g, h) => [gN[h] >= 3 ? g / gN[h] : 0, h]).sort((a, b) => b[0] - a[0])[0], act = new Set(last.map((f) => f.d)).size;
  const bar = (l, v, m, r) => `<div class="cat"><div class="row"><span class="grow">${l}</span><span class="num">${r}</span></div><div class="bg"><i style="width:${(v / m) * 100}%"></i></div></div>`;
  return `<div class="figs">${[[dur(sum), L('in30')], [dur(act ? sum / act : 0), L('perActive')], [String(last.length), L('sessionsW')], [dur(Math.max(0, ...last.map((f) => f.m))), L('longest')]].map(([v, l]) => `<div><b class="num">${v}</b><span>${l}</span></div>`).join('')}</div>
<div class="two"><div class="tile"><h2>${L('last12')}</h2><div class="heat">${days.map((x) => { const v = S_(x); return `<i class="h${v ? Math.min(4, Math.ceil((v / top) * 4)) : 0}${x > d ? ' fut' : ''}" title="${esc(nice(x) + ': ' + dur(v))}"></i>`; }).join('')}</div></div>
<div class="tile"><h2>${L('byHour')}</h2><div class="hours">${hrs.map((v, h) => `<div title="${p2(h)}:00, ${esc(dur(v))}"><i style="height:${(v / hx) * 100}%"></i>${h % 6 ? '' : `<span class="num">${p2(h)}</span>`}</div>`).join('')}</div>${best[0] ? `<p class="gap">${esc(L('bestHour', { a: p2(best[1]) + ':00', b: p2((best[1] + 1) % 24) + ':00' }))}</p>` : `<p class="mut sm gap">${L('rateMore')}</p>`}</div>
<div class="tile"><h2>${L('byProject')}</h2>${Object.entries(byT).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => bar(k ? '#' + esc(k) : L('noProject'), v, Math.max(...Object.values(byT)), dur(v))).join('')}</div>
<div class="tile"><h2>${L('byProfile')}</h2>${Object.entries(byP).sort((a, b) => b[1].m - a[1].m).map(([k, v]) => bar(k ? esc(pName(profile(k))) : L('other'), v.m, Math.max(...Object.values(byP).map((x) => x.m)), dur(v.m) + (v.n ? ', ' + L('rate' + Math.round(v.q / v.n)).toLowerCase() : ''))).join('')}</div></div>`;
};

/* ---------- sound made on the computer, no files ---------- */
const NOISE = (() => {
  let src = null, gain = null, tick = 0, on = '';
  const make = (kind) => {
    const n = ac.sampleRate * 10, fade = ac.sampleRate, b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) {
      const x = new Float32Array(n + fade); let last = 0, p = [0, 0, 0, 0, 0, 0, 0], drop = 0;
      for (let i = 0; i < x.length; i++) { const w = Math.random() * 2 - 1; if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; x[i] = last * 3; } else { p[0] = 0.99886 * p[0] + w * 0.0555179; p[1] = 0.99332 * p[1] + w * 0.0750759; p[2] = 0.969 * p[2] + w * 0.153852; p[3] = 0.8665 * p[3] + w * 0.3104856; p[4] = 0.55 * p[4] + w * 0.5329522; p[5] = -0.7616 * p[5] - w * 0.016898; const v = p.reduce((a, y) => a + y, 0) + w * 0.5362; p[6] = w * 0.115926; if (kind === 'pink') x[i] = v * 0.1; else { if (Math.random() < 0.0009) drop = 0.5 + Math.random() * 0.5; drop *= 0.985; x[i] = v * 0.055 + w * drop * 0.16; } } }
      const o = b.getChannelData(c); for (let i = 0; i < n; i++) o[i] = i < fade ? x[i] * Math.sqrt(i / fade) + x[n + i] * Math.sqrt(1 - i / fade) : x[i];   // the end runs into the start, so the loop has no seam
    }
    return b;
  };
  const stop = () => { on = ''; clearInterval(tick); tick = 0; if (src) { const s = src, g = gain; g.gain.setTargetAtTime(0, ac.currentTime, 0.3); setTimeout(() => { try { s.stop(); } catch { /* ended already */ } }, 1500); src = null; } };
  const play = (kind) => {
    stop(); if (!kind) return; audio(); if (!ac) return; on = kind;
    if (kind === 'tick') { const beat = () => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime; o.frequency.value = 1900; o.connect(g).connect(ac.destination); g.gain.setValueAtTime(0.035, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03); o.start(t); o.stop(t + 0.04); }; tick = setInterval(beat, 1000); return; }
    src = ac.createBufferSource(); src.buffer = make(kind); src.loop = true; gain = ac.createGain(); gain.gain.value = 0; gain.gain.setTargetAtTime(0.5, ac.currentTime, 0.6); src.connect(gain).connect(ac.destination); src.start();
  };
  return { play, stop, get on() { return on; } };
})();

/* ---------- actions ---------- */
const setFull = (x) => { fFull = x; DESK.full(x).catch(console.error); $('app').inert = x; fDraw(); if (x) $('fFull').querySelector('.btn')?.focus(); };
const FACT = {
  fTab: (e) => { V.ft = e.dataset.id; paint(); }, fgo: () => { if (!foc) fStart(); }, tfGo: () => (foc ? fPause() : fReady === 'break' ? FACT.fbreak() : fStart()), fpause: fPause, fstop: () => fStop(false),
  fbreak: () => { if (foc) return; const k = fNextKind(), b = fBreak; fStart(k); if (b) { foc.len = b * 60; foc.end = Date.now() + b * MIN; fKeep(); fTick(); } }, fskip: () => { fRound = fRound >= profile().rounds ? 1 : fRound + 1; onDevice('fround', String(fRound)); fReady = 'work'; fBreak = 0; fDraw(); },
  fpick: (e) => { if (foc) return; setCfg({ fprof: e.dataset.id }); fRound = 1; onDevice('fround', '1'); fReady = 'work'; fDraw(); }, fprof: (e) => S.fprof(e.dataset.id), fgoal: () => S.fgoal(), ffull: () => setFull(!fFull),
  // a click tries the sound at once; while a block runs it is also kept for the profile, when it is the person's own
  fsound: (e) => { const k = e.dataset.id, p = profile(); if (!p.built) setCfg({ fprofs: cfg().fprofs.map((x) => (x.id === p.id ? { ...x, sound: k } : x)) }); NOISE.play(k); fDraw(); },
  frate: (e) => { const r = fRate; fRate = null; if (r) setDay(r.d, { focus: dayOf(r.d).focus.map((f) => (f.at === r.at ? { ...f, q: +e.dataset.id } : f)) }); fDraw(); },
};
document.addEventListener('change', (e) => { if (e.target.id === 'fTask') fSel = e.target.value; });
document.addEventListener('input', (e) => { if (e.target.id === 'fWantI') fWant = e.target.value; });
// a thought that comes up during work becomes a task without a date
document.addEventListener('submit', (e) => { if (e.target.id !== 'fMind') return; e.preventDefault(); const i = $('fMindI'), s = i.value.trim(); if (!s) return; const t = { ...bare(parse('')), t: s, id: uid() }; save('tasks', t); i.value = ''; say(L('asideOk'), L('undo'), () => STORE.put('tasks', t.id, null)); });
document.addEventListener('keydown', (e) => { if (fFull && e.key === 'Escape') { e.preventDefault(); setFull(false); } });
