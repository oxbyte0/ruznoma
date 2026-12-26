/* Arabic verses in Latin letters, made by rules from the fully marked text of the Quran, so no outside transliteration is
   shipped. It is a help for reading and does not replace hearing the verse. */
const TRANSLIT = (() => {
  const C = { ا: '', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh', د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z', ع: "'", غ: 'gh', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w', ي: 'y', ى: 'y', ة: 't', ء: "'", أ: "'", إ: "'", ؤ: "'", ئ: "'" };
  const SUN = new Set([...'تثدذرزسشصضطظلن']);
  const A = '\u064e', U = '\u064f', I = '\u0650', SH = '\u0651', AN = ['\u064b', '\u08f0'], UN = ['\u064c', '\u08f1'], IN = ['\u064d', '\u08f2'], DAG = '\u0670', SUK = ['\u0652', '\u06e1'], SW = '\u06e5', SY = '\u06e6';
  const DROP = /[\u06d6-\u06dc\u06de\u06df\u06e0\u06e2-\u06e4\u06e7-\u06e9\u06ea-\u06ed\u0640\u0653\u06dd]/g;
  const NAME = /^([\u0648\u0641\u0628\u062a]?[\u064e\u0650]?)\u0671?\u0644\u0651?\u0650?\u0644\u0651?\u0651?\u064e\u0651?\u0647/;
  // letters with the marks that belong to each
  const split = (w) => { const out = []; for (const ch of w) { if (/[\u064b-\u0652\u0670\u06e1\u06e5\u06e6\u08f0-\u08f2\u0654\u0655]/.test(ch) && out.length) out[out.length - 1].m += ch; else out.push({ c: ch, m: '' }); } return out; };
  const has = (l, x) => (Array.isArray(x) ? x.some((y) => l.m.includes(y)) : l.m.includes(x));
  const word = (raw, first, last) => {
    // a small circle above marks a letter that is written and not read
    const w = raw.replace(/\u0640([\u064e-\u0650]?)\u0654/g, '\u0626$1').replace(/\u0640\u0654([\u064e-\u0650])/g, '\u0626$1').replace(/([\u064e])[\u06e2]/g, '\u064b').replace(/([\u064f])[\u06e2]/g, '\u064c').replace(/([\u0650])[\u06ed\u06e2]/g, '\u064d').replace(/[\u0627\u0648\u064a\u0649]\u06df/g, '').replace(/\u0627\u06e0/g, '').replace(DROP, ''), L = split(w); let s = '', i = 0;
    const god = NAME.test(w.replace(/\u0670/g, '')) && /\u0644\u0651/.test(w);
    for (; i < L.length; i++) {
      const l = L[i], n = L[i + 1], p = L[i - 1];
      if (l.c === '\u0671') {
        if (n?.c === '\u0644' && (!n.m || has(n, SUK) || (L[i + 2] && has(L[i + 2], SH) && !has(n, A) && !has(n, I)))) {
          const x = L[i + 2]; s += (s ? '' : first ? 'a' : ''); if (x && has(x, SH) && SUN.has(x.c) && !has(n, SUK) && !god) { s += C[x.c] + '-'; x.m = x.m.replace(SH, ''); } else s += 'l' + (god ? '' : '-'); i++; continue;
        }
        if (n?.c === '\u0644' && has(n, SH)) { s += first && !s ? 'a' : ''; continue; }
        if (first && !s) s += L.slice(i + 1).find((x) => /[\u064e\u064f\u0650]/.test(x.m) && x !== n)?.m.includes(U) ? 'u' : 'i'; continue;
      }
      const v = has(l, AN) ? 'an' : has(l, UN) ? 'un' : has(l, IN) ? 'in' : has(l, A) ? 'a' : has(l, U) ? 'u' : has(l, I) ? 'i' : '', bare = !v && !has(l, SH) && !has(l, SUK) && !has(l, DAG);
      // letters that only make the vowel before them long
      if (l.c === '\u0627') { if (has(l, DAG)) { s += 'aa'; continue; } if (s.endsWith('an') && p && has(p, AN)) continue; if (s.endsWith('a') && !s.endsWith('aa')) s += 'a'; continue; }
      if (l.c === '\u0622') { s += "'aa"; continue; }
      if (bare && l.c === '\u0648' && s.endsWith('u')) { s = s.slice(0, -1) + 'oo'; continue; }
      if (bare && (l.c === '\u064a' || l.c === '\u0649') && s.endsWith('i')) { s = s.slice(0, -1) + 'ee'; continue; }
      if (l.c === '\u0649' && !v && !has(l, SUK) && !has(l, SH)) { if (has(l, DAG) || s.endsWith('a')) { if (!s.endsWith('aa')) s += s.endsWith('a') ? 'a' : 'aa'; continue; } if (p && has(p, AN)) continue; }
      if (l.c === '\u0648' && has(l, DAG) && !v) { s += s.endsWith('a') ? 'a' : 'aa'; continue; }
      if (p && has(p, DAG) && bare && (l.c === '\u0648')) continue;
      let c = C[l.c] ?? ''; if (l.m.includes('\u0654') && !c) c = "'"; if (c === "'" && 'أإء'.includes(l.c) && !s) c = '';
      s += has(l, SH) && c.length ? (i ? c + c : c) : c; s += v; if (has(l, DAG)) s += v === 'a' ? 'a' : 'aa'; if (has(l, SW)) s = s.slice(0, -1) + 'oo'; if (has(l, SY)) s = s.slice(0, -1) + 'ee';
    }
    if (god) s = s.replace(/l-?l?-?-?l?l?(a+)?h/, 'llaah').replace(/^a?llaah/, first ? 'Allaah' : 'llaah');
    if (last) {
      const z = L[L.length - 1], y = L[L.length - 2];
      if (z.c === '\u0629') s = s.replace(/t(an|un|in|a|i|u)?$/, 'h'); else if (/\u0627|\u0649/.test(z.c) && y && has(y, AN)) s = s.replace(/an$/, 'aa'); else if (has(z, AN)) s = s.replace(/an$/, 'aa'); else if (has(z, SW)) s = s.replace(/oo$/, ''); else if (has(z, SY)) s = s.replace(/ee$/, ''); else if (/[\u064c-\u0650\u08f1\u08f2]/.test(z.m)) s = s.replace(/(un|in|a|i|u)$/, '');
    }
    return s;
  };
  const verse = (t, stop = true) => { const w = String(t).replace(/[\u06de\u06d6-\u06dc]/g, '').split(/\s+/).filter(Boolean), out = w.map((x, i) => word(x, !i, stop && i === w.length - 1)).filter(Boolean).join(' '); return out.charAt(0).toUpperCase() + out.slice(1); };
  return { verse };
})();
if (typeof module !== 'undefined') module.exports = TRANSLIT;
