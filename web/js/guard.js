/* Cleans every text field on each keystroke and paste. It drops invisible, direction-changing, Braille and control characters, cuts text to the
   length of the field and lets only digits and separators into number fields. Values are escaped again when they are drawn. */
const GUARD = (() => {
  // characters that carry no visible mark and can hide or reorder text: zero-width, joiners, bidi controls, tags, Braille blanks
  const INVISIBLE = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\ufeff\ufff9-\ufffb\u2800\u{e0000}-\u{e007f}]/gu;
  const NUM = /[^0-9.,\u00a0\u202f\u2009 -]/g;                 // a plain number: digits, separators, one minus
  const OPS = /[^0-9.,\u00a0\u202f\u2009 +\-*/()^%√×÷:−–—]/g;  // the calculator also allows its operators
  const clean = (s, allow) => String(s).replace(INVISIBLE, '').replace(allow || /\u2800/g, '');
  const kind = (el) => (el.dataset.ops != null ? OPS : el.type === 'number' || /^(decimal|numeric)$/.test(el.inputMode) ? NUM : null);
  const fix = (el) => {
    if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || ['file', 'checkbox', 'radio', 'range'].includes(el.type) || el.dataset.raw != null) return;   // a password is never changed silently
    const allow = kind(el), before = el.value, numeric = allow === NUM;
    let v = clean(before, allow);
    // a plain number never needs more than a handful of characters; the calculator and text keep their own limit
    const cap = numeric ? Math.min(el.maxLength > 0 ? el.maxLength : 16, 16) : el.maxLength > 0 ? el.maxLength : el.dataset.ops != null ? 300 : 20000;
    if (v.length > cap) v = v.slice(0, cap);
    if (v === before) return;
    const at = el.selectionStart, cut = before.length - v.length;
    el.value = v;
    try { if (at != null) el.setSelectionRange(Math.max(0, at - cut), Math.max(0, at - cut)); } catch { /* some inputs have no selection */ }
    el.dispatchEvent(new Event('input', { bubbles: true }));
  };
  // capture phase, so the field is clean before any other handler reads it
  for (const ev of ['input', 'paste', 'drop', 'change']) document.addEventListener(ev, (e) => { const el = e.target; if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) (ev === 'input' ? fix(el) : setTimeout(() => fix(el))); }, true);
  return { clean, fix, INVISIBLE };
})();
