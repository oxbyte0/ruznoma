/* Learning the Quran by heart: the plan, the daily session, and practice with verses that are easy to mix up.
   What is due comes from FSRS, as with study cards; how much of it fits into a day comes from hifz-plan.js. */
const HIFZ = (() => {
  const H = HPLAN, SCHED = FSRS.fsrs({ request_retention: 0.9, enable_fuzz: true, maximum_interval: 120 }), EVEN = FSRS.fsrs({ request_retention: 0.9, enable_fuzz: false, maximum_interval: 120 });
  let steps = null; const stepsNow = () => (steps ||= H.stepsOf(EVEN, FSRS.createEmptyCard(new Date()), FSRS.Rating.Good, Date.now()));
  const plan = () => cfg().hifz, id = (s, a) => s + ':' + a, part = (k) => k.split(':').map(Number), nameOf = (k) => { const [s, a] = part(k); return FAITH.name(s) + ' ' + s + ':' + a; };
  const text = (k) => { const [s, a] = part(k); return FAITH.Q[s - 1][a - 1]; };
  const mem = (s) => STORE.get('hifz', String(s))?.v || {}, listOf = (p = plan()) => (p ? p.list : []);
  const wcount = {}, words = (k) => (wcount[k] ||= CLOSEST.words(text(k)).length);
  // the verses of a plan in the order they are learned, each with what is remembered about it
  const verses = (list = listOf()) => list.flatMap((s) => { const m = mem(s); return FAITH.Q[s - 1].map((_, i) => ({ k: id(s, i + 1), w: words(id(s, i + 1)), s: m[i + 1] || null })); });
  const live = (s) => (s ? { due: new Date(s.due), stability: s.stability, difficulty: s.difficulty, scheduled_days: s.days, elapsed_days: 0, reps: s.reps, lapses: s.lapses, learning_steps: s.steps, state: s.state, last_review: new Date(s.last) } : FSRS.createEmptyCard(new Date()));
  const flat = (x, born) => ({ due: +x.due, stability: x.stability, difficulty: x.difficulty, reps: x.reps, lapses: x.lapses, state: x.state, steps: x.learning_steps, days: x.scheduled_days, last: +x.last_review, born });
  const put = (k, s) => { const [su, a] = part(k), v = { ...mem(su) }; if (s) v[a] = s; else delete v[a]; STORE.put('hifz', String(su), { v }); };
  const did = () => dayOf(now().iso).hz || { n: 0, sec: 0 };
  const today = (vs = verses()) => { const p = plan(); return H.today(vs, { limit: p.mins * 60, spent: did().sec, now: Date.now(), end: msOf(add(now().iso, 1), 0), sp: p.sp }); };
  const ends = (list, mins, sp) => H.forecast(verses(list), { limit: mins * 60, now: Date.now(), sp, steps: stepsNow() });
  const fcText = (n) => (n === null ? L('hzFcNo') : n ? L('hzFc', { d: dayMonth(add(now().iso, n - 1)) + ' ' + add(now().iso, n - 1).slice(0, 4) }) : L('hzAllDone'));

  /* ---------- similar verses ---------- */
  let near = null; const loadNear = async () => { if (near) return; near = {}; try { near = await fetch('data/similar.json').then((x) => x.json()); } catch (e) { console.error(e); } if (V.view === 'prayer' && V.pt === 'hifz') draw(); };
  const closeTo = (k) => (near?.[k] || []).map((x) => ({ k: x.replace('~', ''), found: x[0] === '~' }));
  const ar = (h, cls = '') => `<p class="ar ${cls}" lang="ar" dir="rtl">${h}</p>`;
  // the words that differ from the other verse stand out; the verse itself is whole
  const marked = (k, other) => { const m = CLOSEST.compare(text(k), text(other))[0]; let i = 0; return String(text(k)).split(/\s+/).map((w) => (CLOSEST.flat(w) ? (m[i++] ? esc(w) : `<mark>${esc(w)}</mark>`) : esc(w))).join(' '); };
  const pair = (a, b, found) => `<div class="cmp"><div><b class="num">${esc(nameOf(a))}</b>${ar(marked(a, b))}</div><div><b class="num">${esc(nameOf(b))}</b>${found ? ` <span class="mut sm">${L('hzFound')}</span>` : ''}${ar(marked(b, a))}</div></div>`;
  S.hzClose = (k) => show('hzClose', k, head(L('hzClose') + ':', esc(nameOf(k))) + closeTo(k).map((x) => pair(k, x.k, x.found)).join('') + `<p class="mut sm gap">${L('simDraft')}</p><div class="ft"><span class="grow"></span>${btn('cancel', L('close'), 'pri')}</div>`);
  const closeLine = (k) => { const l = closeTo(k); return l.length ? `<button class="btn s quiet" data-act="hzClose" data-id="${k}">${L('hzClose')}: ${l.slice(0, 3).map((x) => x.k).join(', ')}${l.length > 3 ? ' …' : ''}</button>` : ''; };

  /* ---------- the session ---------- */
  let mode = '', cur = null, kind = '', step = 0, reads = 0, hints = 0, open = false, began = 0, back_ = null, latin = false;
  const nextOne = (more) => {
    const vs = verses(), p = today(vs), t = Date.now(), soon = (v) => v.s.state !== 2 && v.s.due > t; let l = [...p.old, ...p.recent]; l = [...l.filter((v) => !soon(v)), ...p.fresh, ...l.filter(soon)];
    if (!l.length && more) { const v = vs.find((x) => !x.s); if (v) l = [v]; }
    cur = l[0] || null; kind = !cur ? '' : !cur.s ? 'new' : p.old.includes(cur) ? 'old' : 'recent'; step = kind === 'new' ? 0 : 3; reads = 0; hints = 0; open = false; began = Date.now(); if (!cur) mode = '';
  };
  const grade = (g) => {
    if (!cur || !open) return; const p = plan(), took = Math.min((Date.now() - began) / 1000, 900), what = cur.s ? 'r' : 'n', planned = cur.s ? H.costOld(cur.w, p.sp) : H.costNew(cur.w, p.sp), r = SCHED.next(live(cur.s), new Date(), H.gradeOf(g, hints));
    back_ = { k: cur.k, s: cur.s, hz: did(), sp: p.sp }; put(cur.k, flat(r.card, cur.s?.born ?? Date.now()));
    const d = did(); setDay(now().iso, { hz: { n: d.n + 1, sec: Math.round(d.sec + Math.min(took, planned * 2)) }, read: true });
    if (took > 3) setCfg({ hifz: { ...plan(), sp: H.learn(p.sp, what, planned, took) } }); nextOne(); draw();
  };
  const undoOne = () => { if (!back_) return; put(back_.k, back_.s); setDay(now().iso, { hz: back_.hz }); setCfg({ hifz: { ...plan(), sp: back_.sp } }); back_ = null; mode = 'go'; nextOne(); draw(); };
  // every second word stays, the others leave a gap of the same length
  const half = (t) => String(t).split(/\s+/).map((w, i) => (i % 2 ? `<span class="gapw">${'ـ'.repeat(Math.min(6, CLOSEST.flat(w).length))}</span>` : esc(w))).join(' ');
  const session = () => {
    const [s, a] = part(cur.k), t = text(cur.k), left = today(), prev = a > 1 ? id(s, a - 1) : '', tr = FAITH.trOf(s, a - 1), done = did(), all_ = left.old.length + left.recent.length + left.fresh.length;
    const body = kind === 'new' && step === 0 ? `<p class="mut">${L('hzRead')}</p>${ar(esc(t), 'big')}${latin ? `<p class="tr">${esc(TRANSLIT.verse(t))}</p>` : ''}${tr ? `<p class="trv">${esc(tr)}</p>` : ''}<div class="fbtns"><button class="btn pri big" data-act="hzRead">${L('hzReadN', { a: reads })}</button><button class="btn big" data-act="hzSkip">${L('hzSkip')}</button></div>`
      : kind === 'new' && step === 1 ? `<p class="mut">${L('hzHalf')}</p>${ar(half(t), 'big')}<div class="fbtns"><button class="btn pri big" data-act="hzSaid">${L('hzSaid')}</button></div>`
        : `<p class="mut">${prev ? L('hzPrev') : L('hzBegin')}</p>${prev ? ar(esc(text(prev)), 'prev') : ''}${open ? ar(esc(t), 'big') + (latin ? `<p class="tr">${esc(TRANSLIT.verse(t))}</p>` : '') + (tr ? `<p class="trv">${esc(tr)}</p>` : '') + closeLine(cur.k) + `<div class="grades">${[1, 2, 3, 4].map((g) => `<button class="btn big g${g}" data-act="hzGrade" data-id="${g}" ${hints && g > 2 ? 'disabled' : ''}>${L('hz' + g)}</button>`).join('')}</div>`
          : `${hints ? ar(CLOSEST.cut(t).slice(0, hints).map(esc).join(' ') + ' …', 'big') : `<p class="gap">${L('hzSay')}</p>`}<div class="fbtns"><button class="btn pri big" data-act="hzShow">${L('hzShow')}</button><button class="btn big" data-act="hzHint">${L('hzHint')}</button></div>`}`;
    return `<div class="tile w12 cardv hzs"><div class="fhead"><b>${esc(nameOf(cur.k))}</b><span class="mut">${L({ new: 'hzNew', old: 'hzOld', recent: 'hzRecent' }[kind])}</span><span class="grow"></span><span class="mut num">${L('leftN', { n: all_ })}, ${dur(done.sec / 60)}</span><button class="btn s" data-act="hzLatin" aria-pressed="${latin}">${L('hzLatin')}</button><button class="btn s" data-act="hzUndo" ${back_ ? '' : 'disabled'}>${L('undo')}</button><button class="btn s ico" data-act="hzStop" aria-label="${L('close')}">${icon('x')}</button></div>${body}</div>`;
  };

  /* ---------- practice with similar verses ---------- */
  let sim = null; const rnd = (n) => { const x = new Uint32Array(1); crypto.getRandomValues(x); return x[0] % n; }, mix = (l) => { const a = [...l]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pool = () => { const vs = verses().filter((v) => near?.[v.k]), kn = vs.filter((v) => v.s); return (kn.length >= 5 ? kn : vs).map((v) => v.k); };
  // options hold only what is really written in the Quran; an option that would also be right is left out
  const question = (k) => {
    const t = text(k), l = closeTo(k).map((x) => x.k), start = l.map((x) => [x, CLOSEST.same(t, text(x))]).filter(([, n]) => n >= 2), cutT = CLOSEST.cut(t), rest = (y, n) => CLOSEST.cut(text(y)).slice(n, n + 7).join(' ');
    if (start.length) { const n = Math.max(...start.map(([, x]) => x)), right = rest(k, n), wrong = [...new Set(start.filter(([, x]) => x === n).map(([x]) => rest(x, n)))].filter((x) => x && CLOSEST.words(x).join() !== CLOSEST.words(right).join()); if (right && wrong.length) return { k, type: 'next', shown: cutT.slice(0, n).join(' '), at: start.find(([, x]) => x === n)[0], options: mix([[right, 1], ...wrong.slice(0, 3).map((x) => [x, 0])]) }; }
    const other = l.filter((x) => CLOSEST.words(text(x)).join() !== CLOSEST.words(t).join()); if (!other.length) return null;
    return { k, type: 'where', shown: t, at: other[0], options: mix([[nameOf(k), 1], ...mix(other).slice(0, 3).map((x) => [nameOf(x), 0])]) };
  };
  const newSim = () => { const p = pool(); for (let i = 0; i < 40; i++) { const q = question(p[rnd(p.length)]); if (q && (q.k !== sim?.k || p.length < 3)) { sim = { ...q, n: sim?.n || 0, ok: sim?.ok || 0, pick: -1 }; return true; } } return false; };
  const simView = () => {
    const q = sim, done = q.pick >= 0; return `<div class="tile w12 cardv hzs"><div class="fhead"><b>${L('simT')}</b><span class="grow"></span>${q.n ? `<span class="mut num">${L('ofN', { a: q.ok, b: q.n })}</span>` : ''}<button class="btn s ico" data-act="hzStop" aria-label="${L('close')}">${icon('x')}</button></div>
<p class="mut">${q.type === 'next' ? `<b>${esc(nameOf(q.k))}</b>. ${L('simQ')}` : L('simW')}</p>${ar(esc(q.shown) + (q.type === 'next' ? ' …' : ''), 'big')}<div class="opts">${q.options.map(([o, ok], i) => `<button class="btn ${done ? (ok ? 'right' : i === q.pick ? 'wrong' : '') : ''}" data-act="simPick" data-id="${i}" ${done ? 'disabled' : ''}>${q.type === 'next' ? `<span class="ar" lang="ar" dir="rtl">${esc(o)}</span>` : esc(o)}</button>`).join('')}</div>
${done ? `<p class="gap" role="status"><b>${q.options[q.pick][1] ? L('simYes') : L('simIs')}</b></p>${pair(q.k, q.at, closeTo(q.k).find((x) => x.k === q.at)?.found)}<div class="fbtns"><button class="btn pri big" data-act="simNext">${L('simNext')}</button></div>` : ''}</div>`;
  };

  /* ---------- the plan ---------- */
  const MINS = [10, 15, 20, 30, 45, 60, 90, 120], readForm = (v) => { const a = +v.from, b = +v.to, up = v.order === 'start', r = (x, y) => Array.from({ length: Math.abs(y - x) + 1 }, (_, i) => Math.min(x, y) + i); let l = v.what === 'one' ? [a] : v.what === 'juz' ? r(78, 114) : v.what === 'all' ? r(1, 114) : r(a, b); if (!up) l = l.reverse(); return l; };
  const pick = () => { const v = fv(), f = $('sheet').elements; f.to.closest('label').hidden = v.what !== 'range'; f.from.closest('label').hidden = !['one', 'range'].includes(v.what); f.order.closest('label').hidden = v.what === 'one'; const l = readForm(v); if (!l.every((s) => s >= 1 && s <= 114)) return; const n = l.reduce((x, s) => x + FAITH.Q[s - 1].length, 0); $('hzFc').textContent = N('verse', n) + '. ' + fcText(ends(l, +v.mins, plan()?.sp)); };
  S.hifz = () => {
    if (!FAITH.Q) return; const p = plan(), names = DEEN.names.map((_, i) => [i + 1, i + 1 + '. ' + FAITH.name(i + 1)]), l = p?.list || [114], lo = Math.min(...l), hi = Math.max(...l), what = l.length === 1 ? 'one' : l.length === 114 ? 'all' : lo === 78 && hi === 114 ? 'juz' : 'range';
    show('hifz', '', head(L(p ? 'hzChange' : 'hzMake')) + `<div class="g">${fld(L('hzWhat'), sel('what', [['one', L('hzOne')], ['juz', L('hzJuz')], ['range', L('hzRange')], ['all', L('hzAll')]], what), 1)}${fld(L('hzFrom'), sel('from', names, what === 'one' ? l[0] : lo))}${fld(L('hzTo'), sel('to', names, hi))}${fld(L('hzOrder'), sel('order', [['end', L('hzEnd')], ['start', L('hzStart')]], l.length > 1 && l[0] < l[1] ? 'start' : 'end'))}${fld(L('hzMins'), sel('mins', MINS.map((n) => [n, L('minN', { n })]), p?.mins || 20))}</div><p class="gap" id="hzFc" role="status"></p><p class="mut sm gap0">${L('hzFcN')}</p>` + foot()); pick();
  };
  $('sheet').addEventListener('change', () => { if (sheet?.kind === 'hifz') pick(); });
  SAVE.hifz = (v) => { const list = readForm(v), old = plan(); setCfg({ hifz: { list, mins: +v.mins, from: old?.from || now().iso, sp: old?.sp || null } }); V.pt = 'hifz'; paint(); };

  const ready_ = (s) => { const m = mem(s), n = FAITH.Q[s - 1].length; let k = 0; for (let i = 1; i <= n; i++) if (m[i]?.state === 2) k++; return [k, n]; };
  const whole = () => (FAITH.Q ? DEEN.names.map((_, i) => i + 1).filter((s) => { const [a, b] = ready_(s); return a === b; }) : []);
  const home = () => {
    const p = plan(); if (!p) return `<div class="tile w12 pitch"><div><h2>${L('hzT')}</h2><p>${L('hzX')}</p><div class="row wrap gap"><button class="btn pri big" data-act="hzPlan">${L('hzMake')}</button></div></div></div>`;
    const vs = verses(), t = today(vs), kn = vs.filter((v) => v.s).length, n = t.old.length + t.recent.length + t.fresh.length, f = H.forecast(vs, { limit: p.mins * 60, now: Date.now(), sp: p.sp, steps: stepsNow(), skip: did().sec ? 1 : 0 }), d = did(), weak = vs.filter((v) => v.s?.lapses > 1).sort((a, b) => b.s.lapses - a.s.lapses).slice(0, 8), sims = near ? vs.filter((v) => near[v.k]).length : 0;
    return `<div class="w7 side"><div class="tile"><div class="sh"><h2 class="grow">${L('hzToday')}</h2><button class="btn s" data-act="hzPlan">${L('hzChange')}</button></div>${n ? `<div class="trio"><div><b class="num">${t.old.length}</b><span>${L('hzOld')}</span></div><div><b class="num">${t.recent.length}</b><span>${L('hzRecent')}</span></div><div><b class="num">${t.fresh.length}</b><span>${L('hzNew')}</span></div></div>` : `<p>${L('hzOk')}</p>`}
${t.later ? `<p class="gap">${L('hzLater', { n: N('verse', t.later) })}</p>` : ''}<div class="row wrap gap">${n ? `<button class="btn pri big" data-act="hzGo">${L('hzGo', { t: dur(Math.max(1, t.sec / 60)) })}</button>` : kn < vs.length ? `<button class="btn" data-act="hzMore">${L('hzMore')}</button>` : ''}</div>${d.n ? `<p class="mut sm gap">${L('hzDid', { n: N('verse', d.n), t: dur(d.sec / 60) })}</p>` : ''}</div>
<div class="tile"><div class="sh"><h2 class="grow">${L('hzSurahs')}</h2><b class="num">${Math.round((kn / vs.length) * 100)}%</b></div><p class="mut gap0">${L('hzLearned', { a: kn, b: N('verse', vs.length) })}</p><div class="bg"><i style="width:${(kn / vs.length) * 100}%"></i></div><p class="gap">${fcText(f)}</p><div class="hzl">${p.list.map((s) => { const [a, b] = ready_(s); return `<div class="mrow"><button class="tb grow" data-act="sura" data-id="${s}"><span class="t">${s}. ${esc(FAITH.name(s))}</span></button><span class="num mut sm">${a}/${b}</span>${a < b ? `<button class="btn s" data-act="hzKnow" data-id="${s}">${L('hzKnow')}</button>` : a === b ? `<span class="okm">${ck}</span>` : ''}</div>`; }).join('')}</div></div></div>
<div class="w5 side"><div class="tile"><h2>${L('simT')}</h2><p class="gap0 mut">${sims ? L('simX', { n: N('verse', sims) }) : L('simNo')}</p>${sims ? `<div class="row wrap gap"><button class="btn" data-act="simGo">${L('simGo')}</button></div>` : ''}<p class="mut sm gap">${L('simDraft')}</p></div>${weak.length ? `<div class="tile"><h2>${L('hzWeak')}</h2>${weak.map((v) => `<button class="fnd" data-act="sura" data-id="${part(v.k)[0]}" data-d="${part(v.k)[1]}"><b class="num">${esc(nameOf(v.k))}</b><span class="mut sm">${v.s.lapses}×</span></button>`).join('')}</div>` : ''}<div class="tile"><h2>${L('hzT')}</h2><p class="mut sm gap0">${L('hzX')}</p></div></div>`;
  };
  const view = () => { loadNear(); if (!FAITH.Q) return `<div class="tile w12"><p class="emp">${L('loading')}</p></div>`; return mode === 'go' && cur ? session() : mode === 'sim' && sim ? simView() : home(); };
  const draw = () => { if (V.view === 'prayer' && V.pt === 'hifz') FAITH.box('faith', view()); };
  // a surah that is known already: its verses go into the repeats, spread over two weeks, the longest first in doubt
  const know = (s) => { const old = STORE.get('hifz', String(s)), v = { ...mem(s) }, t = Date.now(), n = FAITH.Q[s - 1].length; for (let i = 1; i <= n; i++) if (v[i]?.state !== 2) v[i] = { due: t + (1 + ((i - 1) * 14) / n) * DAY, stability: 14, difficulty: 5, reps: 1, lapses: 0, state: 2, steps: 0, days: 14, last: t, born: t - 30 * DAY }; STORE.put('hifz', String(s), { v }); say(L('hzKnown', { x: FAITH.name(s) }), L('undo'), () => STORE.put('hifz', String(s), old ? bare(old) : null)); };

  const act = {
    hzPlan: () => S.hifz(), hzGo: () => { mode = 'go'; back_ = null; nextOne(); draw(); }, hzMore: () => { mode = 'go'; nextOne(true); draw(); }, hzStop: () => { mode = ''; draw(); }, hzRead: () => { if (++reads >= 5) step = 1; draw(); }, hzSaid: () => { step = 3; draw(); }, hzSkip: () => { step = 3; draw(); },
    hzShow: () => { open = true; draw(); }, hzHint: () => { hints = Math.min(hints + 1, CLOSEST.cut(text(cur.k)).length); draw(); }, hzGrade: (e) => grade(+e.dataset.id), hzUndo: undoOne, hzLatin: () => { latin = !latin; draw(); }, hzClose: (e) => S.hzClose(e.dataset.id), hzKnow: (e) => know(+e.dataset.id),
    simGo: () => { sim = null; if (newSim()) { mode = 'sim'; draw(); } else say(L('simNo')); }, simNext: () => { newSim(); draw(); }, simPick: (e) => { if (sim.pick >= 0) return; sim.pick = +e.dataset.id; sim.n++; if (sim.options[sim.pick][1]) sim.ok++; draw(); },
  };
  document.addEventListener('keydown', (e) => { if (V.view !== 'prayer' || V.pt !== 'hifz' || mode !== 'go' || !cur || sheet || STORE.guest || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return; const k = e.key; if (k === ' ' || (k === 'Enter' && !e.target.closest('button'))) { e.preventDefault(); e.stopImmediatePropagation(); if (kind === 'new' && step === 0) act.hzRead(); else if (kind === 'new' && step === 1) act.hzSaid(); else if (!open) act.hzShow(); } else if (/^[1-4]$/.test(k) && open && !(hints && +k > 2)) { e.preventDefault(); e.stopImmediatePropagation(); grade(+k); } }, true);
  return { act, view, draw, whole, today, verses, question, get due() { if (!FAITH.Q || !plan()) return 0; const t = today(); return t.old.length + t.recent.length + t.fresh.length; } };
})();
