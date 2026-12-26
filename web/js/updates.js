/* A new version: a button at the bottom of the menu when it is ready, and a part of the settings. */
const UPDATES = (() => {
  const ask = asker(DESK.update); let U = null;
  const line = () => (!U ? '' : STORE.policy && !STORE.policy.updates ? L('uManaged') : !U.can ? L('uCant') : U.busy ? (U.part ? L('uLoad', { n: Math.round(U.part * 100) }) : L('uLook')) : U.failed ? L('uFail', { v: U.ready }) : U.ready ? L('uReady', { v: U.ready }) : U.said === 'none' ? L('uNone') : COLS['x_' + U.said] ? L('x_' + U.said) : U.last ? L('uNewest') : '');
  const html = () => (!U || WEB ? '' : `<div class="sec" id="uSec"><h3>${L('uT')}</h3><div class="mrow"><span class="grow">${esc(L('uVer', { v: U.version }))}<span class="m mut sm" role="status">${esc(line())}${U.can && U.last && !U.busy ? ' ' + esc(L('uLast', { d: nice(dayAt(U.last)) + ' ' + hm(minAt(U.last)) })) : ''}</span></span>${U.ready && !U.failed ? btn('uGo', L('uGo'), 's pri') : U.failed ? btn('uPage', L('uPage'), 's') : U.can ? `<button type="button" class="btn s" data-act="uNow" ${U.busy ? 'disabled' : ''}>${L('uNow')}</button>` : ''}</div>${U.can ? `<label class="mrow"><span class="grow">${L('uAuto')}</span><input type="checkbox" class="swi" data-uauto ${U.auto ? 'checked' : ''}></label>` : ''}</div>`);
  const paint_ = () => { const b = $('upB'); b.hidden = !U?.ready || U.failed; if (U?.ready) b.title = L('uReady', { v: U.ready }); const s = $('uSec'); if (s) s.outerHTML = html(); };
  const load = async () => { try { U = await ask('about'); } catch (e) { console.error(e.code || e); } paint_(); };
  S.uGo = () => show('uGo', '', head(L('uReady', { v: U.ready }), L('uGoX') + (U.asks ? ' ' + L('uAsk') : '')) + (U.notes ? `<div class="sec"><h3>${L('uNotes')}</h3><div class="nprev">${esc(U.notes)}</div></div>` : '') + `<div class="ft"><span class="grow"></span>${btn('cancel', L('later'))}<button class="btn pri" type="submit">${L('uGo')}</button></div>`);
  SAVE.uGo = async () => { flushNote(); try { await Promise.all([STORE.settled(), keepPrefs()]); await ask('apply'); } catch (e) { say(failText(e), U?.failed ? L('uPage') : '', () => act.uPage()); await load(); } };
  document.addEventListener('change', async (e) => { if (e.target.dataset?.uauto == null) return; try { U = await ask('auto', e.target.checked); } catch (x) { say(failText(x)); } paint_(); });
  const act = { uGo: () => S.uGo(), uNow: async () => { U = { ...U, busy: true, part: 0 }; paint_(); try { U = await ask('check'); } catch (e) { say(failText(e)); } paint_(); }, uPage: () => ask('page').catch(console.error) };
  setTimeout(load, 1500);
  return { act, html, load };
})();
DESK.onEvent((what, more) => { if (what === 'power') POWER.set(more); else if (what === 'update') UPDATES.load(); else if (what === 'alerts') ALERTS.load(); else if (what === 'sync') { const f = () => (NOTES.busy() || sheet ? setTimeout(f, 3000) : STORE.refresh().catch(console.error)); f(); } });
