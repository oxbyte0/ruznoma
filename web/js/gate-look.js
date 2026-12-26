/* The theme and size chosen in the program, set before the first paint. */
{ const r = document.documentElement, get = (k) => { try { return localStorage.getItem('ruznoma.' + k) || ''; } catch { return ''; } }, dark = matchMedia('(prefers-color-scheme: dark)');
  const fit = () => { r.dataset.mode = ['light', 'dark'].find((x) => x === get('look')) || (dark.matches ? 'dark' : 'light'); const s = get('size'); if (s) r.dataset.size = s; }; fit(); dark.addEventListener('change', fit); }
