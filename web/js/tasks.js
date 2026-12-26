/* Tasks: reading a typed line, repeating, and planning the day. */
const isOpen = (t) => t.status !== 'done';
// minutes a task takes: what the person wrote, else the middle of what the timer measured on three or more finished tasks of that project, else 30
let learnt = Object.create(null);
const usual = (pr) => { if (!pr) return 0; if (!Object.hasOwn(learnt, pr)) { const m = all('tasks').filter((t) => t.proj === pr && !isOpen(t) && t.spent >= 5).sort((a, b) => b.doneAt - a.doneAt).slice(0, 15).map((t) => t.spent).sort((a, b) => a - b); learnt[pr] = m.length < 3 ? 0 : Math.max(10, Math.min(240, Math.round(m[m.length >> 1] / 5) * 5)); } return learnt[pr]; };
const need = (t) => t.est || usual(t.proj) || 30;
const tTime = (t, d = t.date) => { if (t.rel && d && prayOn()) { const p = prayers(d)[t.rel.p]; return t.rel.side === 'after' ? p.at + cfg().reserve : p.at - need(t); } return t.time ?? null; };
const slotOf = (t, d) => { const x = t.date === d ? tTime(t, d) : null; return x != null ? { at: x, fix: true } : t.slotDate === d && t.slot != null ? { at: t.slot, fix: false } : null; };
const forDay = (d) => all('tasks').filter((t) => (t.date && t.date <= d) || t.slotDate === d);
// the open task that this one waits for; a task that is done or deleted holds nobody
const holds = (t) => { const p = t.after && byId('tasks', t.after); return p && p.id !== t.id && isOpen(p) ? p : null; };
// whether a waits for b, also through other tasks
const waitsFor = (a, b) => { const seen = new Set(); for (let x = a; x && !seen.has(x.id); x = x.after && byId('tasks', x.after)) { if (x.id === b.id) return true; seen.add(x.id); } return false; };
// the same order, but nobody stands before the task it waits for
const inTurn = (l) => { const ids = new Map(l.map((t) => [t.id, t])), out = [], put = new Set(); const go_ = (t, deep) => { if (put.has(t.id)) return; const p = t.after && ids.get(t.after); if (p && deep < 200) go_(p, deep + 1); if (!put.has(t.id)) { put.add(t.id); out.push(t); } }; l.forEach((t) => go_(t, 0)); return out; };
// the first minute of the day a task may start, or null when the task it waits for is not on this day
const mayStart = (t, d) => { const p = holds(t); if (!p) return 0; const s = slotOf(p, d); return s ? s.at + need(p) + 5 : null; };
// takes the first free place from the list of gaps; what is left on both sides stays free
const takeGap = (gaps, e, min) => { if (min === null) return null; const i = gaps.findIndex(([a, z]) => z - Math.max(a, min) >= e); if (i < 0) return null; const [a, z] = gaps[i], at = Math.max(a, min); gaps.splice(i, 1, ...(at - a >= 5 ? [[a, at]] : []), [at + e + 5, z]); return at; };
// tasks that wait for a moved one follow it; gives back how they were
const carry = (id) => { const p = byId('tasks', id), old = []; if (!p?.date) return old; for (const t of all('tasks')) if (t.after === id && isOpen(t) && t.date && t.date < p.date) { old.push(t); save('tasks', { ...moved(t, p.date), slot: null, slotDate: null }); old.push(...carry(t.id)); } return old; };
const rank = (a, b) => (a.pri || 4) - (b.pri || 4) || (a.date || '9').localeCompare(b.date || '9') || (a.created || 0) - (b.created || 0);

/* ---------- undo and status ---------- */
// undo for a group: only the named fields go back, later edits stay
const putBack = (old, keys) => old.forEach((t) => { const c = byId('tasks', t.id); if (c) save('tasks', { ...c, ...Object.fromEntries(keys.map((k) => [k, t[k] ?? null])) }); });
const back1 = (t) => (byId('tasks', t.id) ? putBack([t], ['status', 'doneAt', 'date', 'origin', 'slot', 'slotDate', 'spent', 'subs']) : save('tasks', t));
const nextDate = (o, r, after) => { for (let k = 1, d = o; ; k++) { if (r === 'month') { const y = +o.slice(0, 4), m = +o.slice(5, 7) - 1 + k; d = new Date(Date.UTC(y, m, Math.min(+o.slice(8), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))).toISOString().slice(0, 10); } else d = add(d, r === 'week' ? 7 : r === 'weekday' && dow(d) >= 4 ? 7 - dow(d) : 1); if (d > after) return d; } };
const moved = (t, date) => ({ ...t, date, origin: t.rep ? t.origin || t.date : null }); // keeps the series on its own day
const setStatus = (id, s, day = now().iso) => {
  const t = byId('tasks', id); if (!t) return; const before = STORE.clone(t);
  if (s === 'done' && t.rep && t.date) {
    const cp = { ...t, id: uid(), rep: '', status: 'done', doneAt: Date.now() };
    save('tasks', cp); const o = t.origin || t.date; save('tasks', { ...t, origin: o, date: nextDate(o, t.rep, t.date > day ? t.date : day), status: 'todo', slot: null, slotDate: null, spent: 0, subs: (t.subs || []).map((x) => ({ ...x, d: false })) });
    say(L('doneNext', { d: nice(byId('tasks', id).date) }), L('undo'), () => { STORE.put('tasks', cp.id, null); back1(before); });
  } else { save('tasks', { ...t, status: s, since: s === 'waiting' ? Date.now() : null, doneAt: s === 'done' ? Date.now() : null }); if (s === 'done') { const f = all('tasks').filter((x) => x.after === id && isOpen(x)); say(L('doneMsg', { x: t.t }) + (f.length ? ' ' + L('freed', { x: f.map((x) => x.t).slice(0, 2).join(', ') }) : ''), L('undo'), () => back1(before)); } }
};

/* ---------- a typed line in English, Russian or Tajik becomes a task ---------- */
const PRAYER_WORDS = ['bomdod|fajr|фаджр\\S*|бомдод', 'peshin|zuhr|dhuhr|зухр\\S*|пешин', 'asr|аср\\S*', 'shom|maghrib|магриб\\S*|шом', 'khuftan|isha|иша\\S*|хуфтан'];
const prayerOf = (w) => PRAYER_WORDS.findIndex((x) => new RegExp('^(?:' + x + ')$', 'i').test(w));
const parse = (s) => {
  const o = { t: '', status: 'todo', date: null, time: null, rel: null, est: null, pri: 0, proj: '', person: '', rep: '', notes: '', subs: [], created: Date.now() }, today = now().iso;
  s = String(s).slice(0, 500);
  const take = (re, f) => { s = s.replace(re, (...m) => { const r = f(...m); return r === false ? m[0] : ' '; }); };
  const wd = 'mon|tue|wed|thu|fri|sat|sun', full = 'mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?', wdn = (w) => wd.split('|').indexOf(w.toLowerCase().slice(0, 3)), on = (k) => add(today, ((k - dow(today) + 7) % 7)), next = (k) => { const d = on(k); return d === today ? add(d, 7) : d; };
  const ruDay = (w) => ['по', 'вт', 'ср', 'че', 'пя', 'су', 'во'].indexOf(w.toLowerCase().slice(0, 2)), tgDay = (w) => ['душанбе', 'сешанбе', 'чоршанбе', 'панҷшанбе', 'ҷумъа', 'шанбе', 'якшанбе'].indexOf(w.toLowerCase());
  take(/(^|\s)!([1-3])(?=\s|$)/, (a, b, n) => { o.pri = +n; });
  take(/(^|\s)#([^\s#]+)/, (a, b, x) => { o.proj = x; });
  take(/(^|\s)@([^\s@]+)/, (a, b, x) => { const p = all('people').find((q) => q.name.toLowerCase().startsWith(x.toLowerCase())); if (!p) return false; o.person = p.id; });
  take(new RegExp('(^|\\s)every (?:week on )?(' + full + ')(?=\\s|$)', 'i'), (a, b, w) => { o.rep = 'week'; o.date = on(wdn(w)); });
  take(/(^|\s)(?:каждый|каждую|каждое) (понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?=\s|$)/i, (a, b, w) => { o.rep = 'week'; o.date = on(ruDay(w)); });
  take(/(^|\s)every (day|weekday|week|month)(?=\s|$)/i, (a, b, r) => { o.rep = r.toLowerCase(); o.date = r.toLowerCase() === 'weekday' && dow(today) > 4 ? on(0) : today; });
  take(/(^|\s)(каждый день|ежедневно|ҳар рӯз|каждую неделю|еженедельно|ҳар ҳафта|каждый месяц|ежемесячно|ҳар моҳ|по будням)(?=\s|$)/i, (a, b, r) => { r = r.toLowerCase(); o.rep = /будн/.test(r) ? 'weekday' : /недел|ҳафта/.test(r) ? 'week' : /месяц|месячн|моҳ/.test(r) ? 'month' : 'day'; o.date = o.rep === 'weekday' && dow(today) > 4 ? on(0) : today; });
  if (prayOn()) take(new RegExp('(^|\\s)(after|before|после|до|перед|баъд аз|баъди|пеш аз) (?:намоза |намози )?(' + PRAYER_WORDS.join('|') + ')(?=\\s|$)', 'i'), (a, b, side, p) => { const k = prayerOf(p); if (k < 0) return false; o.rel = { p: k, side: /^(after|после|баъд)/i.test(side) ? 'after' : 'before' }; o.date ||= today; });
  take(/(^|\s)(?:the )?day after tomorrow(?=\s|$)/i, () => { o.date = add(today, 2); });
  take(/(^|\s)(today|tomorrow|tmrw)(?=\s|$)/i, (a, b, w) => { o.date = /^today$/i.test(w) ? today : add(today, 1); });
  take(/(^|\s)(?:in|через|баъди|баъд аз) (\d{1,4}) ?(d|days?|w|weeks?|день|дня|дней|недел\S+|рӯз|ҳафта)(?=\s|$)/i, (a, b, n, u) => { o.date = add(today, n * (/^(w|нед|ҳаф)/i.test(u) ? 7 : 1)); });
  // short names only count as days after on/next or before a time: "sun cream" and "SAT results" stay words
  take(new RegExp('(^|\\s)(?:(?:on |next )?(monday|tuesday|wednesday|thursday|friday|saturday|sunday)|(?:on|next) (' + wd + ')|(' + wd + ')(?= \\d{1,2}:\\d\\d))(?=\\s|$)', 'i'), (a, b, w1, w2, w3) => { if (o.rep) return false; o.date = next(wdn(w1 || w2 || w3)); });
  // 31.12 is a date, "version 1.3" is not: without a year or "on", both parts need two digits
  take(/(^|\s)(on |by |до |то )?(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?(?=\s|$)/i, (a, b, on_, d, m, y, at, src) => { if (!on_ && !y && /(ubuntu|debian|linux|kernel|windows|macos|ios|android|python|php|node|java|tls|ssl|version|release|build|версия|v)$/i.test(src.slice(0, at))) return false; if ((!on_ && !y && (d.length < 2 || m.length < 2)) || m < 1 || m > 12 || d < 1 || d > 31) return false; let x = (y || today.slice(0, 4)) + '-' + p2(+m) + '-' + p2(+d); if (isNaN(dn(x)) || new Date(dn(x) * DAY).getUTCDate() !== +d) return false; if (!y && x < today) x = +today.slice(0, 4) + 1 + x.slice(4); o.date = x; });
  take(/(^|\s)(сегодня|имрӯз|послезавтра|пасфардо|завтра|пагоҳ|фардо)(?=\s|$)/i, (a, b, w) => { w = w.toLowerCase(); o.date = add(today, /^(сегодня|имрӯз)$/.test(w) ? 0 : /^пос|^пас/.test(w) ? 2 : 1); });
  take(/(^|\s)(?:в|во) (понедельник|вторник|среду|четверг|пятницу|субботу|воскресенье)(?=\s|$)/i, (a, b, w) => { o.date = next(ruDay(w)); });
  take(/(^|\s)рӯзи (душанбе|сешанбе|чоршанбе|панҷшанбе|ҷумъа|шанбе|якшанбе)(?=\s|$)/i, (a, b, w) => { o.date = next(tgDay(w)); });
  const MM = ['jan(?:uary)?|января|январ[иь]?', 'feb(?:ruary)?|февраля|феврал[иь]?', 'mar(?:ch)?|марта|марти?', 'apr(?:il)?|апреля|апрел[иь]?', 'may|мая|май', 'june?|июня|июни?', 'july?|июля|июли?', 'aug(?:ust)?|августа|августи?', 'sept?(?:ember)?|сентября|сентябр[иь]?', 'oct(?:ober)?|октября|октябр[иь]?', 'nov(?:ember)?|ноября|ноябр[иь]?', 'dec(?:ember)?|декабря|декабр[иь]?'], mon = '(' + MM.join('|') + ')';
  const md = (d, w, yr) => { const m = MM.findIndex((x) => new RegExp('^(?:' + x + ')$', 'i').test(w)) + 1; for (const y of yr ? [+yr] : [+today.slice(0, 4), +today.slice(0, 4) + 1]) { const x = y + '-' + p2(m) + '-' + p2(+d); if (+d >= 1 && +d <= new Date(Date.UTC(y, m, 0)).getUTCDate() && (yr || x >= today)) { o.date = x; return true; } } return false; };
  // "Windows 11 may break", "March 3 floors": may and march before another word are verbs unless on/by stands before
  const verb = (p, w, rest) => !p && /^(may|march)$/i.test(w) && /^\s+[a-z]/i.test(rest);
  take(new RegExp('(^|\\s)(on |by |до |то )?(\\d{1,2}) ' + mon + '(?:,? (20\\d\\d))?(?=\\s|$)', 'i'), (a, b, p, d, w, y, at, src) => (verb(p, w, src.slice(at + a.length)) ? false : md(d, w, y)));
  take(new RegExp('(^|\\s)(on |by )?' + mon + ' (\\d{1,2})(?:,? (20\\d\\d))?(?=\\s|$)', 'i'), (a, b, p, w, d, y, at, src) => (verb(p, w, src.slice(at + a.length)) ? false : md(d, w, y)));
  take(/(^|\s)(?:(?:at|в|к|до|соати) )?([01]?\d|2[0-3]):([0-5]\d)(?: ?([ap])m)?(?=\s|$)/i, (a, b, h, m, ap) => { o.time = (ap && h <= 12 ? (h % 12) + (/p/i.test(ap) ? 12 : 0) : +h) * 60 + +m; o.date ||= today; });
  if (o.time == null) take(/(^|\s)(?:at )?(1[0-2]|[1-9]) ?([ap])m(?=\s|$)/i, (a, b, h, ap) => { o.time = ((h % 12) + (/p/i.test(ap) ? 12 : 0)) * 60; o.date ||= today; });
  if (o.time == null) take(/(^|\s)соати ([01]?\d|2[0-3])(?=\s|$)/i, (a, b, h) => { o.time = h * 60; o.date ||= today; });
  take(/(^|\s)(\d{1,2}) ?(?:h|ч|час\S*|соат) ?(\d{1,2}) ?(?:m(?:in)?|мин\S*|дақ\S*)(?=\s|$)/i, (a, b, h, m) => { o.est = Math.min(720, h * 60 + +m) || null; });
  if (!o.est) take(/(^|\s)(\d{1,3}(?:[.,]\d+)?)(m| ?(?:min|mins|minutes|h|hr|hours?|мин|минут\S?|ч|час|часа|часов|дақ|дақиқа|соат))(?=\s|$)/i, (a, b, n, u) => { o.est = Math.min(720, Math.round(n.replace(',', '.') * (/^ ?(h|ч|соат)/i.test(u) ? 60 : 1))) || null; });
  o.t = s.replace(/\s+/g, ' ').trim(); return o;
};
const addTask = (txt, extra) => { const o = { ...parse(txt), ...extra }; if (!o.t) return null; const p = o.person && byId('people', o.person); if (p && !byId('people', p.id)) o.person = ''; const id = uid(); save('tasks', { ...o, id }); return { ...o, id }; };

/* ---------- planning the day ---------- */
const busyOf = (d, skip) => {
  const c = cfg(), b = prayers(d).map((p) => [p.at, p.at + c.reserve]); if (b.length && dow(d) === 4) b[1][1] = b[1][0] + Math.max(60, c.reserve); // Friday: Jumu'ah
  for (const t of forDay(d)) { const s = slotOf(t, d); if (s && isOpen(t) && (s.fix || !(skip === true || skip?.has(t.id)) || t.status === 'waiting')) b.push([s.at, s.at + need(t)]); }
  return b.sort((x, y) => x[0] - y[0]);
};
const free = (d, from, to, skip) => { let at = from; const out = []; for (const [a, z] of busyOf(d, skip)) { if (a > at) out.push([at, Math.min(a, to)]); at = Math.max(at, z); if (at >= to) break; } if (at < to) out.push([at, to]); return out.filter(([a, z]) => z - a >= 5); };
const plan = () => {
  const n = now(), c = cfg(), d = n.iso, from = Math.max(c.from, Math.ceil(n.min / 5) * 5), todo = forDay(d).filter((t) => isOpen(t) && t.status !== 'waiting' && !slotOf(t, d)?.fix).sort(rank);
  if (!todo.length) { const nd = all('tasks').filter((t) => isOpen(t) && !t.date && t.status !== 'waiting'); return nd.length ? say(L('noDateN', { n: nd.length }), L('planToday'), () => { const l = ACT.nodate(); plan(); say($('toast').firstChild.textContent, L('undo'), () => putBack(l, ['date', 'slot', 'slotDate'])); }) : say(L('nothingPlan')); }
  if (from >= c.to) return say(L('dayOver'));
  const old = todo.map((t) => STORE.clone(t)), gaps = free(d, from, c.to, true), miss = [];
  for (const t of inTurn(todo)) { const at = takeGap(gaps, need(t), mayStart(t, d)); if (at === null) miss.push(t); save('tasks', { ...t, slot: at, slotDate: at === null ? null : d }); }
  say(miss.length ? L('notFit', { h: hm(c.to), x: miss.map((t) => t.t).slice(0, 2).join(', ') + (miss.length > 2 ? '…' : '') }) : L('plannedN', { n: todo.length }), L('undo'), () => putBack(old, ['slot', 'slotDate']));
};
// Runs by itself after every change and every minute. It places tasks that have no time yet and moves those whose time
// has passed or was taken by a fixed one. Blocks in a good place stay, and so does a block the person dragged.
const auto = () => {
  if (!STORE.ready || sheet || drag || document.hidden || cfg().auto === false) return;
  const n = now(), c = cfg(), d = n.iso, from = Math.max(c.from, Math.ceil(n.min / 5) * 5); if (from >= c.to) return;
  const ts = forDay(d).filter((t) => isOpen(t) && t.status !== 'waiting' && foc?.task !== t.id && !slotOf(t, d)?.fix), hard = busyOf(d, true);
  const move = ts.filter((t) => { const s = slotOf(t, d); if (!s) return true; const e = s.at + need(t), m = t.after ? mayStart(t, d) : 0; return e <= n.min || m === null || s.at < m - 5 || (t.pin !== d && hard.some(([a, z]) => s.at < z && e > a)); }); if (!move.length) return;
  // when a task is placed again, those that wait for it are placed again too
  const again = new Set(move.map((t) => t.id)); for (let n = -1; n !== again.size;) { n = again.size; for (const t of ts) if (t.after && again.has(t.after) && !again.has(t.id)) { again.add(t.id); move.push(t); } } move.sort(rank);
  const gaps = free(d, from, c.to, new Set(move.map((t) => t.id))), keep = rev;
  for (const t of inTurn(move)) { const slot = takeGap(gaps, need(t), mayStart(t, d)); if (slot !== (t.slotDate === d ? t.slot ?? null : null)) save('tasks', { ...t, slot, slotDate: slot === null ? null : d, pin: null }); }
  rev = keep;
};
