/* Tools: small everyday helpers. Each one has html() for its fields and update() for its answer.
   What is typed is remembered on this device only; passwords and QR texts are never kept. */
const TOOLS = (() => {
  const IDS = [['calc', 'tCalc'], ['money', 'tMoney'], ['speed', 'tSpeed'], ['map', 'tMap'], ['units', 'tUnits'], ['world', 'tWorld'], ['timer', 'tTimer'], ['dates', 'tDates'], ['qr', 'tQr'], ['sys', 'tSys']];
  const forget = () => { M = {}; SW.on = SW.acc = CD.end = CD.left = 0; SW.laps = []; built = ''; };
  const list = () => IDS.map(([id, k]) => [id, L(k)]);
  let M = {}; try { const x = JSON.parse(onDevice('tools') || '{}'); if (x && typeof x === 'object' && !Array.isArray(x)) M = x; } catch { M = {}; }
  const mem = (k, d) => { const v = M[k]; return typeof v === typeof d && Array.isArray(v) === Array.isArray(d) ? v : d; }, keep = (k, v) => { M[k] = v; onDevice('tools', JSON.stringify(M)); };
  const val = (n) => $('tl_' + n)?.value ?? '', put = (n, v) => { if ($('tl_' + n)) $('tl_' + n).textContent = v; };
  const f = (l, i, w) => `<label class="${w || ''}"><span>${l}</span>${i}</label>`, input = (n, v, x = '') => `<input id="tl_${n}" value="${esc(v)}" autocomplete="off" maxlength="200" ${x}>`, pick = (n, o, v) => `<select id="tl_${n}">${opt(o, v)}</select>`;
  const act = (a, l, cls = '', x = '') => `<button type="button" class="btn ${cls}" data-tool="${a}" ${x}>${l}</button>`;
  const num = (s) => { const x = parseFloat(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')); return Number.isFinite(x) ? x : null; };
  // 1234567.891 -> 1 234 567.891, at most 12 digits that mean something
  const show = (x, digits = 12) => { if (!Number.isFinite(x)) return '—'; let s = String(+x.toPrecision(digits)); if (/e/.test(s)) return s.replace('e+', 'e'); const [a, b] = s.split('.'); s = a.replace(/\B(?=(\d{3})+$)/g, '\u202f'); return (s + (b ? '.' + b : '')).replace('-', '−'); };

  /* ---------- calculator: its own small reader, no eval ---------- */
  // sum = term {+ - term}; term = power {* / power}; power = unary {^ power}; "200 + 10%" adds 10% of 200
  const calc = (src) => {
    const s = String(src).slice(0, 300).replace(/[\s\u00a0\u202f]/g, '').replace(/,/g, '.').replace(/×/g, '*').replace(/[÷:]/g, '/').replace(/[−–—]/g, '-'), at = { i: 0, deep: 0 }, peek = () => s[at.i], eat = (c) => (peek() === c ? (at.i++, true) : false);
    const atom = () => { if (eat('(')) { if (++at.deep > 50) throw 0; const v = sum(); if (at.i < s.length && !eat(')')) throw 0; at.deep--; return { v }; } if (eat('√')) return { v: Math.sqrt(unary().v) }; const m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(at.i)); if (!m) throw 0; at.i += m[0].length; return { v: +m[0] }; };
    const unary = () => { if (eat('-')) { const u = unary(); return { ...u, v: -u.v }; } if (eat('+')) return unary(); const a = atom(); if (eat('^')) return { v: a.v ** unary().v }; if (eat('%')) return { v: a.v / 100, pct: true }; return a; };
    const term = () => { let a = unary(); while (peek() === '*' || peek() === '/' || peek() === '(') { const op = peek() === '(' ? '*' : s[at.i++], b = unary(); a = { v: op === '*' ? a.v * b.v : a.v / b.v }; } return a; };
    const sum = () => { let a = term().v; while (peek() === '+' || peek() === '-') { const op = s[at.i++], b = term(), x = b.pct ? a * b.v : b.v; a = op === '+' ? a + x : a - x; } return a; };
    if (!s) return null; const v = sum(); if (at.i < s.length || !Number.isFinite(v)) throw 0; return v;
  };
  const type = (c) => { const e = $('tl_expr'), a = e.selectionStart ?? e.value.length, b = e.selectionEnd ?? a; e.value = e.value.slice(0, a) + c + e.value.slice(b); e.setSelectionRange(a + c.length, a + c.length); update(); };
  const hist = () => mem('hist', []).filter((h) => Array.isArray(h) && h.length === 2).slice(0, 10);
  const equals = () => { let v; try { v = calc(val('expr')); } catch { put('res', L('cError')); return; } if (v == null) return; const r = String(+v.toPrecision(12)); if (r !== val('expr')) keep('hist', [[val('expr').slice(0, 80), r], ...hist()].slice(0, 10)); $('tl_expr').value = r; keep('expr', r); update(); drawHist(); };
  const drawHist = () => { if ($('tl_hist')) $('tl_hist').innerHTML = hist().map(([a, b]) => `<button type="button" class="hrow" data-tool="recall" data-v="${esc(b)}"><span class="mut">${esc(a)}</span><b class="num">${esc(show(+b))}</b></button>`).join('') || `<p class="emp">${L('cEmpty')}</p>`; };

  /* ---------- the ten tools ---------- */
  const COINS = () => NEWS.items('coins'), CUR = Object.keys(RATES.tjs), coin = (c) => COINS().find((x) => x.c === c), perTjs = (c) => (Object.hasOwn(RATES.tjs, c) ? RATES.tjs[c] : (coin(c)?.usd || 0) * RATES.tjs.USD), curAll = () => [...CUR.map((c) => [c, curName(c)]), ...COINS().filter((x) => !CUR.includes(x.c)).map((x) => [x.c, x.c + ' · ' + x.n])], curName = (c) => { try { const n = new Intl.DisplayNames([LANGS[LI][0], 'ru'], { type: 'currency' }).of(c); return n === c ? c : c + ' · ' + n; } catch { return c; } };
  const UNIT = {
    uLen: { mm: 0.001, cm: 0.01, m: 1, km: 1000, inch: 0.0254, ft: 0.3048, yd: 0.9144, mile: 1609.344 }, uMass: { mg: 1e-6, g: 0.001, kg: 1, t: 1000, oz: 0.028349523125, lb: 0.45359237 }, uTemp: { '°C': 0, '°F': 0, K: 0 },
    uVol: { ml: 0.001, l: 1, 'm³': 1000, cup: 0.2365882365, 'gal (US)': 3.785411784 }, uArea: { 'm²': 1, 'km²': 1e6, ha: 1e4, sotka: 100, 'ft²': 0.09290304, acre: 4046.8564224 }, uSpeed: { 'km/h': 1, 'm/s': 3.6, mph: 1.609344, knot: 1.852 }, uData: { KB: 1, MB: 1e3, GB: 1e6, TB: 1e9, MiB: 1048.576, GiB: 1073741.824 },
  };
  const UL = { sotka: ['100 m²', 'сотка', 'сотих'], cup: ['cup (US)', 'чашка (США)', 'пиёла (ИМА)'], inch: ['inch', 'дюйм', 'дюйм'], ft: ['foot', 'фут', 'фут'], yd: ['yard', 'ярд', 'ярд'], mile: ['mile', 'миля', 'мил'], mm: ['mm', 'мм', 'мм'], cm: ['cm', 'см', 'см'], m: ['m', 'м', 'м'], km: ['km', 'км', 'км'], mg: ['mg', 'мг', 'мг'], g: ['g', 'г', 'г'], kg: ['kg', 'кг', 'кг'], t: ['t', 'т', 'т'], oz: ['ounce', 'унция', 'унсия'], lb: ['pound', 'фунт', 'фунт'], ml: ['ml', 'мл', 'мл'], l: ['l', 'л', 'л'], 'm³': ['m³', 'м³', 'м³'], 'gal (US)': ['gallon (US)', 'галлон (США)', 'галлон (ИМА)'], 'm²': ['m²', 'м²', 'м²'], 'km²': ['km²', 'км²', 'км²'], ha: ['hectare', 'гектар', 'гектар'], 'ft²': ['ft²', 'фут²', 'фут²'], acre: ['acre', 'акр', 'акр'], 'km/h': ['km/h', 'км/ч', 'км/соат'], 'm/s': ['m/s', 'м/с', 'м/с'], mph: ['mile/h', 'миля/ч', 'мил/соат'], knot: ['knot', 'узел', 'гиреҳ'] };
  const unitName = (u) => (UL[u] ? UL[u][LI] : u), kindNow = () => (Object.hasOwn(UNIT, mem('uk', 'uLen')) ? mem('uk', 'uLen') : 'uLen');
  const convert = (kind, x, a, b) => { if (kind !== 'uTemp') return (x * UNIT[kind][a]) / UNIT[kind][b]; const c = a === '°F' ? (x - 32) / 1.8 : a === 'K' ? x - 273.15 : x; return b === '°F' ? c * 1.8 + 32 : b === 'K' ? c + 273.15 : c; };
  const clocks = () => { const c = cfg().clocks; return Array.isArray(c) ? c.filter((x) => CITY.all[x]).slice(0, 20) : [...new Set([city().id, 'Moscow', 'Istanbul', 'Dubai', 'New York'])]; };
  const SW = { on: 0, acc: 0, laps: [] }, CD = { end: 0, left: 0 };
  { const s = mem('sw', {}); if (Number.isFinite(s.on) && Number.isFinite(s.acc)) { SW.on = s.on; SW.acc = s.acc; SW.laps = Array.isArray(s.laps) ? s.laps.filter(Number.isFinite).slice(0, 50) : []; } const c = mem('cd', {}); if (Number.isFinite(c.end) && Number.isFinite(c.left)) { CD.end = c.end; CD.left = c.left; } }
  const swNow = () => SW.acc + (SW.on ? Date.now() - SW.on : 0), tenth = (ms) => clk(Math.floor(ms / 1000)) + '.' + Math.floor((ms % 1000) / 100);
  let sysT = 0;
  /* ---------- diagnostics: read-only facts about the computer ---------- */
  const gb = (n) => (n / 1073741824).toFixed(n >= 1073741824 * 10 ? 0 : 1) + ' GB', pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);
  const bar = (p_, warn) => `<div class="bg"><i class="${warn && p_ > warn ? 'ov' : ''}" style="width:${Math.min(100, p_)}%"></i></div>`;
  const dur2 = (sec) => { const d = Math.floor(sec / 86400), h = Math.floor((sec % 86400) / 3600), m = Math.floor((sec % 3600) / 60); return (d ? N('day', d) + ' ' : '') + (h || d ? h + C('hm')[LI][0] + ' ' : '') + m + C('hm')[LI][1]; };
  const row = (l, v, b = '') => `<div class="mrow"><span class="grow">${l}</span><span class="num">${esc(v)}</span></div>${b}`;
  const PLAT = { linux: 'Linux', win32: 'Windows', darwin: 'macOS' };
  const sysDraw = async (first) => {
    const box = $('tl_sys'); if (!box) { clearInterval(sysT); sysT = 0; return; }
    if (first) { clearInterval(sysT); sysT = setInterval(() => sysDraw(false), 2000); }
    let d = null; try { d = await DESK.diag(); } catch (e) { console.error(e); }
    if (!$('tl_sys')) return;
    if (!d) return;
    const cpu = d.cpu == null ? '…' : d.cpu + '%', memUsed = d.memTotal - d.memFree;
    box.innerHTML = `<div class="facts">
      <div><span class="mut">${L('sysCpu')}</span><b class="num">${esc(cpu)}</b></div>
      <div><span class="mut">${L('sysMemory')}</span><b class="num">${esc(pct(memUsed, d.memTotal))}%</b></div>
      <div><span class="mut">${L('sysDisk')}</span><b class="num">${d.disk ? esc(pct(d.disk.total - d.disk.free, d.disk.total)) + '%' : '—'}</b></div>
      <div><span class="mut">${L('sysUptime')}</span><b class="num">${esc(dur2(d.uptime))}</b></div></div>
      <div class="tile up gap">
      ${row(L('sysCpuUse'), cpu, d.cpu != null ? bar(d.cpu, 90) : '')}
      ${row(L('sysMemory'), gb(memUsed) + ' / ' + gb(d.memTotal), bar(pct(memUsed, d.memTotal), 90))}
      ${d.disk ? row(L('sysDisk'), gb(d.disk.total - d.disk.free) + ' / ' + gb(d.disk.total) + ', ' + L('sysFree', { x: gb(d.disk.free) }), bar(pct(d.disk.total - d.disk.free, d.disk.total), 90)) : ''}
      ${row(L('sysRam'), gb(d.procMem))}
      ${row(L('sysCores'), d.cores + (d.model ? ' · ' + esc(d.model) : ''))}
      ${row(L('sysSystem'), (PLAT[d.platform] || d.platform) + ' ' + d.arch + ' · ' + d.release)}
      ${row(L('sysUptime'), dur2(d.uptime))}
      ${row(L('sysAppUp'), dur2(d.appUptime))}
      ${row(L('sysApp'), 'Ruznoma ' + d.app + ' · Electron ' + d.electron + ' · Chromium ' + d.chrome.split('.')[0])}</div>`;
  };
  let qrCells = null;
  const qrPath = (text) => { qrcode.stringToBytes = (s) => [...new TextEncoder().encode(s)]; const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`; return { n, d }; };

  const coinsHtml = () => { const c = MONEY.cur(), k = RATES.tjs.USD / RATES.tjs[c]; return `<div class="sh"><h3 class="grow">${L('crypto')}</h3><button type="button" class="btn s" data-act="coinsGo" ${NEWS.busy ? 'disabled' : ''}>${L(NEWS.busy === 'coins' ? 'refreshing' : 'refresh')}</button></div>${COINS().map((x) => `<div class="mrow"><span class="grow"><b>${esc(x.c)}</b> <span class="mut">${esc(x.n)}</span></span><span class="num cch ${x.ch == null ? 'mut' : x.ch < 0 ? 'bad' : 'up'}" title="${L('in24')}">${x.ch == null ? '' : (x.ch < 0 ? '−' : '+') + Math.abs(x.ch).toFixed(2) + '%'}</span><span class="cpr num"><b>$${esc(show(x.usd, 7))}</b>${c === 'USD' ? '' : `<span class="mut sm">${esc(MONEY.fmt(x.usd * k, c))}</span>`}</span></div>`).join('')}<p class="mut sm gap">${esc(L('coinsAt', { d: NEWS.when('coins') ? NEWS.stamp('coins') : '–' }))} <a class="lnk" href="https://www.coingecko.com/en/api" target="_blank" rel="noopener noreferrer">${L('dataBy')}</a></p>`; };
  const coins = () => { if (V.view === 'tools' && V.tool === 'money' && $('tl_coins')) { $('tl_coins').innerHTML = coinsHtml(); update(); } };
  const T = {
    calc: {
      html: () => `<div class="two"><div><input id="tl_expr" class="num" inputmode="decimal" data-ops autocomplete="off" maxlength="300" aria-label="${L('expr')}" value="${esc(mem('expr', ''))}"><output class="ans num" id="tl_res" aria-live="polite"></output><div class="keys">${['C', '(', ')', '⌫', '7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '−', '0', '.', '%', '+', '√', '^', '='].map((k) => `<button type="button" class="${/[\d.]/.test(k) ? '' : k === '=' ? 'eq' : 'op'}" data-tool="key" data-v="${k}" ${k === 'C' ? `aria-label="${L('clear')}"` : k === '⌫' ? `aria-label="${L('back')}"` : ''}>${k}</button>`).join('')}</div></div><div><h3>${L('cHist')}</h3><div id="tl_hist"></div></div></div>`,
      after: drawHist,
      update: () => { keep('expr', val('expr')); try { const v = calc(val('expr')); put('res', v == null ? '0' : show(v)); } catch { put('res', '…'); } },
    },
    money: {
      html: () => `<div class="g3">${f(L('amount'), input('amt', mem('amt', '100'), 'inputmode="decimal" class="big num"'))}${f(L('from'), pick('ca', curAll(), mem('ca', 'USD')))}${act('swapCur', icon('swap'), 'ico', `aria-label="${L('swap')}"`)}${f(L('to'), pick('cb', curAll(), mem('cb', 'TJS')))}</div><output class="ans num" id="tl_res" aria-live="polite"></output><p class="mut" id="tl_one"></p><div class="g">${f(`<span id="tl_yl"></span>`, input('own', '', 'inputmode="decimal"'))}</div><div class="tab" id="tl_tab"></div><p class="mut sm" id="tl_src"></p><p class="mut sm"><a class="lnk" href="https://nbt.tj/" target="_blank" rel="noopener noreferrer">${L('checkNbt')}</a></p><div class="sec" id="tl_coins">${coinsHtml()}</div>`,
      update: () => {
        const a = val('ca'), b = val('cb'), x = num(val('amt')), mine = num(val('own')), r = mine > 0 ? mine : perTjs(a) / (perTjs(b) || 1), old = dn(now().iso) - dn(RATES.date); keep('amt', val('amt')); keep('ca', a); keep('cb', b);
        put('res', x == null ? '—' : show(+(x * r).toFixed(Math.abs(x * r) < 1 ? 6 : 2)) + ' ' + b); put('one', `1 ${a} = ${show(r, 6)} ${b}`); put('yl', L('yourRate', { a, b }));
        $('tl_tab').innerHTML = ['TJS', 'USD', 'EUR', 'RUB', 'UZS', 'CNY', 'TRY', 'AED'].filter((c) => c !== a && c !== b).map((c) => `<div><span class="mut">${c}</span><b class="num">${x == null ? '—' : show(((v) => +v.toFixed(v >= 1000 ? 0 : v < 1 ? 4 : 2))((x * RATES.tjs[a]) / RATES.tjs[c]))}</b></div>`).join('');
        put('src', L('rateOf', { d: dayMonth(RATES.date) + ' ' + RATES.date.slice(0, 4) }) + '. ' + (old > 3 ? L('rateOld', { t: N('day', old) }) : ''));
      },
    },
    speed: { html: () => `<div class="speed"><output class="huge num" id="tl_res">0</output><div><span id="tl_unit">${L('spMbps')}</span> <span class="mut">${L('spDown')}</span></div><div class="prog"><i id="tl_bar"></i></div><p id="tl_msg" class="mut">${L('spUse', { n: 25 })}</p>${act('speed', L('spStart'), 'pri', 'id="tl_go"')}</div><p class="mut sm gap">${L('spOther')} <a class="lnk" href="https://fast.com" target="_blank" rel="noopener noreferrer">fast.com</a>, <a class="lnk" href="https://www.speedtest.net" target="_blank" rel="noopener noreferrer">speedtest.net</a></p>`, update: () => {} },
    map: { html: () => MAP.html(mem('ma', city().id), mem('mb', city().tj ? 'Khujand' : 'Dushanbe')), after: () => MAP.start(), update: () => { keep('ma', val('ma')); keep('mb', val('mb')); MAP.update(); } },
    units: {
      html: () => { const k = kindNow(), us = Object.keys(UNIT[k]).map((u) => [u, unitName(u)]); return `<div class="seg wrapseg gapb">${Object.keys(UNIT).map((x) => `<button type="button" data-tool="kind" data-v="${x}" aria-pressed="${x === k}">${L(x)}</button>`).join('')}</div><div class="g3">${f(L('uVal'), input('uv', mem('uv', '1'), 'inputmode="decimal" class="big num"'))}${f(L('from'), pick('ua', us, Object.hasOwn(UNIT[k], mem('ua_' + k, '')) ? mem('ua_' + k, '') : us[k === 'uTemp' ? 0 : 2][0]))}${act('swapUnit', icon('swap'), 'ico', `aria-label="${L('swap')}"`)}${f(L('to'), pick('ub', us, Object.hasOwn(UNIT[k], mem('ub_' + k, '')) ? mem('ub_' + k, '') : us[1][0]))}</div><output class="ans num" id="tl_res" aria-live="polite"></output><div class="tab" id="tl_tab"></div>`; },
      update: () => { const k = kindNow(), x = num(val('uv')), a = val('ua'), b = val('ub'); keep('uv', val('uv')); keep('ua_' + k, a); keep('ub_' + k, b); put('res', x == null ? '—' : show(convert(k, x, a, b), 8) + ' ' + unitName(b)); $('tl_tab').innerHTML = Object.keys(UNIT[k]).filter((u) => u !== a && u !== b).map((u) => `<div><span class="mut">${esc(unitName(u))}</span><b class="num">${x == null ? '—' : show(convert(k, x, a, u), 6)}</b></div>`).join(''); },
    },
    world: {
      html: () => `<div id="tl_ck"></div><div class="row gap">${`<select id="tl_ac" aria-label="${L('addCity')}">${opt(CITY.sorted().filter(([id]) => !clocks().includes(id)), '')}</select>`}${act('addClock', L('add'), 'pri')}</div>`,
      update: () => { const mine = tz(), t = now(); $('tl_ck').innerHTML = clocks().map((id) => { const o = CITY.offset(CITY.get(id).zone), d = new Date(Date.now() + o), diff = (o - mine) / MIN, iso = d.toISOString().slice(0, 10), m = d.getUTCHours() * 60 + d.getUTCMinutes(); return `<div class="ckr"><div class="grow"><b>${esc(CITY.name(id))}</b><div class="mut sm">${[diff ? L(diff > 0 ? 'ahead' : 'behind', { t: dur(Math.abs(diff)) }) : id === city().id ? L('yourCity') : L('mSame'), iso !== t.iso && nice(iso)].filter(Boolean).join(', ')}</div></div><span class="ctime num ${m >= 420 && m < 1200 ? '' : 'mut'}">${hm(m)}</span><button type="button" class="btn s ico quiet" data-tool="delClock" data-v="${esc(id)}" aria-label="${esc(L('remove', { x: CITY.name(id) }))}">${icon('x')}</button></div>`; }).join(''); },
    },
    timer: {
      html: () => `<div class="two"><div><h3>${L('countdown')}</h3><div class="huge num" id="tl_cd"></div><div class="row wrap gap" id="tl_cb"></div></div><div><h3>${L('stopwatch')}</h3><div class="huge num" id="tl_sw"></div><div class="row wrap gap" id="tl_sb"></div><div id="tl_laps"></div></div></div>`,
      update: () => {
        const on = CD.end > 0, left = on ? Math.max(0, CD.end - Date.now()) : CD.left, h = on || CD.left ? act('cdPause', L(on ? 'pause' : 'resume'), 'pri') + act('cdReset', L('reset')) : `<input id="tl_cm" class="num" type="number" min="1" max="1440" inputmode="numeric" value="${mem('cm', 5)}" aria-label="${L('minutesW')}">` + act('cdStart', L('start'), 'pri') + [1, 3, 10, 30].map((m) => act('cdSet', dur(m), 's', `data-v="${m}"`)).join('');
        put('cd', clk(Math.ceil(left / 1000))); if ($('tl_cb').dataset.h !== h) { $('tl_cb').dataset.h = h; $('tl_cb').innerHTML = h; }
        put('sw', tenth(swNow())); const s = act('swGo', L(SW.on ? 'pause' : SW.acc ? 'resume' : 'start'), 'pri') + (SW.on ? act('swLap', L('lap')) : SW.acc ? act('swReset', L('reset')) : ''); if ($('tl_sb').dataset.h !== s) { $('tl_sb').dataset.h = s; $('tl_sb').innerHTML = s; }
        const l = SW.laps.map((x, i) => `<div class="ckr"><span class="grow mut">${L('lap')} ${SW.laps.length - i}</span><b class="num">${tenth(x)}</b></div>`).join(''); if ($('tl_laps').dataset.n !== String(SW.laps.length)) { $('tl_laps').dataset.n = SW.laps.length; $('tl_laps').innerHTML = l; }
      },
    },
    dates: {
      html: () => { const d = now().iso; return `<div class="two"><div><h3>${L('dBetween')}</h3><div class="g1">${f(L('dStart'), input('d1', d, DATE))}${f(L('dEnd'), input('d2', add(d, 30), DATE))}</div><output class="ans num" id="tl_r1" aria-live="polite"></output><p class="mut" id="tl_r1b"></p></div><div><h3>${L('dAdd')}</h3><div class="g1">${f(L('dStart'), input('d3', d, DATE))}${f(L('dHow'), input('dn', mem('dn', '100'), 'inputmode="numeric"'))}</div><output class="ans num" id="tl_r2" aria-live="polite"></output><p class="mut" id="tl_r2b"></p></div></div>`; },
      update: () => {
        const ok = (s) => /^\d{4}-\d\d-\d\d$/.test(s) && !isNaN(dn(s)) && +s.slice(0, 4) >= 1900 && +s.slice(0, 4) <= 2200, a = val('d1'), b = val('d2'), c = val('d3'), n = Math.round(num(val('dn').replace('−', '-')) ?? NaN); keep('dn', val('dn'));
        if (ok(a) && ok(b)) { const [x, y] = a < b ? [a, b] : [b, a], days = dn(y) - dn(x); let wk = 0; const full = Math.floor(days / 7); wk = full * 5; for (let i = full * 7; i < days; i++) if (dow(add(x, i)) < 5) wk++; let mo = (+y.slice(0, 4) - +x.slice(0, 4)) * 12 + +y.slice(5, 7) - +x.slice(5, 7); if (mo && nextDate(add(x, 0), 'month', add(x, 0)) && stepMonths(x, mo) > y) mo--; const rest = dn(y) - dn(stepMonths(x, mo)); put('r1', N('day', days)); put('r1b', (mo ? L('dSpan', { y: Math.floor(mo / 12), m: mo % 12, d: rest }).replace(/^0 \S+ /, '') + ' · ' : '') + L('dWork', { n: wk })); } else { put('r1', '—'); put('r1b', ''); }
        if (ok(c) && Number.isFinite(n) && Math.abs(n) <= 100000) { const r = add(c, n); put('r2', dayMonth(r) + ' ' + r.slice(0, 4)); put('r2b', C('wd')[dow(r)] + ' · ' + L('dHij', { x: PRAYER.hijri(r).text })); } else { put('r2', '—'); put('r2b', ''); }
      },
    },
    qr: { html: () => `<div class="two"><div>${f(L('qText'), '<textarea id="tl_q" rows="5" maxlength="1500"></textarea>')}<p class="mut sm gap" id="tl_qm"></p></div><div class="qr"><div id="tl_qr"></div>${act('qrSave', L('qSave'), '', 'id="tl_qs"')}</div></div>`, update: () => { const t = val('q').trim(); qrCells = null; let m = ''; if (!t) m = L('qEmpty'); else try { qrCells = qrPath(t); } catch { m = L('qLong'); } put('qm', m); $('tl_qr').innerHTML = qrCells ? `<svg viewBox="-3 -3 ${qrCells.n + 6} ${qrCells.n + 6}" role="img" aria-label="${L('tQr')}"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff"/><path d="${qrCells.d}" fill="#000" shape-rendering="crispEdges"/></svg>` : ''; if ($('tl_qs')) $('tl_qs').disabled = !qrCells; } },
    sys: { html: () => `<div id="tl_sys"><p class="emp">${L('loading')}</p></div>`, after: () => sysDraw(true), update: () => {} },
  };

  /* ---------- internet speed: downloads test files from Cloudflare and counts the bytes ---------- */
  let testing = null;
  const speed = async () => {
    if (testing) return testing.abort(); const me = testing = new AbortController(), CAP = 20e6, file = (n) => 'https://speed.cloudflare.com/__down?bytes=8000000&n=' + n + '-' + Date.now(), go_ = (l) => { if ($('tl_go')) $('tl_go').textContent = L(l); };
    go_('stop'); put('msg', L('spRun')); put('res', '…'); let bytes = 0, rate = 0, ping = Infinity;
    try {
      for (let i = 0; i < 5; i++) { const t = performance.now(), r = await fetch('https://speed.cloudflare.com/__down?bytes=0&n=' + i + '-' + Date.now(), { cache: 'no-store', signal: me.signal }); if (!r.ok) throw 0; await r.text(); ping = Math.min(ping, performance.now() - t); }
      const t0 = performance.now(); let tA = t0, bA = 0, warm = false; const over = () => bytes >= CAP || performance.now() - t0 > 8000;
      const line = async (n) => { while (!over() && !me.signal.aborted) { const r = await fetch(file(n), { cache: 'no-store', signal: me.signal }); if (!r.ok) throw 0; const rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; bytes += value.length; const t = performance.now(); if (!warm && t - t0 > 600) { warm = true; tA = t; bA = bytes; } if (t > tA + 150) { rate = ((bytes - bA) * 8) / (t - tA) / 1000; put('res', rate < 10 ? rate.toFixed(1) : String(Math.round(rate))); if ($('tl_bar')) $('tl_bar').style.width = Math.min(100, Math.max(bytes / CAP, (t - t0) / 8000) * 100) + '%'; } if (over()) { rd.cancel().catch(() => {}); break; } } } };
      await Promise.all([line(1), line(2), line(3)]); if (!rate) rate = (bytes * 8) / (performance.now() - t0) / 1000;
      put('res', rate < 10 ? rate.toFixed(1) : String(Math.round(rate))); if ($('tl_bar')) $('tl_bar').style.width = '100%'; put('msg', L(rate < 5 ? 'sp1' : rate < 50 ? 'sp2' : 'sp3') + '. ' + L('spPing') + ': ' + L('spMs', { n: Math.round(ping) }) + ', ' + L('spUsed', { n: Math.round(bytes / 1e6) }));
    } catch { if ($('tl_msg')) { put('res', '0'); $('tl_bar').style.width = 0; put('msg', me.signal.aborted ? L('spUse', { n: 25 }) : L('spFail')); } }
    if (testing === me) testing = null; go_('spAgain');
  };

  /* ---------- buttons ---------- */
  const DO = {
    key: (b) => { const v = b.dataset.v; if (v === 'C') { $('tl_expr').value = ''; update(); } else if (v === '⌫') { const e = $('tl_expr'); e.value = e.value.slice(0, -1); update(); } else if (v === '=') equals(); else type(v); }, recall: (b) => type(b.dataset.v),
    swapCur: () => { const a = val('ca'); $('tl_ca').value = val('cb'); $('tl_cb').value = a; $('tl_own').value = ''; update(); }, swapUnit: () => { const a = val('ua'); $('tl_ua').value = val('ub'); $('tl_ub').value = a; update(); }, kind: (b) => { keep('uk', b.dataset.v); draw(true); },
    speed, addClock: () => { if (val('ac')) { setCfg({ clocks: [...clocks(), val('ac')] }); draw(true); } }, delClock: (b) => { setCfg({ clocks: clocks().filter((x) => x !== b.dataset.v) }); draw(true); },
    cdStart: () => { const m = Math.max(1, Math.min(1440, Math.round(num(val('cm')) || 5))); keep('cm', m); audio(); CD.end = Date.now() + m * MIN; CD.left = 0; cdKeep(); }, cdSet: (b) => { audio(); CD.end = Date.now() + +b.dataset.v * MIN; CD.left = 0; cdKeep(); }, cdPause: () => { if (CD.end) { CD.left = Math.max(0, CD.end - Date.now()); CD.end = 0; } else { audio(); CD.end = Date.now() + CD.left; CD.left = 0; } cdKeep(); }, cdReset: () => { CD.end = CD.left = 0; cdKeep(); },
    swGo: () => { if (SW.on) { SW.acc += Date.now() - SW.on; SW.on = 0; } else SW.on = Date.now(); swKeep(); }, swLap: () => { SW.laps = [swNow(), ...SW.laps].slice(0, 50); swKeep(); }, swReset: () => { SW.on = SW.acc = 0; SW.laps = []; swKeep(); },
    route: () => {}, zoomIn: () => MAP.zoom(1.6), zoomOut: () => MAP.zoom(1 / 1.6), mapAll: () => MAP.world(), swapMap: () => { const a = val('ma'); $('tl_ma').value = val('mb'); $('tl_mb').value = a; update(); },
    qrSave: () => { if (!qrCells) return; const k = 16, n = qrCells.n + 8, c = document.createElement('canvas'); c.width = c.height = n * k; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, n * k, n * k); g.scale(k, k); g.translate(4, 4); g.fillStyle = '#000'; g.fill(new Path2D(qrCells.d)); c.toBlob((b) => down('qr.png', b, L('qOk'))); },
  };
  const cdKeep = () => { keep('cd', { ...CD }); update(); }, swKeep = () => { keep('sw', { ...SW }); update(); };

  /* ---------- drawing: the fields are built once per tool and language, then only answers change ---------- */
  let built = '', fast = 0;
  const update = (e) => T[V.tool].update(e);
  const draw = (again) => {
    if (!Object.hasOwn(T, V.tool)) V.tool = 'calc'; const key = V.tool + LI;
    if (again || built !== key || !$('tl_box')) {
      built = key; MAP.stop(); $('toolBody').innerHTML = `<div class="tgrid" role="tablist">${IDS.map(([id, k]) => `<button type="button" role="tab" data-act="tool" data-id="${id}" aria-selected="${id === V.tool}">${icon('t-' + id)}<span>${L(k)}</span></button>`).join('')}</div><div class="tile tool" id="tl_box" role="tabpanel"><h2>${L(IDS.find((x) => x[0] === V.tool)[1])}</h2>${T[V.tool].html()}</div>`; T[V.tool].after?.();
    }
    update(); clearInterval(fast); fast = V.tool === 'timer' ? setInterval(() => V.view === 'tools' && update(), 100) : 0;
  };
  const open = (id) => { if (!Object.hasOwn(T, id)) return; if (V.tool !== id) testing?.abort(); V.tool = id; onDevice('tool', id); paint(); if (touch() && innerWidth < 720) $('tl_box').scrollIntoView({ block: 'start', behavior: reduced() ? 'auto' : 'smooth' }); };
  const leave = () => { if (sysT) { clearInterval(sysT); sysT = 0; } clearInterval(fast); testing?.abort(); built = ''; MAP.stop(); };
  // once a second from the page clock, on every screen: a running countdown rings wherever the person is
  const until = () => (CD.end > Date.now() ? CD.end : 0);
  const tick = () => { if (V.view !== 'tools' || V.tool !== 'sys') { if (sysT) { clearInterval(sysT); sysT = 0; } } if (CD.end && Date.now() >= CD.end) { CD.end = CD.left = 0; keep('cd', { ...CD }); say(L('timesUp')); note(L('timesUp')); chime(); if (V.view === 'tools' && V.tool === 'timer') update(); } if (V.view === 'tools' && V.tool === 'world' && now().sec % 60 === 0) update(); };
  const key = (e) => { if (V.tool !== 'calc') return false; const k = e.key === '*' ? '×' : e.key === '/' ? '÷' : e.key === '-' ? '−' : e.key; if (/^[\d.,+×÷−%()^]$/.test(k)) type(k); else if (e.key === 'Backspace') DO.key({ dataset: { v: '⌫' } }); else if (e.key === 'Enter' || e.key === '=') { if (e.target.closest('button,a')) return false; equals(); } else return false; return true; };
  if (IDS.some((x) => x[0] === onDevice('tool'))) V.tool = onDevice('tool');
  document.addEventListener('click', (e) => { const b = e.target.closest('[data-tool]'); if (b && !b.disabled && Object.hasOwn(DO, b.dataset.tool)) DO[b.dataset.tool](b); });
  document.addEventListener('input', (e) => { if (e.target.id?.startsWith('tl_') && !['tl_ac', 'tl_cm'].includes(e.target.id)) { if (/^tl_c[ab]$/.test(e.target.id)) $('tl_own').value = ''; update(e); } });
  document.addEventListener('keydown', (e) => { if (e.target.id === 'tl_expr' && (e.key === 'Enter' || e.key === '=')) { e.preventDefault(); equals(); } });
  return { list, forget, coins, draw, open, leave, tick, until, key, calc, convert, show };
})();
