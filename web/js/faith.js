/* The Prayer section beside the timetable: what is said in prayer, the Quran, duas, posts, qibla and dates. */
const FAITH = (() => {
  const plain = (s) => new DOMParser().parseFromString(String(s ?? ''), 'text/html').body.textContent || '';
  const txt = (s) => { const p = s.split(' | '); return esc(p[LI] || p[0]); }, box = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
  const TABS = [['times', 'yTimesT'], ['pray', 'yPray'], ['quran', 'yQuran'], ['hifz', 'yHifz'], ['dua', 'yDua'], ['posts', 'yPosts']];
  const arab = (a, cls = '') => `<p class="ar ${cls}" lang="ar" dir="rtl">${a}</p>`, link = (href, l, cls = 'btn s') => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${l}</a>`;
  const AN = (n) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[d]), name = (s) => { const p = (DEEN.names[s - 1] || '').split(' | '); return p[LI] || p[0]; };
  const block = (o) => arab(o.a) + `<p class="tr">${esc(o.t)}</p><p>${txt(o.m)}</p>`;
  const ayat = (k, num) => (DEEN.ar[k] || []).map((v, i) => esc(v) + (num ? ' <span class="an">﴿' + AN(i + 1) + '﴾</span>' : '')).join(' '), latin = (k) => (DEEN.ar[k] || []).map((v) => TRANSLIT.verse(v)).join(' ');
  const verse = (d = now().iso) => { const ks = Object.keys(DEEN.verses), k = ks[((dn(d) - dn('2026-12-24')) % ks.length + ks.length) % ks.length], [s, a] = k.split(':'); return { k, s: +s, a: +a, m: DEEN.verses[k] }; };
  const verseHtml = () => { const v = verse(); return `<h2>${L('verseDay')}</h2>${arab(ayat(v.k), 'big')}<p class="vm">${txt(v.m)}</p><p class="mut sm vsrc"><span>${esc(name(v.s))} ${v.k}. ${L('meaningNote')}</span><button class="btn s" data-act="sura" data-id="${v.s}" data-d="${v.a}">${L('readHere')}</button></p>`; };

  /* ---------- qibla and dates ---------- */
  const qibla = () => { const r = Math.PI / 180, k = city(), a = k.lat * r, b = 21.422487 * r, dl = (39.826206 - k.lon) * r, deg = (Math.atan2(Math.sin(dl), Math.cos(a) * Math.tan(b) - Math.sin(a) * Math.cos(dl)) / r + 360) % 360, km = 6371 * Math.acos(Math.min(1, Math.sin(a) * Math.sin(b) + Math.cos(a) * Math.cos(b) * Math.cos(dl))); return { deg: Math.round(deg), km: Math.round(km) }; };
  const HOLY = [[1, 1, 'hNew'], [1, 10, 'hAsh'], [3, 12, 'hMaw'], [9, 1, 'hRam'], [9, 26, 'hQadr'], [10, 1, 'hFitr'], [12, 9, 'hAraf'], [12, 10, 'hAdha']];
  let dc = { d: '', l: [] };
  const coming = () => { const d = now().iso; if (dc.d !== d) { dc = { d, l: [] }; for (let i = 0; i < 356; i++) { const x = add(d, i), h = PRAYER.hijri(x), f = HOLY.find((q) => q[0] === h.m && q[1] === h.d); if (f) dc.l.push([x, f[2], i]); } } return dc.l; };

  /* ---------- the counter ---------- */
  const T = () => { let x = {}; try { x = JSON.parse(onDevice('tasbih') || '{}') || {}; } catch { x = {}; } const d = now().iso, i = Number.isInteger(x.i) && x.i >= 0 && x.i < DEEN.tasbih.length ? x.i : 0, n = Number.isInteger(x.n) && x.n >= 0 ? x.n : 0; return { i, n, d, day: x.d === d && Number.isInteger(x.day) ? x.day : 0 }; };
  const keepT = (x) => { onDevice('tasbih', JSON.stringify(x)); drawT(); };
  const drawT = () => { if (!$('tbN')) return; const x = T(), w = DEEN.tasbih[x.i]; $('tbN').textContent = x.n; $('tbOf').textContent = '/ ' + w[2]; $('tbA').textContent = w[0]; $('tbT').textContent = w[1]; $('tbDay').textContent = L('tasbihToday', { n: x.day }); $('tbBar').style.width = Math.min(100, (x.n / w[2]) * 100) + '%'; $('tbS').value = x.i; };

  /* ---------- the Quran text, loaded when first opened ---------- */
  let Q = null, TR = null, loading = false;
  const load = async () => { if (Q || loading) return; loading = true; try { const [q, tr] = await Promise.all([fetch('data/quran.json').then((x) => x.json()), fetch('data/quran-tr.json').then((x) => x.json()).catch(() => null)]); if (!Array.isArray(q) || q.length !== 114) throw 0; Q = q; TR = tr && Array.isArray(tr.en) ? tr : null; } catch (e) { console.error(e); Q = null; say(L('eQuran')); } loading = false; if (V.view === 'prayer') paint(); };
  const mark = () => { const m = /^(\d{1,3}):(\d{1,3})$/.exec(cfg().quran || ''); return m && +m[1] >= 1 && +m[1] <= 114 ? [+m[1], +m[2]] : null; };
  // which translation to show below the Arabic: en, ru, or none; a Tajik reader is offered Russian
  const trPick = () => { const p = V.tr || cfg().tr, has = (k) => ['en', 'ru', 'tg'].includes(k) && Array.isArray(TR?.[k]); return p === 'off' || has(p) ? p : has(LANGS[LI][0]) ? LANGS[LI][0] : 'en'; };
  const trOf = (s, i) => { const t = trPick(); return TR && t !== 'off' && TR[t]?.[s - 1]?.[i] ? TR[t][s - 1][i] : ''; };
  const noteOf = (s, i) => TR?.notes?.[trPick()]?.[`${s}:${i + 1}`] || '';
  const reader = () => {
    const s = V.sura, m = mark(); if (!s) return '';
    const bar = `<div class="sh"><h2 class="grow">${s}. ${esc(name(s))}</h2><button class="btn s" data-act="sura" data-id="${s - 1}" ${s < 2 ? 'disabled' : ''} aria-label="${s > 1 ? esc(name(s - 1)) : ''}">${icon('left')}</button><button class="btn s" data-act="sura" data-id="${s + 1}" ${s > 113 ? 'disabled' : ''} aria-label="${s < 114 ? esc(name(s + 1)) : ''}">${icon('right')}</button>${link('https://quran.com/' + s, L('readFull'))}<button class="btn s" data-act="sura" data-id="0">${L('close')}</button></div>`;
    if (!Q) return bar + `<p class="emp">${L('loading')}</p>`;
    const pick = trPick(), tabs = TR ? `<div class="row wrap gap0"><div class="seg">${[['tg', 'Тоҷикӣ'], ['ru', 'Русский'], ['en', 'English']].filter(([k]) => Array.isArray(TR[k])).concat([['off', L('arOnly')]]).map(([k, l]) => `<button data-act="trPick" data-id="${k}" aria-pressed="${k === pick}">${l}</button>`).join('')}</div><span class="grow"></span><button class="btn s" data-act="arabS" data-id="-1" aria-label="${L('smaller')}">A−</button><button class="btn s" data-act="arabS" data-id="1" aria-label="${L('larger')}">A+</button></div>` : '';
    const rows = Q[s - 1].map((v, i) => { const tr = trOf(s, i); return `<div class="aya${m && m[0] === s && m[1] === i + 1 ? ' here' : ''}" id="ay${i + 1}"><button class="an" data-act="ayah" data-id="${i + 1}" title="${L('keepPlace')}" aria-label="${esc(name(s))} ${i + 1}">${AN(i + 1)}</button><div class="agrow"><p class="ar" lang="ar" dir="rtl">${esc(v)}</p>${tr ? `<p class="trv">${esc(tr)}</p>${noteOf(s, i) ? `<p class="mut sm pre">${esc(noteOf(s, i))}</p>` : ''}` : ''}</div><button class="btn s ico quiet${(cfg().marks || []).includes(s + ':' + (i + 1)) ? ' starred' : ''}" data-act="ayStar" data-id="${i + 1}" aria-pressed="${(cfg().marks || []).includes(s + ':' + (i + 1))}" aria-label="${L('bookmark')} ${i + 1}">${icon('star')}</button></div>`; }).join('');
    return bar + tabs + (s !== 1 && s !== 9 ? arab(esc(Q[0][0]), 'bs') : '') + `<div class="reader a${cfg().arab}">${rows}</div><p class="mut sm gap">${L('markHint')}${TR && pick !== 'off' ? ` ${L('trFrom')}: <a class="lnk" href="https://quranenc.com" target="_blank" rel="noopener noreferrer">QuranEnc.com</a>${TR.about?.[pick] ? ', ' + esc(TR.about[pick].title + ', ' + TR.about[pick].version) : ''}.` : ''}</p>`;
  };

  /* ---------- own audio files, played in the page ---------- */
  let files = [], fi = 0, url = '';
  const playFile = (i) => { if (!files[i]) return; fi = i; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(files[i]); $('audio').src = url; $('audio').play().catch(() => {}); $('aName').textContent = files[i].name; $('aOf').textContent = L('nowPlays', { a: i + 1, b: files.length }); $('player').hidden = false; };

  /* ---------- recitation inside the desktop program ---------- */
  // V.rs: the surah to listen to, 0 for the radio, which goes on with another surah each time
  let R = null, miss = 0;
  const recite = async (surah, radio) => {
    const me = R = { surah, radio, rec: V.rec }, who = (DEEN.reciters.find((r) => r[0] === V.rec) || ['', ''])[1]; files = []; $('aName').textContent = L('rPlaying', { r: who, s: name(surah) }); $('aOf').textContent = L('loading'); $('player').hidden = false; $('audio').pause();
    let a = ''; try { const r = await DESK.get('recitation', { reciter: V.rec, surah }), j = r.ok ? JSON.parse(r.text) : null; a = String((j?.audio_files?.[0] || j?.audio_file || j)?.audio_url || ''); } catch (e) { console.error(e); }
    if (R !== me) return; if (!/^https:\/\/download\.quranicaudio\.com\/[\w./%-]+\.mp3$/.test(a)) return lost(); $('aOf').textContent = L(radio ? 'radio' : 'surah') + ' ' + surah; $('audio').src = a; $('audio').play().catch(() => {});
  };
  const other = () => { const x = new Uint32Array(1); crypto.getRandomValues(x); return 1 + (x[0] % 114); }, onward = () => (R.radio ? recite(other(), true) : R.surah < 114 ? recite(R.surah + 1, false) : act.aStop());
  // a cut connection: try again after a pause, a little longer each time, and say so once
  const lost = () => { const me = R; if (!me) return; if (++miss === 1) say(L('eRadio')); $('aOf').textContent = L('eRadio'); if (miss < 20) setTimeout(() => { if (R === me) recite(me.surah, me.radio); }, Math.min(60000, 4000 * miss)); };
  const listenHtml = () => `<div class="g1"><label><span class="mut sm">${L('reciter')}</span><select id="qRec">${opt(DEEN.reciters, V.rec)}</select></label><button class="btn pri" data-act="radio">${play} ${L('radio')}</button><label><span class="mut sm">${L('surah')}</span><select id="qPlay">${opt([['0', '—'], ...DEEN.names.map((_, i) => [i + 1, i + 1 + '. ' + name(i + 1)])], 0)}</select></label></div>`;

  const VIEWS = {
    hifz: () => HIFZ.view(),
    pray: () => `<div class="tile w5"><h2>${L('rakats')}</h2><table class="ptab rk num"><thead><tr><th></th><th>${L('sunBefore')}</th><th>${L('fard')}</th><th>${L('sunAfter')}</th></tr></thead><tbody>${DEEN.rakats.map((r, i) => `<tr><td>${C('pr')[i]}</td>${r.map((x, j) => `<td>${j === 1 ? '<b>' + x + '</b>' : x || '–'}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="mut sm gap">${L('hanafi')}. ${L('witrNote')}</p></div>
<div class="tile w7"><h2>${L('order')}</h2>${DEEN.steps.map((s, i) => `<details class="stepd"><summary><span class="num mut">${i + 1}</span> <span class="grow">${txt(s.k)}</span></summary>${s.s ? arab(ayat(s.s, true)) + `<p class="tr">${esc(latin(s.s))}</p><p>${txt(DEEN.surahs[s.s])}</p>` : block(s)}${s.h ? `<p class="mut sm">${L('hanafi')}</p>` : ''}</details>`).join('')}</div>
<div class="tile w12"><h2>${L('surahsP')}</h2>${[...Object.keys(DEEN.surahs).filter((s) => s !== '1').reverse().map((s) => [s, `${s}. ${esc(name(s))}`, DEEN.surahs[s], 'https://quran.com/' + s]), ['2:255', L('kursi') + ', ' + L('kursiWhen'), DEEN.kursi, 'https://quran.com/2/255']].map(([k, t, m, u]) => `<details class="stepd"><summary><span class="grow">${t}</span></summary>${arab(ayat(k, k !== '2:255'))}<p class="tr">${esc(latin(k))}</p><p>${txt(m)}</p>${link(u, L('listenS'))}</details>`).join('')}</div>`,
    quran: () => {
      const m = mark(), ms = cfg().marks || []; if (V.sura) return `<div class="tile w12" id="reader">${reader()}</div>`;
      return `<div class="w7 side"><div class="tile"><div class="sh"><h2 class="grow">${L('readQ')}</h2>${m ? `<button class="btn s pri" data-act="sura" data-id="${m[0]}" data-d="${m[1]}">${L('contRead', { x: esc(name(m[0])) + ' ' + m[0] + ':' + m[1] })}</button>` : ''}</div><input id="qFind" type="search" autocomplete="off" maxlength="80" aria-label="${L('findQ')}" placeholder="${L('findQ')}" value="${esc(find_)}">${found() || `<div class="surahs">${DEEN.names.map((_, i) => `<button data-act="sura" data-id="${i + 1}"><span class="num mut">${i + 1}</span><span>${esc(name(i + 1))}</span></button>`).join('')}</div>`}</div></div>
<div class="w5 side">${khatm()}<div class="tile"><h2>${L('listen')}</h2>${listenHtml()}<label class="btn gap">${L('ownAudio')}<input type="file" id="aFiles" accept="audio/*" multiple hidden></label></div>${ms.length ? `<div class="tile"><h2>${L('bookmarks')}</h2>${ms.map((x) => x.split(':').map(Number)).map(([x, y]) => `<button class="fnd" data-act="sura" data-id="${x}" data-d="${y}"><b class="num">${esc(spot([x, y]))}</b><span>${esc(trOf(x, y - 1).slice(0, 140))}</span></button>`).join('')}</div>` : ''}</div>`;
    },
    dua: () => `<div class="tile w5 tb0"><h2>${L('tasbih')}</h2><p class="ar" id="tbA" lang="ar" dir="rtl"></p><p class="tr" id="tbT"></p><button class="tbig" data-act="tbCount" aria-label="${L('tapCount')}"><b class="num" id="tbN"></b><span class="num" id="tbOf"></span></button><div class="bg"><i id="tbBar"></i></div><div class="row wrap gap"><select id="tbS" aria-label="${L('tasbih')}">${opt(DEEN.tasbih.map((w, i) => [i, w[1] + ', ' + w[2]]), 0)}</select><button class="btn" data-act="tbReset">${L('reset')}</button></div><p class="mut sm gap0" id="tbDay"></p></div><div class="tile w7"><h2>${L('yDua')}</h2>${DEEN.duas.map((s) => `<details class="stepd"><summary><span class="grow">${txt(s.k)}</span></summary>${block(s)}</details>`).join('')}</div>`,
    posts: () => `<div class="tile w12"><div class="sh"><div class="grow"><h2>${L('postsFrom')}</h2><p class="mut sm">${NEWS.when('posts')}</p></div>${link('https://quranreflect.com/', L('newestP'))}<button class="btn s" data-act="postLoad">${L('loadPosts')}</button></div><div class="posts">${NEWS.items('posts').map((p) => `<article><b>${esc(p.by)}</b> <span class="mut sm">${nice(p.d)}</span><p class="pbody">${esc(p.x)}</p><div class="row wrap">${p.v ? link('https://quran.com/' + p.v[0] + (p.v[1] ? '/' + p.v[1] + (p.v[2] > p.v[1] ? '-' + p.v[2] : '') : ''), esc(name(p.v[0])) + (p.v[1] ? ' ' + p.v[0] + ':' + p.v[1] + (p.v[2] > p.v[1] ? '-' + p.v[2] : '') : '')) : ''}${link(p.u, L('readPost'))}</div></article>`).join('') || `<p class="emp">${L('noneHere')}</p>`}</div></div>`,
  };
  const more = () => {
    const q = qibla(), l = coming(), z = cfg().qaza || [0, 0, 0, 0, 0], sum = z.reduce((x, y) => x + y, 0);
    return `<div class="tile"><div class="sh"><h2 class="grow">${L('qaza')}</h2><b class="num">${sum || ''}</b></div><p class="mut sm gap0">${L('qazaT')}</p>${C('pr').map((n, i) => `<div class="mrow"><span class="grow">${n}</span><button class="btn s ico" data-act="qaza" data-id="${i}" data-d="-1" aria-label="${L('madeUp')}: ${n}" ${z[i] ? '' : 'disabled'}>${icon('minus')}</button><b class="num qn">${z[i]}</b><button class="btn s ico" data-act="qaza" data-id="${i}" data-d="1" aria-label="${L('add')}: ${n}">${icon('plus')}</button></div>`).join('')}</div>
<div class="tile"><h2>${L('dates')}</h2>${l.slice(0, 5).map(([d, k, n]) => `<div class="mrow"><span class="grow">${L(k)}<span class="m mut sm">${n ? L('inDays', { t: N('day', n) }) : nice(d)}</span></span><b class="num">${dayMonth(d)}</b></div>`).join('')}<p class="mut sm gap">${L('dateNote')}</p></div>
<div class="tile"><h2>${L('qibla')}</h2><div class="qib"><svg viewBox="-50 -50 100 100" role="img" aria-label="${esc(L('qiblaD', { n: q.deg }))}"><circle r="46"/><path class="tk" d="M0-46V-38M46 0H38M0 46V38M-46 0H-38"/><g transform="rotate(${q.deg})"><path class="nd" d="M0-36 9 14 0 8-9 14z"/></g></svg><div><b class="big num">${q.deg}°</b><p>${L('qiblaD', { n: q.deg })}</p><p class="mut">${L('qiblaKm', { n: TOOLS.show(q.km) })}</p></div></div></div>`;
  };
  const week7 = () => `<div class="tile"><h2>${L('last7')}</h2>${pray7()}</div>${inTime()}`;

  /* ---------- reading the whole Quran in a chosen number of days ---------- */
  // a place in the Quran as one number, 0 to 6235, and back
  const nth = (su, ay) => Q.slice(0, su - 1).reduce((x, y) => x + y.length, 0) + ay - 1, place = (n) => { let i = 0; n = Math.max(0, Math.min(6235, n)); while (n >= Q[i].length) n -= Q[i++].length; return [i + 1, n + 1]; }, spot = ([x, y]) => name(x) + ' ' + x + ':' + y;
  const khatm = () => {
    const k = cfg().khatm; if (!Q) return `<div class="tile"><h2>${L('khatm')}</h2><p class="emp">${L('loading')}</p></div>`;
    if (!k) return `<div class="tile"><h2>${L('khatm')}</h2><p class="mut gap0">${L('khatmT')}</p><div class="row wrap gap">${[30, 60, 120, 365].map((n) => `<button class="btn s" data-act="khatm" data-id="${n}">${N('day', n)}</button>`).join('')}</div></div>`;
    const day_ = dn(now().iso) - dn(k.from) + 1, end = Math.min(6236, Math.ceil((6236 * day_) / k.days)), left = Math.max(0, end - k.page), done = k.page >= 6236;
    return `<div class="tile"><div class="sh"><h2 class="grow">${L('khatm')}</h2><button class="btn s" data-act="khatm" data-id="0">${L('endPlan')}</button></div><p><b class="num">${Math.round((k.page / 6236) * 100)}%</b> <span class="mut">${L('khatmDay', { a: Math.min(day_, k.days), b: k.days })}</span></p><div class="bg"><i style="width:${(k.page / 6236) * 100}%"></i></div>${done ? `<p class="gap">${L('khatmDone')}</p>` : left ? `<p class="gap">${esc(L('khatmToday', { a: spot(place(k.page)), b: spot(place(end - 1)) }))}</p><div class="row wrap gap"><button class="btn pri" data-act="sura" data-id="${place(k.page)[0]}" data-d="${place(k.page)[1]}">${L('readNow')}</button><button class="btn" data-act="khatmTo" data-id="${end}">${L('readAll')}</button></div>` : `<p class="gap">${L('khatmOk')}</p>`}</div>`;
  };
  // looks through the translation on screen, or the Arabic without vowel marks
  let find_ = '';
  const bareAr = (x) => x.normalize('NFD').replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff\u0640]/g, '').replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627');
  const found = () => { const q = find_.trim().toLowerCase(); if (!Q || q.length < 3) return ''; const ar = /[\u0600-\u06ff]/.test(q), t = trPick() === 'off' ? 'en' : trPick(), w = ar ? bareAr(q) : q, out = []; let n = 0; for (let i = 0; i < 114; i++) for (let j = 0; j < Q[i].length; j++) { const x = ar ? bareAr(Q[i][j]) : TR?.[t]?.[i]?.[j]?.toLowerCase() || ''; if (x.includes(w) && ++n <= 40) out.push([i + 1, j + 1]); } return `<p class="mut sm gap">${L('foundN', { n })}</p>` + out.map(([x, y]) => `<button class="fnd" data-act="sura" data-id="${x}" data-d="${y}"><b class="num">${esc(spot([x, y]))}</b><span>${esc((ar ? Q[x - 1][y - 1] : TR?.[t]?.[x - 1]?.[y - 1] || '').slice(0, 220))}</span></button>`).join(''); };

  // returns true when the timetable itself is on
  const draw = () => {
    const t = V.pt, times = t === 'times'; box('yTabs', TABS.map(([k, l]) => `<button data-act="yTab" data-id="${k}" aria-pressed="${k === t}">${L(l)}</button>`).join(''));
    $('yTimes').hidden = !times; $('faith').hidden = times; if (times) { box('yVerse', verseHtml()); return true; }
    $('yTitle').textContent = L(TABS.find((x) => x[0] === t)[1]); $('ySub').textContent = PRAYER.hijri(now().iso).text; if (t === 'quran' || t === 'hifz') load();
    const a = document.activeElement, f = a?.id === 'qFind' && a.selectionStart; box('faith', VIEWS[t]()); if (typeof f === 'number' && $('qFind')) { $('qFind').focus(); $('qFind').setSelectionRange(f, f); } if (t === 'dua') drawT(); return false;
  };
  const readToday = () => { if (!dayOf(now().iso).read) setDay(now().iso, { read: true }); };
  const act = {
    yTab: (e) => { V.pt = e.dataset.id; paint(); $('yTabs').querySelector('[aria-pressed=true]')?.scrollIntoView({ inline: 'center', block: 'nearest' }); }, sura: (e) => { const s = +e.dataset.id, a = +e.dataset.d; if (!(s >= 0 && s <= 114)) return; V.sura = s; if (V.view !== 'prayer' || V.pt !== 'quran') { V.pt = 'quran'; go('prayer'); } else paint(); if (!s) return; const at = (n = 0) => { const el = a && $('ay' + a); if (a && !el && n < 40) return setTimeout(() => at(n + 1), 150); (el || $('reader'))?.scrollIntoView({ block: el ? 'center' : 'start' }); }; at(); },
    qaza: (e) => { const z = [...(cfg().qaza || [0, 0, 0, 0, 0])], i = +e.dataset.id; z[i] = Math.max(0, z[i] + +e.dataset.d); if (+e.dataset.d < 0) setDay(now().iso, { made: (dayOf(now().iso).made || 0) + 1 }); setCfg({ qaza: z }); },
    khatm: (e) => { const n = +e.dataset.id, old = cfg().khatm; setCfg({ khatm: n ? { from: now().iso, days: n, page: 0 } : null }); if (!n) say(L('planEnded'), L('undo'), () => setCfg({ khatm: old })); }, khatmTo: (e) => { const k = cfg().khatm; setCfg({ khatm: { ...k, page: +e.dataset.id } }); readToday(); say(L('khatmOk'), L('undo'), () => setCfg({ khatm: k })); },
    ayStar: (e) => { const x = V.sura + ':' + e.dataset.id, m = cfg().marks || []; setCfg({ marks: m.includes(x) ? m.filter((y) => y !== x) : [x, ...m].slice(0, 50) }); }, arabS: (e) => setCfg({ arab: Math.max(0, Math.min(4, cfg().arab + +e.dataset.id)) }),
    ayah: (e) => { readToday(); const x = V.sura + ':' + e.dataset.id, k = cfg().khatm; setCfg({ quran: x, ...(k && Q ? { khatm: { ...k, page: Math.max(k.page, nth(V.sura, +e.dataset.id) + 1) } } : {}) }); say(L('placeKept', { x: name(V.sura) + ' ' + x })); },
    tbCount: () => { const x = T(), w = DEEN.tasbih[x.i]; x.n++; x.day++; if (x.n >= w[2]) { try { navigator.vibrate?.(200); } catch { /* no vibration here */ } if (cfg().sound) chime(); x.i = x.i < 2 ? x.i + 1 : x.i === 2 ? 0 : x.i; x.n = 0; } keepT(x); }, tbReset: () => keepT({ ...T(), n: 0 }),
    postLoad: () => S.postLoad(), trPick: (e) => { V.tr = e.dataset.id; setCfg({ tr: e.dataset.id }); paint(); },
  };
  // a page of quranreflect.com saved as HTML or HAR: the posts are in the data the page carries
  const readPosts = (raw) => {
    let h = raw; try { const j = JSON.parse(raw), e = j.log.entries.find((x) => /^https:\/\/quranreflect\.com\/(\?|$)/.test(x.request.url) && /initialFeedData/.test(x.response.content.text || '')); h = e.response.content.text; } catch { /* not a HAR: read it as a page */ }
    let s = ''; for (const m of h.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) try { s += JSON.parse(m[1]); } catch { /* a broken piece is skipped */ }
    const i = s.indexOf('"initialFeedData":'); if (i < 0) return []; let k = s.indexOf('{', i), d = 0, q = false; const a = k; for (; k < s.length; k++) { const c = s[k]; if (q) { if (c === '\\') k++; else if (c === '"') q = false; } else if (c === '"') q = true; else if (c === '{') d++; else if (c === '}' && !--d) break; }
    let f; try { f = JSON.parse(s.slice(a, k + 1)); } catch { return []; }
    const b = new TextEncoder().encode(s), dec = new TextDecoder(), ref = (r) => { const id = r.slice(1).replace(/[^0-9a-f]/gi, '') + ':T([0-9a-f]{1,6}),', m = new RegExp('(?:^|[^0-9a-f])' + id).exec(s) || new RegExp(id).exec(s); if (!m) return ''; const o = new TextEncoder().encode(s.slice(0, m.index + m[0].length)).length; return dec.decode(b.slice(o, o + parseInt(m[1], 16))); };
    return (Array.isArray(f.data) ? f.data : []).slice(0, 50).map((p) => { const raw = typeof p.body === 'string' ? (/^\$[0-9a-f]+$/.test(p.body) ? ref(p.body) : p.body) : '', t = plain(raw).replace(/\s+/g, ' ').trim(), cut = t.length > 700 ? (t.slice(0, 700).replace(/\s\S*$/, '') + ' …') : t, r = p.references?.[0]; return { x: cut, by: String(p.author?.fullName || ''), v: r ? [r.chapterId, r.from, r.to] : null, d: String(p.createdAt || '').slice(0, 10), u: 'https://quranreflect.com/posts/' + p.id }; });
  };
  S.postLoad = () => show('postLoad', '', head(L('loadPosts'), L('loadPostsH')) + `<div class="g">${fld(L('orFile'), '<input type="file" id="pf" accept=".har,.html,.htm,.txt,.json">', 1)}</div>` + foot(0, L('add')));
  SAVE.postLoad = async () => { const f = $('pf').files[0]; if (!f || f.size > 6e7) return say(L('noPostsIn')); const l = NEWS.check('posts', readPosts(await f.text())); if (!l.length) return say(L('noPostsIn')); if (sheet?.kind === 'postLoad') shut(); NEWS.put('posts', l); say(L('postsN', { n: l.length })); };
  document.addEventListener('change', (e) => { const i = e.target.id; if (i === 'qRec') { V.rec = +e.target.value; if (R) recite(R.surah, R.radio); paint(); } else if (i === 'qPlay') { const s = +e.target.value; if (s >= 1 && s <= 114) { miss = 0; recite(s, false); } } else if (i === 'qSur') { act.sura({ dataset: { id: e.target.value } }); } else if (i === 'tbS') keepT({ ...T(), i: +e.target.value, n: 0 }); else if (i === 'aFiles' && e.target.files.length) { R = null; files = [...e.target.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })); playFile(0); } });
  $('audio').addEventListener('ended', () => { miss = 0; R ? onward() : playFile(fi + 1); }); $('audio').addEventListener('playing', () => { miss = 0; }); $('audio').addEventListener('error', () => { if (R && $('audio').getAttribute('src')) lost(); });
  act.aNext = () => (R ? onward() : playFile((fi + 1) % (files.length || 1))); act.aStop = () => { R = null; $('audio').pause(); $('audio').removeAttribute('src'); $('player').hidden = true; }; act.radio = () => { miss = 0; recite(other(), true); };
  document.addEventListener('input', (e) => { if (e.target.id === 'qFind') { find_ = e.target.value; paint(); } });
  return { get Q() { return Q; }, trOf, name, draw, act, more, week7, bareAr, verse, verseHtml, qibla, coming, readPosts, box };
})();
