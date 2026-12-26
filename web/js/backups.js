/* The backups, as the account page shows them. */
const BACKUPS = (() => {
  let B = null;
  const loadB = async () => { if (!STORE.account) return; try { B = await ACC('backup'); } catch (e) { console.error(e.code || e); } };
  const when = (ms) => { const d = dayAt(ms); return nice(d) + ' ' + hm(minAt(ms)); };
  const bad = () => (B?.bad ? (B.last ? L('bkBad', { d: when(B.last), x: L('bk_' + B.bad) }) : L('bk_' + B.bad)) : '');
  const tile = () => (!B ? '' : `<div class="tile"><h2>${L('bkT')}</h2>${WEB ? `<p class="mut gap0">${L('bkWeb')}</p>` : B.dir ? `<p class="gap0" title="${esc(B.dir)}">${esc(L('bkTo', { x: B.name }))}</p>${B.bad ? `<p class="bad gap" role="alert">${esc(bad())}</p>` : B.last ? `<p class="mut sm gap0">${esc(L('bkLast', { d: when(B.last) }))}</p>` : ''}<div class="row wrap gap">${btn('bkNow', L('bkNow'), 's pri')}${btn('bkPick', L('bkOther'), 's')}${btn('bkOff', L('bkOff'), 's')}</div>` : `<p class="gap0"><b>${L('bkNo')}</b></p><p class="mut sm gap">${L('bkX')}</p><div class="row wrap gap">${btn('bkPick', L('bkPick'), 'pri')}</div>`}<div class="row wrap gap">${btn('backup', L('bkFile'), 's')}${btn('bkOpen', L('bkOpen'), 's')}${STORE.policy && !STORE.policy.plainExport ? '' : btn('bkPlain', L('bkPlain'), 's quiet')}</div></div>`);
  const again = async (f, ok) => { try { const r = await f(); if (r === null || r === false) return; if (r?.dir !== undefined) B = r; if (B?.bad) say(bad()); else if (ok) say(ok); } catch (e) { say(failText(e)); } ACCOUNT.draw(); };
  // items from a copy: each is checked as when it is loaded; an item with the same id is replaced
  const take = (j) => { let n = 0; for (const l of STORE.LISTS) for (const x of Array.isArray(j[l]) ? j[l].slice(0, 100000) : []) if (x && typeof x.id === 'string' && /^[\w-]{1,64}$/.test(x.id) && (['tasks', 'habits', 'shops', 'decks'].includes(l) ? x.t : l === 'people' ? x.name : l === 'days' ? !isNaN(Date.parse(x.id)) : l === 'hifz' ? /^\d{1,3}$/.test(x.id) : l === 'notes' ? typeof x.b === 'string' : l === 'nhist' ? Array.isArray(x.v) : l === 'alerts' ? typeof x.ev === 'string' : l === 'settings' ? x.id === 'main' : true)) { save(l, { ...STORE.shape(l, x), id: x.id }); n++; } return n; };
  S.bkPlain = () => show('bkPlain', '', head(L('bkPlain'), L('bkPlainX')) + `<div class="ft"><span class="grow"></span>${btn('cancel', L('cancel'))}<button class="btn bad" type="submit">${L('bkPlain')}</button></div>`);
  SAVE.bkPlain = () => { const j = JSON.stringify({ ruznoma: 1, ...Object.fromEntries(STORE.LISTS.map((l) => [l, all(l)])) }, null, 1); down('ruznoma-' + now().iso + '.json', j, L('backupOk')); };

  const act = {
    bkPick: () => again(() => ACC('backupTo'), L('doneOk')), bkNow: () => again(() => ACC('backupNow'), L('doneOk')), bkOff: () => again(() => ACC('backupOff')), bkPlain: () => S.bkPlain(), backup: () => again(() => ACC('backupSave'), L('fileSaved')),
    bkOpen: async () => {
      let r; try { await keepPrefs(); r = await ACC('backupOpen'); } catch (e) { return say(failText(e)); } if (!r) return;
      let j = r.lists; if (r.plain !== undefined) { try { j = JSON.parse(r.plain); } catch { j = null; } if (!j?.ruznoma) return say(L('badBackup')); }
      const n = take(j); if (sheet) shut(); say([n ? L('restoredN', { n }) : L('badBackup'), r.passwords && L('bkPwIn', { n: r.passwords }), r.sealed && L('bkPwShut')].filter(Boolean).join(' ')); render();
    },
  };
  // a copy that has failed for two days is worth a word, once a day
  const look = async () => { if (!STORE.ready || STORE.guest) return; await loadB(); if (B?.bad && Date.now() - B.since > 2 * DAY && onDevice('bkSaid') !== now().iso) { onDevice('bkSaid', now().iso); say(bad(), L('open'), () => go('account')); } };
  setInterval(look, 36e5); setTimeout(look, 20000);
  return { act, tile, loadB, take };
})();
