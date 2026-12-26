/* Data that loads by itself. The main process downloads a page and passes its text here. It is read in the page, which has
   no access to the disk, and every item is checked by NEWS.check or a check of its own. */
const AUTO = (() => {
  const HOUR = 36e5, xml = (t) => { const d = new DOMParser().parseFromString(String(t).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), 'text/xml'); return d.getElementsByTagName('parsererror').length ? null : d; };
  const plain = (s) => new DOMParser().parseFromString(String(s ?? ''), 'text/html').body.textContent.replace(/\s+/g, ' ').trim();
  const iso = (x) => { const m = typeof x === 'number' ? x * (x < 1e11 ? 1000 : 1) : Date.parse(x); return Number.isFinite(m) && m > 0 && m < 4e12 ? new Date(m).toISOString().slice(0, 10) : ''; };

  /* ---------- reading ---------- */
  // National Bank of Tajikistan: somoni for one unit; units it does not name keep their last rate
  const readRates = (text) => {
    const d = xml(text), root = d?.documentElement, date = root?.getAttribute('Date'); if (root?.nodeName !== 'ValCurs' || !/^\d{4}-\d\d-\d\d$/.test(date || '')) return null;
    const tjs = {}, of = (v, n) => v.getElementsByTagName(n)[0]?.textContent.trim();
    for (const v of d.getElementsByTagName('Valute')) { const c = of(v, 'CharCode'), r = parseFloat(String(of(v, 'Value')).replace(',', '.')) / (parseFloat(of(v, 'Nominal')) || 1); if (Object.hasOwn(RATES.tjs, c) && r > 0 && Number.isFinite(r)) tjs[c] = r; }
    return tjs.USD && Object.keys(tjs).length > 5 ? { date, tjs } : null;
  };
  // RSS 2, RSS 1 and Atom
  const readFeed = (text, sid) => {
    const d = xml(text); if (!d) return []; const kids = (e, n) => [...e.children].filter((x) => x.localName === n), one = (e, ...ns) => { for (const n of ns) { const x = kids(e, n)[0]?.textContent.trim(); if (x) return x; } return ''; };
    return [...d.getElementsByTagName('*')].filter((e) => e.localName === 'item' || e.localName === 'entry').slice(0, 40).map((e) => {
      const l = kids(e, 'link'), a = (l.find((x) => x.getAttribute('rel') === 'alternate') || l.find((x) => !x.getAttribute('rel')) || l[0]), u = a?.getAttribute('href') || a?.textContent.trim() || one(e, 'guid', 'id');
      return { t: plain(one(e, 'title')), u: u.replace(/^http:\/\//i, 'https://'), d: iso(one(e, 'pubDate', 'published', 'date', 'updated')), s: sid };
    });
  };
  const TIMES = { hour: 2080, week: 52, fortnight: 26, month: 12 };
  const yearly = (x, per) => { const n = Number(x), t = Object.keys(TIMES).find((q) => String(per || '').toLowerCase().startsWith(q)); return n > 0 ? Math.round(n * (t ? TIMES[t] : 1)) : 0; };
  const jcur = (c) => { const k = String(c || 'USD').toUpperCase(); return Object.hasOwn(RATES.tjs, k) ? k : 'USD'; };
  const list = (x) => (Array.isArray(x) ? x.filter((q) => q && (typeof q === 'object' || typeof q === 'string')) : []), names = (x) => list(x).map((q) => (typeof q === 'string' ? q : q?.name || '')).filter(Boolean).slice(0, 3).join(', ') || (typeof x === 'string' ? x : '');
  const json = (t) => { try { return JSON.parse(t); } catch { return null; } };
  const readJobs = {
    himalayas: (t) => list(json(t)?.jobs).map((j) => ({ t: plain(j.title), c: plain(j.companyName), p: names(j.locationRestrictions), lo: yearly(j.minSalary, j.salaryPeriod), hi: yearly(j.maxSalary, j.salaryPeriod), jc: jcur(j.currency), r: 1, d: iso(j.pubDate), u: /^https:\/\/himalayas\.app\//.test(j.guid) ? j.guid : j.applicationLink })),
    jobicy: (t) => list(json(t)?.jobs).map((j) => ({ t: plain(j.jobTitle), c: plain(j.companyName), p: plain(j.jobGeo), lo: yearly(j.salaryMin, j.salaryPeriod), hi: yearly(j.salaryMax, j.salaryPeriod), jc: jcur(j.salaryCurrency), r: 1, d: iso(j.pubDate), u: j.url })),
  };
  const COIN = { bitcoin: 'BTC', ethereum: 'ETH', tether: 'USDT', binancecoin: 'BNB', solana: 'SOL', ripple: 'XRP', tron: 'TRX', dogecoin: 'DOGE', cardano: 'ADA', litecoin: 'LTC', 'the-open-network': 'GRAM' };
  const readCoins = (t) => { const j = json(t); return j && typeof j === 'object' ? Object.keys(COIN).filter((k) => j[k]).map((k) => ({ c: COIN[k], usd: j[k].usd, ch: j[k].usd_24h_change })) : []; };

  /* ---------- what is loaded, and how often ---------- */
  const state = {}, get = async (name, params, force) => { const r = await DESK.get(name, params || null, force === true); state[params?.url || name] = { why: r.why, at: r.at || 0, until: r.until || 0 }; return r.ok ? r : null; };
  // per source: the eight newest whatever their age, and everything from the last two weeks
  const trim = (l) => { const n = {}, d = add(now().iso, -14); return l.sort((a, b) => b.d.localeCompare(a.d)).filter((x) => { const k = x.s || 'x'; n[k] = (n[k] || 0) + 1; return n[k] <= 8 || (x.d >= d && n[k] <= 25); }); };
  const mix = (k, fresh, old) => { const have = new Set(old.map((x) => x.u)); return { l: [...fresh, ...old.filter((x) => !fresh.some((y) => y.u === x.u))], n: fresh.filter((x) => !have.has(x.u)).length }; };
  const officialMonth = () => { const m = now().iso.slice(0, 8), n = new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate(); return Array.from({ length: n }, (_, i) => m + p2(i + 1)).every((d) => PRAYER.official(d)); };
  const JOBS = {
    rates: { every: 3 * HOUR, run: async (f) => { const r = await get('rates', { date: now().iso }, f), x = r && readRates(r.text); if (x) await STORE.putRates(x); return x ? 1 : 0; } },
    prayer: { every: 6 * HOUR, need: () => prayOn() && city().tj && !officialMonth(), run: async (f) => { const r = await get('prayer', null, f), rows = r ? PRAYER.parse(r.text) : {}, n = Object.keys(rows).length; if (n) await STORE.addPrayer(rows); return n; } },
    coins: { every: HOUR / 2, run: async (f) => { const r = await get('coins', null, f), l = r ? NEWS.check('coins', readCoins(r.text)) : [], old = NEWS.items('coins'); if (l.length) NEWS.put('coins', [...l, ...old.filter((o) => !l.some((x) => x.c === o.c))], r.at); return l.length; } },
    news: { every: 2 * HOUR, need: () => NEWS.feeds().length > 0, run: async (f) => { const src = NEWS.feeds(); if (!src.length) return 0; const got = await Promise.all(src.map(async ([id, url]) => { try { const r = await get('rss', { url }, f); return r ? readFeed(r.text, id) : []; } catch (e) { console.error(e); return []; } })), fresh = NEWS.check('news', got.flat(), 2000); if (!fresh.length) return 0; const { l, n } = mix('news', fresh, NEWS.items('news')); NEWS.put('news', trim(NEWS.check('news', l, 3000))); return n; } },
    jobs: { every: 12 * HOUR, need: () => !!cfg().prof, run: async (f) => { const got = [], w = NEWS.jobWords(); for (const name of ['himalayas', 'jobicy']) { const r = await get(name, { q: w[3] }, f); if (w !== NEWS.jobWords()) return 0; if (r) got.push(...readJobs[name](r.text)); } const fresh = NEWS.check('jobs', got.filter((j) => w[4].test(j.t)), 500); if (!fresh.length) return 0; const { l, n } = mix('jobs', fresh, NEWS.items('jobs')); NEWS.put('jobs', NEWS.check('jobs', l.filter((x) => dn(x.d) > dn(now().iso) - 45))); return n; } },
    posts: { every: 6 * HOUR, need: () => prayOn(), run: async (f) => { const r = await get('posts', null, f), l = r ? NEWS.check('posts', FAITH.readPosts(r.text)) : []; if (l.length) NEWS.put('posts', NEWS.check('posts', mix('posts', l, NEWS.items('posts')).l)); return l.length; } },
  };
  let last = {}; try { last = JSON.parse(onDevice('auto') || '{}') || {}; } catch { last = {}; }
  const running = new Set();
  const run = async (k, force) => { if (running.has(k) || STORE.guest) return -1; running.add(k); last[k] = Date.now(); onDevice('auto', JSON.stringify(last)); try { return await JOBS[k].run(force); } catch (e) { console.error(k, e); return 0; } finally { running.delete(k); render(); } };
  let told = null;
  const tick = async () => {
    if (!STORE.ready || STORE.guest) return; const inUse = !!(sheet || foc || noteT || cfg().sound || NOTES.busy() || TOOLS.until()); if (inUse !== told) { told = inUse; DESK.busy(inUse).catch(console.error); }
    if (running.size) return; const t = Date.now(), k = Object.keys(JOBS).find((x) => !(last[x] <= t && t - last[x] < JOBS[x].every * (POWER.battery ? 2 : 1)) && (!JOBS[x].need || JOBS[x].need())); if (k) await run(k);
  };

  /* ---------- the list in the settings ---------- */
  const ROWS = [['prayer', 'yTimes', 'shuroiulamo.tj'], ['rates', 'tMoney', 'nbt.tj'], ['coins', 'crypto', 'CoinGecko'], ['posts', 'yPosts', 'quranreflect.com'], ['news', 'nNews', 'RSS'], ['jobs', 'nJobs', 'Himalayas, Jobicy']];
  const at = (k) => (k === 'rates' ? dayMonth(RATES.date) : k === 'prayer' ? L(officialMonth() ? 'offAll' : 'offNone') : NEWS.stamp(k));
  const said = (key) => { const x = state[key]; return !x ? '' : x.why === 'refused' || x.why === 'robots' ? L('srcRefused') : x.why === 'offline' ? L('srcOffline') : x.why === 'web' ? L('srcWeb') : x.why === 'error' ? L('srcError') : ''; };
  const statusHtml = () => `<div class="sec"><h3>${L('gAuto')}</h3>${ROWS.map(([k, l, from]) => `<div class="mrow"><span class="grow">${L(l)}<span class="m mut sm">${esc(from)}${said(k) ? ', ' + said(k) : ''}</span></span><span class="mut sm">${running.has(k) ? L('refreshing') : esc(at(k))}</span></div>`).join('')}<button type="button" class="btn s gap" data-act="autoNow">${L('updateAll')}</button></div>`;
  const act = { autoNow: async (e) => { e.disabled = true; e.textContent = L('refreshing'); let n = 0; for (const k of Object.keys(JOBS)) if (!JOBS[k].need || JOBS[k].need()) n += Math.max(0, await run(k, true)); say(n || !Object.values(state).some((x) => x.why === 'offline') ? L('autoDone') : L('noSearch')); if (e.isConnected) { e.disabled = false; e.textContent = L('updateAll'); } }, autoFolder: () => DESK.folder() };
  return { run, tick, act, said, statusHtml, get running() { return running; }, readRates, readFeed, readJobs, readCoins };
})();
