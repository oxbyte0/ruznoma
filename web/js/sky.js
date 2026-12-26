/* The sun's height over a place, and the day curve drawn from it. */
const SKY = (() => {
  const R = Math.PI / 180;
  const alt = (ms, lat, lon) => {
    const n = ms / 864e5 - 10957.5, g = (357.529 + 0.98560028 * n) * R, q = 280.459 + 0.98564736 * n, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)), dec = Math.asin(Math.sin(e) * Math.sin(L)), H = (280.46062 + 360.98564737 * n + lon) * R - ra;
    return Math.asin(Math.sin(lat * R) * Math.sin(dec) + Math.cos(lat * R) * Math.cos(dec) * Math.cos(H)) / R;
  };
  // The hero's colour field follows the real light: night, dawn, day, dusk.
  const phase = (ms, lat, lon) => { const a = alt(ms, lat, lon); return a > 4 ? 'day' : a < -14 ? 'night' : alt(ms + 6e5, lat, lon) > a ? 'dawn' : 'dusk'; };
  // Midnight to midnight, w by h pixels. dots: {at, name, state}; now and dots are minutes of the day.
  const curve = (svg, t0, lat, lon, dots, now, label) => {
    const w = svg.clientWidth, h = svg.clientHeight; if (w < 40 || h < 40) return;
    const pad = 14, top = 34, a = Array.from({ length: 97 }, (_, i) => alt(t0 + i * 9e5, lat, lon)), hi = Math.max(...a), lo = Math.min(...a);
    const X = (m) => pad + (m / 1440) * (w - 2 * pad), Yv = (v) => top + ((hi - v) / (hi - lo)) * (h - top - 24), Y = (m) => Yv(alt(t0 + m * 6e4, lat, lon));
    const pts = a.map((v, i) => X(i * 15).toFixed(1) + ' ' + Yv(v).toFixed(1)), hz = Yv(0).toFixed(1), nx = X(now), ny = Y(now), next = dots.find((d) => d.state === 'next');
    const txt = (x, y, s, c) => `<text x="${Math.max(26, Math.min(w - 30, x)).toFixed(1)}" y="${y.toFixed(1)}" class="${c}">${s}</text>`;
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `<defs><clipPath id="cPast"><rect width="${nx.toFixed(1)}" height="${h}"/></clipPath><clipPath id="cUp"><rect width="${w}" height="${hz}"/></clipPath></defs>
<path class="fill" clip-path="url(#cUp)" d="M${pts.join('L')}L${w - pad} ${h}L${pad} ${h}Z"/><path class="hz" d="M0 ${hz}H${w}"/>
<path class="ln" d="M${pts.join('L')}"/><path class="ln past" clip-path="url(#cPast)" d="M${pts.join('L')}"/>
${[6, 12, 18].map((x) => txt(X(x * 60), h - 4, String(x).padStart(2, '0') + ':00', 'hr')).join('')}
${dots.map((d) => `<circle class="dot ${d.state}" cx="${X(d.at).toFixed(1)}" cy="${Y(d.at).toFixed(1)}" r="${d.state === 'next' ? 7 : 5}"/>`).join('')}
<g class="sun"><circle class="halo" cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="17"/><circle cx="${nx.toFixed(1)}" cy="${ny.toFixed(1)}" r="9"/></g>
${next && Math.abs(X(next.at) - nx) > 44 ? txt(X(next.at), Y(next.at) - 15, next.name, 'nm') : ''}${txt(nx, Math.max(12, ny - 23), label, 'nm')}`;
  };
  return { alt, phase, curve };
})();
