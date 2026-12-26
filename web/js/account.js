/* The account page: what protects the account, when it locks, and what happened to it. */
const ACCOUNT = (() => {
  let A = null, log = [];
  const { busyForm, pwF } = VAULT, box_ = (h) => fSet('acBody', h);
  const load = async () => { if (!STORE.account) { A = null; return paint_(); } try { A = await ACC('about'); STORE.account = A; log = await ACC('events'); await BACKUPS.loadB(); } catch (e) { console.error(e.code || e); } paint_(); drawSide(); };
  const row_ = (t, x, on, b) => `<div class="mrow prot"><span class="stt ${on === true ? 'on' : on === false ? 'no' : ''}" aria-hidden="true">${on === true ? ck : ''}</span><span class="grow"><b>${t}</b>${x ? `<span class="m mut sm">${x}</span>` : ''}</span>${b}</div>`, b_ = (act, l, cls = '') => `<button class="btn s ${cls}" data-act="${act}">${l}</button>`;
  const mins = (n) => (n >= 60 ? N('hour', n / 60) : L('minN', { n }));
  const paint_ = () => {
    if (V.view !== 'account') return; $('acT').textContent = A ? A.name : L('account'); $('acS').textContent = A ? L('accSince', { d: dayMonth(dayAt(A.created)) + ' ' + dayAt(A.created).slice(0, 4) }) : L('guestT');
    if (!A) return box_(STORE.guest ? `<div class="tile pitch"><div><h2>${L('accPitch')}</h2><p>${L('accPitchT')}</p><ul><li>${L('ap1')}</li><li>${L('ap2')}</li><li>${L('ap3')}</li></ul><div class="row wrap"><button class="btn pri big" data-act="gate" data-id="create">${L('makeAcc')}</button><button class="btn big" data-act="lockAll">${L('guestOut')}</button></div></div></div>` : `<p class="emp">${L('loading')}</p>`);
    const o = A.options, m = A.limits, pick = (n, l, vs, f) => `<label class="mrow"><span class="grow">${l}</span><select class="fits" data-aopt="${n}">${opt(vs.map((v) => [v, f(v)]), o[n])}</select></label>`;
    box_(`<div class="mgrid"><div class="side"><div class="tile"><h2>${L('accGuard')}</h2>
${row_(L('accPass'), '', true, b_('aPass', L('change')))}
${row_(L('aCodes'), A.codes ? L('aCodesOn', { n: A.spare }) : L('aCodesT'), A.codes, A.codes ? b_('aSpare', L('newSpare')) + b_('aCodesOff', L('turnOff')) : b_('aCodesOn', L('turnOn'), 'pri'))}
${row_(L('aFile'), L('aFileT'), A.keyFile, A.keyFile ? b_('aFileOff', L('turnOff')) : b_('aFileOn', L('turnOn')))}
${row_(L('aDevice'), L(A.canDevice || A.device ? 'aDeviceT' : 'aDeviceNo'), A.device, A.device ? b_('aDevOff', L('turnOff')) : A.canDevice ? b_('aDevOn', L('turnOn')) : '')}
${row_(L('aRecovery'), '', true, b_('aRec', L('newOne')))}</div>
<div class="tile"><h2>${L('accLock')}</h2>${pick('lock', L('lockAfter'), m.lock, (v) => (v ? mins(v) : L('never')))}${pick('vault', L('vaultAfter'), m.vault, mins)}${pick('clip', L('clipAfter'), m.clip, (v) => L('secN', { n: v }))}<label class="mrow"><span class="grow">${L('lockSleep')}</span><input type="checkbox" data-aopt="sleep" ${o.sleep ? 'checked' : ''}></label></div></div>
<div class="side"><div class="tile"><div class="sh"><h2 class="grow">${L('accLog')}</h2></div>${log.slice(0, 14).map(([t, w]) => `<div class="mrow ${/^missed|recovered|damaged/.test(w) ? 'warnr' : ''}"><span class="grow">${COLS['ev_' + w] ? L('ev_' + w) : esc(w)}</span><span class="mut sm num">${nice(dayAt(t))} ${hm(minAt(t))}</span></div>`).join('')}</div>
${BACKUPS.tile()}${A.old ? `<div class="tile"><h2>${L('oldT')}</h2><p class="mut gap0">${L('oldX')}</p><div class="row wrap gap">${b_('aOldIn', L('oldIn'), 'pri')}${b_('aOldOut', L('oldOut'), 'bad')}</div></div>` : ''}<div class="tile"><h2>${L('accMore')}</h2><div class="row wrap gap">${b_('aName', L('rename'))}${b_('lockAll', L('signOut'))}${b_('aDelete', L('delAcc'), 'bad')}</div></div></div></div>`);
  };
  const draw = () => { paint_(); load(); };
  const again = (f) => busyForm(async () => { await f($('sheet').elements); await load(); });

  /* ---------- forms ---------- */
  // a form that only asks for the password again before it does one thing
  const ask1 = (kind, title, text, ok, run, cls = 'pri') => { S[kind] = () => show(kind, '', head(L(title), L(text)) + `<div class="g">${pwF('pw', L('accPass'))}</div><div class="ft"><span class="grow"></span>${btn('cancel', L('cancel'))}<button class="btn ${cls}" type="submit">${L(ok)}</button></div>`); SAVE[kind] = () => again((el) => run(el.pw.value)); };
  const held = (title, text, body) => { show('aHeld', '', head(L(title), L(text)) + `<div class="held num">${body}</div><div class="row wrap gap">${btn('aKeep', L('saveFile'), 'pri')}</div><div class="ft"><span class="grow"></span>${btn('aHeldOk', L('iKeptIt'))}</div>`); };
  const spareHtml = (l) => l.map((x) => `<span>${esc(x)}</span>`).join('');
  ask1('aCodesOff', 'aCodesOffT', 'aCodesOffX', 'turnOff', async (pw) => { await ACC('codesOff', pw); shut(); say(L('doneOk')); }, 'bad');
  ask1('aSpare', 'newSpare', 'newSpareT', 'newSpare', async (pw) => { const l = await ACC('spare', pw); shut(); held('spareT', 'spareX', spareHtml(l)); });
  ask1('aFileOn', 'aFile', 'aFileX', 'turnOn', async (pw) => { const ok = await ACC('keyFileOn', pw); shut(); if (ok) say(L('aFileOk')); });
  ask1('aFileOff', 'aFile', 'aFileOffX', 'turnOff', async (pw) => { await ACC('keyFileOff', pw); shut(); say(L('doneOk')); }, 'bad');
  ask1('aDevOn', 'aDevice', 'aDeviceX', 'turnOn', async (pw) => { await ACC('device', pw, true); shut(); say(L('doneOk')); });
  ask1('aDevOff', 'aDevice', 'aDeviceOffX', 'turnOff', async (pw) => { await ACC('device', pw, false); shut(); say(L('doneOk')); }, 'bad');
  ask1('aRec', 'aRecovery', 'aRecX', 'newOne', async (pw) => { const r = await ACC('recovery', pw); shut(); held('aRecovery', 'recKeep', esc(r)); });
  ask1('aDelete', 'delAcc', 'delAccX', 'delForever', (pw) => ACC('remove', pw), 'bad');
  S.aPass = () => show('aPass', '', head(L('changePass'), L('passRule')) + `<div class="g">${pwF('pw', L('oldPass'))}${pwF('np', L('newPass'))}<div class="w meter" id="aMeter" hidden><i></i><span class="sm"></span></div>${pwF('np2', L('again_'))}</div>` + foot(0, L('change')));
  SAVE.aPass = () => again(async (el) => { if (el.np.value !== el.np2.value) throw { code: 'differ' }; await ACC('password', el.pw.value, el.np.value); shut(); say(L('passOk')); });
  S.aCodesOn = async () => {
    let r; try { r = await ACC('codesStart'); } catch (e) { return say(failText(e)); }
    const q = qrcode(0, 'M'); q.addData(r.uri); q.make(); const n = q.getModuleCount(); let d = ''; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x} ${y}h1v1h-1z`;
    show('aCodesOn', '', head(L('aCodes'), L('aCodesX')) + `<div class="qrow"><svg viewBox="-3 -3 ${n + 6} ${n + 6}" role="img" aria-label="${L('tQr')}"><rect x="-3" y="-3" width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000" shape-rendering="crispEdges"/></svg><div><p class="mut sm">${L('orType')}</p><p class="held num one">${r.secret.replace(/(.{4})/g, '$1 ').trim()}</p></div></div><div class="g">${fld(L('codeFromApp'), inp('code', '', 'inputmode="numeric" maxlength="7" autocomplete="off" placeholder="123456"'))}${pwF('pw', L('accPass')).replace('class="w"', '')}</div>` + foot(0, L('turnOn')));
  };
  SAVE.aCodesOn = () => again(async (el) => { const l = await ACC('codesOn', el.pw.value, el.code.value); shut(); held('spareT', 'spareX', spareHtml(l)); });
  S.aName = () => show('aName', '', head(L('rename')) + `<div class="g">${fld(L('name'), inp('name', A.name, 'required maxlength="40"'), 1)}</div>` + foot());
  SAVE.aName = (v) => again(async () => { await ACC('rename', v.name, A.colour); shut(); });
  let mt = 0; document.addEventListener('input', (e) => { if (e.target.name !== 'np' || !$('aMeter')) return; clearTimeout(mt); mt = setTimeout(async () => { const m = $('aMeter'), x = $('sheet').elements.np?.value; if (!m) return; m.hidden = !x; const r = x && (await PW('score', x, [A.name]).catch(() => null)); if (r && $('aMeter')) { m.dataset.s = r.score; m.querySelector('span').textContent = [...x].length < 12 ? L('x_short') : L('s' + r.score); } }, 200); });
  document.addEventListener('change', async (e) => { const k = e.target.dataset.aopt; if (!k) return; try { A.options = await ACC('options', { [k]: k === 'sleep' ? e.target.checked : +e.target.value }); await load(); } catch (x) { say(failText(x)); } });
  const act = Object.fromEntries(['aPass', 'aCodesOn', 'aCodesOff', 'aSpare', 'aFileOn', 'aFileOff', 'aDevOn', 'aDevOff', 'aRec', 'aName', 'aDelete'].map((k) => [k, () => S[k]()]));
  // files an older version left without encryption
  act.aOldIn = async () => { try { const ok = await ACC('takeOld'); if (ok) return location.reload(); say(L('oldBad')); } catch (e) { say(failText(e)); } };
  S.aOldDrop = () => show('aOldDrop', '', head(L('oldOut'), L('oldSure')) + `<div class="ft"><span class="grow"></span>${btn('cancel', L('cancel'))}<button class="btn bad" type="submit">${L('oldOut')}</button></div>`);
  SAVE.aOldDrop = () => again(async () => { await ACC('dropOld'); shut(); say(L('doneOk')); }); act.aOldOut = () => S.aOldDrop();
  act.aKeep = async () => { try { if (await ACC('saveHeld')) say(L('fileSaved')); } catch (e) { say(failText(e)); } }; act.aHeldOk = () => { ACC('forgetHeld').catch(console.error); shut(); };
  return { draw, act };
})();
