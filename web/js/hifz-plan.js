/* The arithmetic of learning the Quran by heart, without any screen: how long a verse takes, what to do today, and when the
   plan ends. A verse is { k: '114:1', w: number of words, s: memory state or null }. */
const HPLAN = (() => {
  const DAY = 864e5, NEW = 10 * DAY;                                       // for ten days a new verse counts as recent
  // seconds for one verse. Both numbers are corrected by what the person's own sessions show: sp.n for new verses, sp.r for old
  const speed = (sp) => ({ n: Math.min(4, Math.max(0.3, sp?.n || 1)), r: Math.min(4, Math.max(0.3, sp?.r || 1)) });
  const costNew = (w, sp) => (30 + w * 24) * speed(sp).n, costOld = (w, sp) => (5 + w * 1.6) * speed(sp).r;
  // moves the correction a little towards what was measured; pauses and slips are cut off
  const learn = (sp, kind, planned, took) => { const x = speed(sp), r = Math.min(3, Math.max(0.33, took / planned)); return { ...x, [kind]: Math.round(Math.min(4, Math.max(0.3, x[kind] * (0.9 + 0.1 * r))) * 1000) / 1000 }; };

  /* What is on for today. The most forgotten verses come first; what does not fit waits for the next day; new verses are added
     only when nothing waits. The chance to still know a verse falls with the time since the last repeat measured in its own
     stability, so that ratio gives the order. */
  const today = (verses, { limit, spent = 0, now, end, sp }) => {
    const due = verses.filter((v) => v.s && v.s.due < end), again = due.filter((v) => v.s.state === 1 || v.s.state === 3), rest = due.filter((v) => v.s.state === 2);
    const risk = new Map(rest.map((v) => [v, -(now - (v.s.last || 0)) / Math.max(0.01, v.s.stability)])); rest.sort((a, b) => risk.get(a) - risk.get(b)); again.sort((a, b) => a.s.due - b.s.due);
    let sec = 0, later = 0; const left = Math.max(0, limit - spent), old = [], recent = [], fresh = [];
    const fits = (c) => sec + c <= left || (!sec && !spent);               // one verse longer than the whole day is still allowed
    for (const v of [...again, ...rest]) { const c = costOld(v.w, sp); if (!fits(c)) { later++; continue; } sec += c; (now - v.s.born < NEW ? recent : old).push(v); }
    if (!later) for (const v of verses) { if (v.s) continue; const c = costNew(v.w, sp) + costOld(v.w, sp); if (!fits(c)) break; sec += c; fresh.push(v); }
    return { old, recent, fresh, later, sec: Math.round(sec) };
  };

  /* The day the last verse is learned, if every day is used. steps: the days between repeats of a verse that is always known. */
  const forecast = (verses, { limit, now, sp, steps, skip = 0 }) => {
    const MAX = 7300, load = new Float64Array(MAX + 1), days = [0]; for (const d of steps) days.push(days[days.length - 1] + Math.max(1, d));
    const extra = 1.15;                                                    // some verses are forgotten and come once more
    const add = (from, i, c) => { const base = days[i]; for (; i < days.length; i++) { const d = from + days[i] - base; if (d > MAX) break; load[d] += c * extra; } };
    const fresh = []; for (const v of verses) { if (!v.s) { fresh.push(v); continue; } let i = steps.findIndex((x) => x >= (v.s.days || 1)); if (i < 0) i = steps.length - 1; add(Math.max(0, Math.ceil((v.s.due - now) / DAY)), i + 1, costOld(v.w, sp)); }
    if (!fresh.length) return 0; let n = 0, carry = 0;
    for (let d = skip; d < MAX; d++) { let room = limit - load[d] - carry; carry = Math.max(0, -room); let first = true; while (n < fresh.length) { const c = costNew(fresh[n].w, sp) + costOld(fresh[n].w, sp); if (c > room && !(first && room > limit * 0.6)) break; room -= c; first = false; add(d + 1, 1, costOld(fresh[n].w, sp)); n++; } if (n >= fresh.length) return d + 1; }
    return null;
  };
  // the days between repeats when every answer is right
  const stepsOf = (sched, empty, good, from) => { let c = empty, t = from; const out = []; for (let i = 0; i < 14; i++) { const r = sched.next(c, new Date(t), good); c = r.card; const wait = +c.due - t; if (wait >= 36e5 * 12) out.push(Math.max(1, Math.round(wait / DAY))); t = +c.due; } return out; };

  // grades: 1 not known, 2 with help or a mistake, 3 after some thought, 4 at once. A hint never counts as more than 2.
  const gradeOf = (g, hints) => (hints ? Math.min(2, g) : g);
  return { costNew, costOld, learn, speed, today, forecast, stepsOf, gradeOf, DAY };
})();
if (typeof module !== 'undefined') module.exports = HPLAN;
