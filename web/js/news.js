/* News, jobs, coin prices and posts. They arrive as data from other sites, so every item is checked here
   (NEWS.check) no matter how it came: with the program, from a site or from a file. */
const NEWS = (() => {
  const box = (id, h) => FAITH.box(id, h), LIM = { news: 200, jobs: 90, coins: 30, posts: 50 };
  const s = (x, n) => (typeof x === 'string' ? x.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n) : '');
  const web = (x) => { try { const u = new URL(x); return u.protocol === 'https:' && !u.username && !u.password && u.hostname.includes('.') && u.href.length < 600 ? u.href : ''; } catch { return ''; } };
  const date = (x) => (/^\d{4}-\d\d-\d\d$/.test(x) && !isNaN(Date.parse(x)) && Date.parse(x) < Date.now() + 2 * DAY ? x : ''), pay = (x) => (Number.isFinite(x) && x >= 1000 && x <= 5e6 ? Math.round(x) : 0);
  const ONE = {
    news: (x) => { const t = s(x.t, 220), u = web(x.u), d = date(x.d); return t && u && d ? { t, u, s: SOURCES.some((q) => q[0] === x.s) ? x.s : s(x.s, 80) || srcOf(u), d } : null; },
    jobs: (x) => { const t = s(x.t, 160), u = web(x.u), d = date(x.d); let lo = pay(x.lo), hi = pay(x.hi); if (lo > hi) [lo, hi] = hi ? [hi, lo] : [lo, lo]; const jc = Object.hasOwn(RATES.tjs, x.jc) ? x.jc : 'USD'; return t && u && d ? { t, c: s(x.c, 80), p: s(x.p, 80), lo, hi, jc, e: x.e ? 1 : 0, r: x.r ? 1 : 0, d, u } : null; },
    coins: (x) => { const c = s(x.c, 8).toUpperCase(), n = Object.hasOwn(COIN_NAMES, c) ? COIN_NAMES[c] : ''; return n && Number.isFinite(x.usd) && x.usd > 0 && x.usd < 1e8 ? { c, n, usd: x.usd, ch: Number.isFinite(x.ch) && Math.abs(x.ch) < 1000 ? x.ch : null } : null; },
    posts: (x) => { const u = web(x.u), v = Array.isArray(x.v) && Number.isInteger(x.v[0]) && x.v[0] >= 1 && x.v[0] <= 114 ? [x.v[0], ...[1, 2].map((i) => (Number.isInteger(x.v[i]) && x.v[i] > 0 && x.v[i] < 287 ? x.v[i] : 0))] : null, d = date(x.d), t = s(x.x, 900); return /^https:\/\/quranreflect\.com\/posts\/\d+$/.test(u) && d && t.length > 3 ? { x: t, by: s(x.by, 60) || 'QuranReflect', v, d, u } : null; },
  };
  const COIN_NAMES = { BTC: 'Bitcoin', ETH: 'Ethereum', USDT: 'Tether', BNB: 'BNB', SOL: 'Solana', XRP: 'XRP', TRX: 'TRON', DOGE: 'Dogecoin', ADA: 'Cardano', LTC: 'Litecoin', GRAM: 'Gram (Toncoin)' };
  /* ---------- what the person follows ---------- */
  const name = (x) => (x ? x[0].split(' | ')[LI] : ''), prof = () => (Object.hasOwn(PROFS, cfg().prof) ? cfg().prof : ''), chosen = () => !!prof() || !!cfg().topics;
  const topics = () => cfg().topics || PROFS[prof()]?.[2] || [];
  // a source is on when one of its topics is followed and its language suits the page; the person can switch each one
  const isOn = (q) => cfg().src?.[q[0]] ?? (q[2] === 'en' || LI > 0), inTopics = (q) => q[3].some((t) => topics().includes(t)), used = () => SOURCES.filter((q) => inTopics(q) && isOn(q));
  const feeds = () => [...used().map((q) => [q[0], q[4]]), ...(cfg().feeds || []).map((u) => [host(u), u])], jobWords = () => PROFS[prof()] || PROFS.other;
  const SIGN = { USD: '$', EUR: '€', GBP: '£', RUB: '₽', JPY: '¥', CNY: '¥' };
  const jc = (j) => (Object.hasOwn(RATES.tjs, j.jc) ? j.jc : 'USD');
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } }, srcOf = (u) => { const h = host(u); return SOURCES.find((q) => host(q[5]) === h || host(q[4]) === h)?.[0] || ''; };
  const check = (k, l, most = LIM[k]) => { if (!Object.hasOwn(ONE, k)) return []; const seen = new Set(), out = []; for (const x of Array.isArray(l) ? l.slice(0, 3000) : []) { const y = x && typeof x === 'object' ? ONE[k](x) : null, id = y && (y.u || y.c); if (y && !seen.has(id)) { seen.add(id); out.push(y); } if (out.length >= most) break; } return k === 'coins' ? out : out.sort((a, b) => b.d.localeCompare(a.d)); };
  const now_ = { news: FEEDS.news, jobs: FEEDS.jobs, coins: FEEDS.coins, posts: FEEDS.posts };
  // a saved set replaces the one on screen only when it is newer and has usable items
  const take = (k, x) => { if (!Object.hasOwn(ONE, k) || !x || typeof x.at !== 'string' || isNaN(Date.parse(x.at)) || Date.parse(x.at) > Date.now() + DAY || Date.parse(x.at) <= Date.parse(now_[k].at)) return false; const items = check(k, x.items); if (!items.length) return false; now_[k] = { at: x.at, items }; return true; };
  const sample = (o) => { for (const k in o) now_[k] = { at: new Date().toISOString(), items: check(k, o[k]) }; };
  const put = (k, items, at = Date.now()) => { const x = { at: new Date(at).toISOString(), items }; now_[k] = x; STORE.putFeed(k, x); render(); };
  const items = (k) => now_[k].items, stamp = (k) => { const m = Date.parse(now_[k].at); return dayMonth(dayAt(m)) + ', ' + hm(minAt(m)); }, none = (k) => now_[k].at === NOTHING.at, when = (k) => (none(k) ? '' : esc(L('updatedAt', { d: stamp(k) })));

  /* ---------- refresh ---------- */
  let busy = '';
  const mine = () => (cfg().feeds || []).map((u) => [u, host(u), '', [], u, 'https://' + host(u) + '/']);
  const refresh = async (k) => { if (busy) return; busy = k; paintNow(); const n = await AUTO.run(k, true); busy = ''; paintNow(); say(n > 0 ? (k === 'coins' ? L('autoDone') : L('feedOk', { n })) : L('feedNone')); };
  const paintNow = () => { if (['news', 'tools'].includes(V.view)) { if (V.view === 'tools') TOOLS.coins(); else render(); } };

  /* ---------- the page ---------- */
  const link = (href, l, cls = 'btn s') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${l}</a>`;
  const sName = (x) => SOURCES.find((q) => q[0] === x.s)?.[1] || host(x.u), sTopics = (x) => { const q = SOURCES.find((y) => y[0] === x.s); return !q ? ['mine'] : isOn(q) ? q[3].filter((t) => topics().includes(t)) : []; };
  const shown = () => items('news').map((x) => ({ x, t: sTopics(x) })).filter((y) => y.t.length);
  const pic = (x) => `<span class="ci c0" aria-hidden="true">${glyph(x[1])}</span>`;
  const profGrid = () => `<div class="cgrid pgrid">${Object.entries(PROFS).map(([k, p]) => `<button type="button" class="ct" data-act="nProf" data-id="${k}" aria-pressed="${k === prof()}">${pic(p)}<span>${name(p)}</span></button>`).join('')}</div>`;
  const mid = (j) => (j.lo + j.hi) / 2;
  const chips = (a, now__, l) => l.map(([k, t]) => `<button data-act="${a}" data-id="${k}" aria-pressed="${k === now__}">${t}</button>`).join('');
  const DRAWN = {
    news: () => { const all_ = shown(), have = topics().filter((k) => all_.some((y) => y.t.includes(k))), own_ = all_.some((y) => y.t[0] === 'mine'), g = V.ng === 'all' || have.includes(V.ng) || (own_ && V.ng === 'mine') ? V.ng : 'all', l = all_.filter((y) => g === 'all' || y.t.includes(g)).map((y) => y.x); return `<div class="seg wrapseg gapb">${chips('nGroup', g, [['all', L('gAll')], ...have.map((k) => [k, name(TOPICS[k])]), ...(own_ ? [['mine', L('gm')]] : [])])}</div><div class="tile">${l.map((x) => `<div class="nrow ni"><a class="grow" href="${esc(x.u)}" target="_blank" rel="noopener noreferrer"><b>${esc(x.t)}</b><span class="mut sm">${esc(sName(x))}, ${nice(x.d)}</span></a><button class="btn s nt" data-act="nTask" data-id="${esc(x.u)}" data-d="news" title="${L('toTask')}" aria-label="${L('toTask')}: ${esc(x.t)}">${icon('plus')}<span>${L('toTask')}</span></button></div>`).join('') || `<p class="emp">${L(busy || AUTO.running.has('news') ? 'nLoading' : 'nEmpty')}</p>`}</div>`; },
    jobs: () => {
      const l = items('jobs').filter((j) => V.jf === 'all' || (V.jf === 'remote' ? j.r : j.lo)), paid = l.filter((j) => j.lo);
      const mainCur = MONEY.cur();
      // a job's amount in its own currency, and the same in the person's main currency
      const inMain = (v, jc) => MONEY.convert(v, jc, mainCur);
      const money = (v, c) => (SIGN[c] || '') + TOOLS.show(Math.round(v)) + (SIGN[c] ? '' : '\u00a0' + c);
      const kish = (v, c) => (SIGN[c] || '') + (v >= 1000 ? TOOLS.show(Math.round(v / 1000)) + 'k' : TOOLS.show(Math.round(v))) + (SIGN[c] ? '' : '\u00a0' + c);
      // how a yearly figure spreads over a year of work: 12 months, 52 weeks, 260 working days, 2080 working hours
      const SPREAD = [['perYearW', 1], ['perMonthW', 12], ['perWeekW', 52], ['perDayW', 260], ['perHourW', 2080]];
      const sorted = paid.map((j) => inMain(mid(j), jc(j))).sort((a, b) => a - b), median = sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : 0;
      const details = (j) => { const c = jc(j), v = mid(j); return `<div class="jdet"><div class="jgrid">${SPREAD.map(([l, d]) => `<div><span class="mut">${L(l)}</span><b class="num">${esc(money(v / d, c))}</b>${c !== mainCur ? `<span class="mut sm num">${esc(money(inMain(v, c) / d, mainCur))}</span>` : ''}</div>`).join('')}</div><p class="mut sm">${L('jobBasis')}</p></div>`; };
      return `<div class="seg wrapseg gapb">${chips('jFilter', V.jf, [['all', L('gAll')], ['remote', L('fRemote')], ['pay', L('fPay')]])}</div><div class="tile"><div class="row wrap gapb"><span class="grow">${esc(L('jobsFor', { x: name(jobWords()) }))}</span><button class="btn s" data-act="nPick">${L('change')}</button></div>${median ? `<p class="gapb"><b>${esc(L('midPay', { a: MONEY.fmt(median) }))}</b> <span class="mut sm">${L('jobsUS')}</span></p>` : ''}${l.map((j) => { const c = jc(j), open = V.job === j.u; return `<div class="nrow jrow"><button class="grow jmain" ${j.lo ? `data-act="jobDet" data-id="${esc(j.u)}" aria-expanded="${open}"` : 'disabled'}><b>${esc(j.t)}</b><span class="mut sm">${[esc(j.c), esc(j.p), j.r ? L('fRemote') : '', nice(j.d), esc(host(j.u))].filter(Boolean).join(', ')}</span></button><span class="jpay num">${j.lo ? `<b>${esc(j.e ? '≈ ' : '')}${esc(kish(j.lo, c))}${j.hi > j.lo ? ' – ' + esc(kish(j.hi, c)) : ''}</b><span class="mut sm">${esc(L('perMonth', { a: money(mid(j) / 12, c) }))}${c !== mainCur ? ' · ' + esc(MONEY.fmt(inMain(mid(j) / 12, c))) : ''}</span>` : `<span class="mut sm">${L('noPay')}</span>`}</span><span class="jacts">${j.lo ? `<button class="btn s ico quiet" data-act="jobDet" data-id="${esc(j.u)}" aria-label="${L('details')}">${icon(open ? 'minus' : 'plus')}</button>` : ''}<a class="btn s" href="${esc(j.u)}" target="_blank" rel="noopener noreferrer">${L('open')}</a><button class="btn s" data-act="nTask" data-id="${esc(j.u)}" data-d="jobs">${L('toTask')}</button></span>${open ? details(j) : ''}</div>`; }).join('') || `<p class="emp">${L(busy || AUTO.running.has('jobs') ? 'nLoading' : V.jf === 'all' ? 'jEmpty' : 'noneHere')}</p>`}<div class="sec"><h3>${L('lookMore')}</h3><div class="row wrap gap">${link('https://www.linkedin.com/jobs/search/?keywords=' + encodeURIComponent(jobWords()[3]), 'LinkedIn')}${link('https://hh.ru/search/vacancy?text=' + encodeURIComponent(jobWords()[0].split(' | ')[1].split(',')[0]), 'hh.ru')}${link('https://himalayas.app/jobs', 'Himalayas')}${link('https://jobicy.com/', 'Jobicy')}</div></div></div>`; },
    src: () => { const p = PROFS[prof()], row_ = (q, own_) => `<div class="nrow"><label class="row grow">${own_ ? '' : `<input type="checkbox" data-src="${q[0]}" ${isOn(q) ? 'checked' : ''}>`}<span class="grow"><b>${esc(q[1])}</b><span class="mut sm addr">${esc(host(q[4]))}${AUTO.said(q[4]) ? '. ' + AUTO.said(q[4]) : ''}</span></span></label>${link(q[5], L('site'))}${own_ ? `<button class="btn s ico quiet" data-act="feedDel" data-id="${esc(q[4])}" aria-label="${esc(L('remove', { x: q[1] }))}">${icon('x')}</button>` : ''}</div>`;
      return `<div class="tile gapb"><div class="row wrap">${p ? pic(p) : ''}<div class="grow"><span class="mut sm">${L('myWork')}</span><b class="blk_">${p ? name(p) : L('notChosen')}</b></div><button class="btn" data-act="nPick">${L('change')}</button></div></div>
<div class="tile gapb"><h2>${L('myTopics')}</h2><div class="cgrid gap">${Object.entries(TOPICS).map(([k, t]) => `<button type="button" class="ct" data-act="nTopic" data-id="${k}" aria-pressed="${topics().includes(k)}">${pic(t)}<span>${name(t)}</span></button>`).join('')}</div></div>
<div class="tile"><div class="sh"><h2 class="grow">${L('nSites')}</h2><button class="btn s" data-act="opml">${L('opml')}</button><button class="btn s pri" data-act="feedAdd">${L('addFeed')}</button></div>${mine().length ? `<div class="sec"><h3>${L('gm')}</h3>${mine().map((q) => row_(q, true)).join('')}</div>` : ''}${topics().map((t) => { const l = SOURCES.filter((q) => q[3].find((x) => topics().includes(x)) === t); return l.length ? `<div class="sec"><h3>${name(TOPICS[t])}</h3>${l.map((q) => row_(q)).join('')}</div>` : ''; }).join('')}</div>`; },
    pick: () => `<div class="tile"><h2>${L('profT')}</h2>${profGrid()}</div>`,
  };
  const draw = () => {
    const t = V.nt === 'pick' || !chosen() ? 'pick' : V.nt, k = t === 'src' || t === 'pick' || !items(t).length ? '' : t; $('nTabs').hidden = t === 'pick'; box('nTabs', chips('nTab', t, [['news', L('nNews')], ['jobs', L('nJobs')], ['src', L('nSrc')]]));
    $('nSub').textContent = k ? L('updatedAt', { d: stamp(k) }) : ''; box('nTools', ['news', 'jobs'].includes(t) ? `<button class="btn pri" data-act="nRefresh" ${busy ? 'disabled' : ''}>${L(busy ? 'refreshing' : 'refresh')}</button>` : '');
    box('nBody', DRAWN[t]());
  };
  const act = {
    nTab: (e) => { V.nt = e.dataset.id; paint(); }, nGroup: (e) => { V.ng = e.dataset.id; paint(); }, jFilter: (e) => { V.jf = e.dataset.id; paint(); }, jobDet: (e) => { V.job = V.job === e.dataset.id ? '' : e.dataset.id; paint(); }, nRefresh: () => refresh(V.nt === 'jobs' ? 'jobs' : 'news'), coinsGo: () => refresh('coins'),
    nTask: (e) => { const k = e.dataset.d === 'jobs' ? 'jobs' : 'news', x = items(k).find((q) => q.u === e.dataset.id); if (!x) return; const t = { ...bare(parse('')), t: L(k === 'jobs' ? 'applyT' : 'readT', { x: x.t + (x.c ? ', ' + x.c : '') }), notes: x.u, est: k === 'jobs' ? 45 : 15, id: uid() }; save('tasks', t); say(L('added', { x: t.t }), L('undo'), () => STORE.put('tasks', t.id, null)); },
    nPick: () => { V.nt = 'pick'; paint(); }, nProf: (e) => { choose(e.dataset.id); V.nt = 'news'; paint(); },
    nTopic: (e) => { const l = topics(), t = e.dataset.id; setCfg({ topics: l.includes(t) ? l.filter((x) => x !== t) : [...l, t] }); soon(); },
    feedAdd: () => S.feedAdd(), feedDel: (e) => setCfg({ feeds: (cfg().feeds || []).filter((u) => u !== e.dataset.id) }),
    opml: () => { const x = (v) => esc(v), l = [...mine(), ...used()]; down('news-feeds.opml', '<?xml version="1.0" encoding="UTF-8"?>\n<opml version="2.0"><head><title>Ruznoma</title></head><body>\n' + l.map((q) => `<outline type="rss" text="${x(q[1])}" title="${x(q[1])}" xmlUrl="${x(q[4])}" htmlUrl="${x(q[5])}"/>`).join('\n') + '\n</body></opml>\n', L('opmlOk')); },
  };
  // a new profession or topic: its headlines and jobs are loaded at once
  let st = 0; const soon = () => { clearTimeout(st); st = setTimeout(() => AUTO.run('news'), 1500); };
  const choose = (p) => { if (!Object.hasOwn(PROFS, p)) return; const other = p !== prof(); setCfg({ prof: p, topics: null }); if (!other) return; now_.jobs = FEEDS.jobs; now_.news = FEEDS.news; soon(); setTimeout(() => AUTO.run('jobs'), 1600); };
  document.addEventListener('change', (e) => { const k = e.target.dataset?.src; if (!k) return; setCfg({ src: { ...(cfg().src || {}), [k]: e.target.checked } }); soon(); });
  S.feedAdd = () => show('feedAdd', '', head(L('addFeed')) + `<div class="g">${fld('RSS', inp('u', '', 'inputmode="url" placeholder="https://"'), 1)}</div>` + foot(0, L('add')));
  SAVE.feedAdd = (v) => { const u = web(v.u); if (u) { setCfg({ feeds: [...new Set([...(cfg().feeds || []), u])].slice(0, 30) }); soon(); } V.nt = 'src'; render(); };
  return { draw, act, sample, name, choose, jobWords, check, take, put, items, when, stamp, web, refresh, feeds, get busy() { return busy; } };
})();
