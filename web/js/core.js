/* Shared helpers: dates and times in the person's own city, escaping, settings, messages. */
const $ = (i) => document.getElementById(i), MIN = 6e4, DAY = 864e5;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const p2 = (n) => String(n).padStart(2, '0');
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches, touch = () => matchMedia('(pointer: coarse)').matches;

/* ---------- settings ---------- */
const DEF = { city: '', prayer: true, method: '', asr: 0, from: 540, to: 1080, reserve: 20, lead: 10, sound: false, auto: true, ui: '', lang: '', clocks: null, cur: '', budget: null, cats: null, quran: '', feeds: null, prof: '', topics: null, src: null, tr: '', qaza: null, marks: null, khatm: null, arab: 1, goal: 120, fprof: 'classic', fprofs: null, hifz: null, stones: null, goals: null, prog: true, quiet: null, filters: null };
const bare = ({ id: _id, ...v }) => v;
// asked for thousands of times while a screen is drawn, so it is put together only when the settings have changed
let cfgFrom = 0, cfgNow = null;
const cfg = () => { const r = STORE.raw('settings', 'main'); if (r !== cfgFrom) { cfgFrom = r; cfgNow = Object.freeze({ ...DEF, ...STORE.get('settings', 'main') }); } return cfgNow; };
const setCfg = (o) => STORE.put('settings', 'main', { ...bare(cfg()), ...o });
const homeId = CITY.here(), city = () => CITY.get(cfg().city || homeId), tz = (ms = Date.now()) => CITY.offset(city().zone, ms);
const useLang = () => { const good = (x) => LANGS.some((l) => l[0] === x) && x, c = good(cfg().ui) || good(onDevice('ui')) || (navigator.languages || [navigator.language || '']).map((x) => x.slice(0, 2).toLowerCase()).map((x) => (['uz', 'kk', 'ky', 'tk'].includes(x) ? 'ru' : x)).find((x) => LANGS.some((l) => l[0] === x)) || 'en'; if (LANGS[LI][0] === c && document.documentElement.lang === c && document.documentElement.dataset.ready) return false; setLang(c); translatePage(); document.documentElement.dataset.ready = '1'; return true; };

/* ---------- time: a day is 'YYYY-MM-DD', a time of day is minutes after midnight ---------- */
const now = () => { const d = new Date(Date.now() + tz()); return { iso: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes(), sec: d.getUTCHours() * 3600 + d.getUTCMinutes() * 60 + d.getUTCSeconds() }; };
const dayAt = (ms) => new Date(ms + tz(ms)).toISOString().slice(0, 10), minAt = (ms) => Math.floor(((ms + tz(ms)) % DAY) / MIN);
const dn = (s) => Date.parse(s + 'T00:00:00Z') / DAY, add = (s, n) => new Date((dn(s) + n) * DAY).toISOString().slice(0, 10), dow = (s) => (dn(s) + 3) % 7; // 0 = Monday
const msOf = (s, m) => { const w = dn(s) * DAY + m * MIN; return w - tz(w - tz(w)); };
const hm = (m) => { m = ((Math.round(m) % 1440) + 1440) % 1440; return p2(Math.floor(m / 60)) + ':' + p2(m % 60); };
const dur = (m) => { m = Math.max(0, Math.round(m)); const h = Math.floor(m / 60), r = m % 60, [a, b] = C('hm'); return h ? h + a + (r ? ' ' + r + b : '') : r + b; };
const clk = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600); return (h ? h + ':' : '') + p2(Math.floor((s % 3600) / 60)) + ':' + p2(s % 60); };
const dayMonth = (s, short) => { const m = +s.slice(5, 7) - 1, w = CAL.mg[LI] ? CAL.mg[LI][m] : CAL.mo[0][m]; return +s.slice(8) + ' ' + (short ? w.slice(0, 3) : w); };
const TODAY = [['Today', 'Tomorrow', 'Yesterday'], ['Сегодня', 'Завтра', 'Вчера'], ['Имрӯз', 'Пагоҳ', 'Дирӯз']];
const nice = (s) => { const n = dn(s) - dn(now().iso); return n === 0 ? TODAY[LI][0] : n === 1 ? TODAY[LI][1] : n === -1 ? TODAY[LI][2] : n > 1 && n < 7 ? C('wd')[dow(s)] : dayMonth(s, true) + (s.slice(0, 4) !== now().iso.slice(0, 4) ? ' ' + s.slice(0, 4) : ''); };
const toMin = (s) => { const m = /^([01]?\d|2[0-3])[:. ]?([0-5]\d)$/.exec((s || '').trim()); return m ? +m[1] * 60 + +m[2] : null; };

const stepMonths = (s, k) => { const y = +s.slice(0, 4), m = +s.slice(5, 7) - 1 + k; return new Date(Date.UTC(y, m, Math.min(+s.slice(8), new Date(Date.UTC(y, m + 1, 0)).getUTCDate()))).toISOString().slice(0, 10); };

/* ---------- what is on screen, and small helpers ---------- */
const uid = () => Date.now().toString(36) + [...crypto.getRandomValues(new Uint8Array(4))].map((b) => b.toString(36)).join('');
const ck = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12.5 4.5 4.500L19 7.500"/></svg>', play = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.500v13l10-6.500z"/></svg>';
const icon = (n) => '<svg class="i" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
const byId = (l, id) => STORE.get(l, id), all = STORE.all;
const V = { view: 'today', tf: 'open', proj: '', pf: 'all', mon: 0, wk: 0, tool: 'calc', mm: 0, mt: 'over', mk: 'spend', mq: '', mc: '', mall: false, shop: '', pt: 'times', sura: 0, tr: '', rec: 174, nt: 'news', ng: 'all', jf: 'all', job: '', ft: 'timer', deck: '', rt: 'week' };

/* ---------- days: prayers ticked, focus sessions, note, habits ---------- */
const dayOf = (d) => STORE.get('days', d) || { prayed: [], focus: [], note: '', habits: [] };
const setDay = (d, o) => STORE.put('days', d, { ...bare(dayOf(d)), ...o });

/* ---------- prayers of a day; an empty list when the person turned them off ---------- */
const prayOn = () => cfg().prayer !== false;
const pt = (d) => PRAYER.times(d, city(), cfg());
const prayers = (d) => { if (!prayOn()) return []; const { t } = pt(d), names = C('pr'); return PRAYER.START.map((i, k) => ({ k, name: names[k], at: t[i], end: [t[1], t[3] - 1, t[4] - 1, t[6], pt(add(d, 1)).t[0] - 1 + 1440][k] })); };
const nextPrayer = () => { if (!prayOn()) return null; const n = now(), p = prayers(n.iso).find((q) => q.at * 60 > n.sec); if (p) return { ...p, left: p.at * 60 - n.sec, date: n.iso }; const d = add(n.iso, 1), q = prayers(d)[0]; return { ...q, left: q.at * 60 + 86400 - n.sec, date: d }; };

/* ---------- the message at the bottom, with one optional button ---------- */
let toT = 0, undo = null, rev = 0;                     // rev: Ctrl+Z works only while nothing changed since the message
{ const put = STORE.put; STORE.put = (...x) => { rev++; return put(...x); }; }
const say = (m, b, f, href) => {
  const t = $('toast'), hide = () => { t.hidden = true; }, wait = () => { clearTimeout(toT); toT = setTimeout(hide, b ? 8000 : 5000); };
  t.replaceChildren(Object.assign(document.createElement('span'), { textContent: m }));
  if (/^https:\/\//.test(href || '')) t.append(Object.assign(document.createElement('a'), { href, target: '_blank', rel: 'noopener noreferrer', textContent: L('open') }));
  if (b) { const go_ = () => { undo = null; hide(); f(); }; t.append(Object.assign(document.createElement('button'), { type: 'button', textContent: b, onclick: go_ })); undo = b === L('undo') ? { go: go_, at: Date.now(), rev } : undo; }
  t.onmouseenter = t.onfocusin = () => clearTimeout(toT); t.onmouseleave = t.onfocusout = wait; t.hidden = false; wait();
};
const save = (l, x) => STORE.put(l, x.id, bare(x));
const down = async (name, data, ok) => { try { if (await DESK.save(name, data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : String(data))) say(ok); } catch (e) { console.error(e); say(L('eFile')); } };
const copy = async (t, ok = L('copied')) => { try { await navigator.clipboard.writeText(t); say(ok); return true; } catch { say(L('eCopy')); return false; } };

/* ---------- sound ---------- */
let ac = null; const audio = () => { try { ac ||= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { /* no sound on this device */ } };
const chime = () => { audio(); if (!ac) return; [523, 659, 784].forEach((f, i) => { const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * 0.5; o.frequency.value = f; o.connect(g).connect(ac.destination); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.22, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.2); o.start(t); o.stop(t + 2.3); }); };
// an alert outside the window, from the program itself
const note = (m) => { DESK.notify(String(m)).catch(console.error); };

let drag = null, justDragged = false;                    // a block of the day being moved
