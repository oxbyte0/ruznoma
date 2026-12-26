/* Progress, counted from the saved items each time it is needed. Nothing here is stored, so an undone task takes its points back
   and there is nothing to repair. Rules:
   - an important task is worth more than any ten small ones; moving a task costs nothing;
   - worship has no points, only days and milestones, and no rest days; a prayer that was missed can be made up;
   - a gap starts a count again and nothing is taken away. */
const PCALC = (() => {
  const DAY = 864e5, add = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * DAY).toISOString().slice(0, 10), BASE = { 1: 50, 2: 20, 3: 2, 0: 3 };
  const effort = (t) => { const m = t.est || t.spent || 0; return m > 60 ? 1.5 : m > 15 ? 1.25 : 1; };
  const taskPts = (t) => Math.floor((BASE[t.pri] ?? 3) * effort(t)), focusPts = (list) => Math.floor(Math.min(240, (list || []).reduce((a, f) => a + (f.m >= 10 ? f.m : 0), 0)) / 2);
  // level n starts at 60 * n * (n - 1): 0, 120, 360, 720 ...
  const from = (n) => 60 * n * (n - 1), level = (p) => { let n = 1; while (from(n + 1) <= p) n++; return { n, have: p - from(n), need: from(n + 1) - from(n) }; };

  /* One count of days. good(day): true, false (a gap), or null (does not matter, the count goes on).
     The present day adds when it is good and never ends a count. rest: seven good days save a rest day, three at most. */
  const row = (first, today, good, rest = false) => {
    let n = 0, best = 0, saved = 0, used = [], since = 0; if (!first || first > today) return { n, best, saved, used, total: 0 }; let total = 0;
    for (let d = first; d <= today; d = add(d, 1)) { const g = good(d); if (g) { n++; total++; best = Math.max(best, n); if (rest && ++since === 7) { since = 0; saved = Math.min(3, saved + 1); } } else if (g === false && d !== today) { if (n && saved) { saved--; used.push(d); } else { n = 0; since = 0; saved = 0; used = []; } } }
    return { n, best, saved, used, total };
  };
  // the same by weeks; week(i) is asked for i = 0 (the oldest) to last (this one)
  const weeks = (count, good) => { let n = 0, best = 0, total = 0; for (let i = 0; i < count; i++) { const g = good(i); if (g) { n++; total++; best = Math.max(best, n); } else if (g === false && i < count - 1) n = 0; } return { n, best, total }; };

  // how each prayer of a day counts: in time, not in time, or left out (time unknown, or not required that day)
  const prayer = (day, k) => { const s = day?.plog?.[k]?.s; if (s === 't') return true; if (s === 'n' || (day?.prayed?.[k] && (!s || s === 'u'))) return null; return false; };
  // a whole day: true when all five were in time, false when one was not, left out when a time is unknown or a prayer was not required
  const five = (day) => { const l = [0, 1, 2, 3, 4].map((k) => prayer(day, k)); return l.includes(false) ? false : l.includes(null) ? null : true; };
  return { add, taskPts, focusPts, from, level, row, weeks, prayer, five };
})();
if (typeof module !== 'undefined') module.exports = PCALC;
