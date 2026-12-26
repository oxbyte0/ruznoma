/* Words of a verse without vowel marks, for comparing two verses. The verse itself is never changed: every word that is shown is
   cut from the original text. */
const CLOSEST = (() => {
  const MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff\u0640]/g;
  const flat = (x) => x.normalize('NFD').replace(MARKS, '').replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627').replace(/\u0649/g, '\u064a').replace(/[^\u0621-\u064a]/g, '');
  const cut = (t) => String(t).split(/\s+/).filter((x) => flat(x));            // the words as they are written
  const words = (t) => cut(t).map(flat);
  // where the words of two verses agree: for each word of a verse, true when the other has it at the same place in the order
  const compare = (t1, t2) => {
    const a = words(t1), b = words(t2), n = b.length + 1, m = new Uint16Array((a.length + 1) * n);
    for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) m[i * n + j] = a[i] === b[j] ? m[(i + 1) * n + j + 1] + 1 : Math.max(m[(i + 1) * n + j], m[i * n + j + 1]);
    const x = a.map(() => false), y = b.map(() => false); let i = 0, j = 0;
    while (i < a.length && j < b.length) if (a[i] === b[j]) { x[i++] = true; y[j++] = true; } else if (m[(i + 1) * n + j] >= m[i * n + j + 1]) i++; else j++;
    return [x, y];
  };
  // how many words two verses have in common from the start
  const same = (t1, t2) => { const a = words(t1), b = words(t2); let i = 0; while (i < a.length && i < b.length && a[i] === b[i]) i++; return i; };
  return { flat, cut, words, compare, same };
})();
if (typeof module !== 'undefined') module.exports = CLOSEST;
