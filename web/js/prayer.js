/* Prayer times. Tajikistan follows the published table; every other city is calculated from the sun.
   OFFICIAL holds the published table of shuroiulamo.tj, minutes after midnight:
   [Bomdod, sunrise, Peshin, Asr, makruh starts, Shom, Shom ends, Khuftan].
   A day with no published row is calculated from published days around it and marked as calculated. */
const PRAYER = (() => {
  const OFFICIAL = {
  '2026-12-01':[351,441,760,921,1015,1036,1076,1126],
  '2026-12-02':[352,442,760,920,1014,1035,1075,1125],
  '2026-12-03':[352,443,760,920,1014,1035,1075,1125],
  '2026-12-04':[353,444,760,919,1014,1035,1075,1125],
  '2026-12-05':[353,445,760,919,1014,1035,1075,1125],
  '2026-12-06':[354,446,760,918,1014,1035,1075,1125],
  '2026-12-07':[354,447,760,918,1014,1035,1075,1125],
  '2026-12-08':[355,447,760,917,1014,1035,1075,1125],
  '2026-12-09':[355,448,760,917,1014,1035,1075,1125],
  '2026-12-10':[356,449,760,917,1013,1034,1074,1124],
  '2026-12-11':[356,450,760,917,1013,1034,1075,1124],
  '2026-12-12':[357,451,760,917,1013,1035,1075,1125],
  '2026-12-13':[357,451,760,917,1014,1035,1075,1125],
  '2026-12-14':[358,452,760,917,1014,1035,1075,1125],
  '2026-12-15':[358,453,760,917,1014,1035,1075,1125],
  '2026-12-16':[359,454,760,917,1014,1035,1075,1125],
  '2026-12-17':[359,454,760,917,1014,1035,1075,1125],
  '2026-12-18':[360,455,760,918,1014,1035,1075,1125],
  '2026-12-19':[360,455,760,918,1015,1036,1076,1126],
  '2026-12-20':[361,456,760,918,1015,1036,1076,1126],
  '2026-12-21':[361,457,760,918,1015,1036,1076,1126],
  '2026-12-22':[362,457,760,919,1016,1037,1077,1127],
  '2026-12-23':[362,458,760,919,1016,1037,1077,1127],
  '2026-12-24':[363,458,760,919,1016,1037,1077,1127],
  '2026-12-25':[363,458,760,920,1017,1038,1078,1128],
  '2026-12-26':[364,459,760,920,1017,1038,1078,1128],
  '2026-12-27':[364,459,760,921,1018,1039,1079,1129],
  '2026-12-28':[365,459,760,921,1018,1039,1079,1129],
  '2026-12-29':[365,460,760,922,1019,1040,1080,1130],
  '2026-12-30':[366,460,760,923,1019,1040,1080,1130],
  '2026-12-31':[366,460,760,924,1020,1041,1081,1131]
  };
  const START = [0, 2, 3, 5, 7];            // where each prayer starts in a row
  // minutes against Dushanbe, as printed under the official table
  const SHIFT = { Dushanbe: 0, Khujand: -3, Bokhtar: 4, 'Kulob': -4, Khorugh: -11, Istaravshan: -1, Konibodom: -6, Isfara: -7, Asht: -6, Rasht: -6, Panjakent: 5, Ayni: 1, Tursunzoda: 3, Shahritus: 3, 'N. Khusrav': 4, Hamadoni: -3, 'Sh. Shohin': -5, Muminobod: -5, Murghob: -20 };
  const LAT = 38.56, LON = 68.78, R = Math.PI / 180;
  const day = (s) => Date.parse(s + 'T00:00:00Z') / 864e5;

  // sun's declination and the minute it stands highest, for a date in Dushanbe
  const sun = (s) => {
    const n = day(s) - 10957 + 0.3, g = (357.529 + 0.98560028 * n) * R, q = 280.459 + 0.98564736 * n;
    const L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R;
    const ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / R, dec = Math.asin(Math.sin(e) * Math.sin(L));
    const eq = ((((q - ra + 180) % 360) + 360) % 360 - 180) / 15;
    return { dec, eq, noon: (17 - LON / 15 - eq) * 60 };
  };
  const arc = (alt, dec) => (Math.acos(Math.max(-1, Math.min(1, (Math.sin(alt * R) - Math.sin(LAT * R) * Math.sin(dec)) / (Math.cos(LAT * R) * Math.cos(dec))))) / R) * 4;
  // the four moving times; the constants are the average gap to the published times
  const raw = (s) => {
    const { dec, noon } = sun(s), a2 = Math.atan(1 / (2 + Math.tan(Math.abs(LAT * R - dec)))) / R, set = arc(-0.833, dec);
    return [noon - arc(-18, dec) - 0.5, noon - set - 2.5, noon + arc(a2, dec) - 7, noon + set + 9.5];
  };
  const pick = (r) => [r[0], r[1], r[3], r[5]];
  let extra = {}, keys = Object.keys(OFFICIAL).sort();
  const official = (s) => extra[s] || OFFICIAL[s];
  // Published start of Bomdod, Asr and Shom for single days of 2026, as dated pages of shuroiulamo.tj print them.
  const PUB = { '01-01': [360, 921, 1042], '01-08': [360, 928, 1049], '01-15': [358, 935, 1056], '01-20': [357, 940, 1061], '01-23': [356, 943, 1064], '01-27': [354, 947, 1068], '03-08': [318, 987, 1113], '04-06': [274, 1016, 1142], '04-07': [273, 1017, 1143], '04-23': [249, 1033, 1159], '04-24': [247, 1035, 1160], '05-02': [234, 1042, 1168], '05-10': [223, 1049, 1175], '05-23': [211, 1061, 1187], '06-03': [205, 1068, 1194], '06-23': [205, 1078, 1204], '06-27': [206, 1081, 1205], '07-09': [212, 1081, 1202], '07-13': [215, 1080, 1200], '07-16': [218, 1078, 1199], '07-18': [219, 1077, 1197], '07-24': [225, 1071, 1193], '08-06': [238, 1059, 1179], '08-08': [240, 1056, 1176], '08-09': [241, 1055, 1175], '08-16': [248, 1045, 1165], '09-09': [271, 1015, 1133], '09-14': [275, 1007, 1125], '09-20': [281, 999, 1116], '09-25': [285, 992, 1108], '10-01': [291, 985, 1099], '10-09': [299, 972, 1086], '10-17': [307, 960, 1074], '10-22': [312, 952, 1066], '10-24': [314, 950, 1064], '10-26': [316, 948, 1062], '10-27': [317, 947, 1061], '10-28': [318, 946, 1060], '10-29': [319, 945, 1059], '10-30': [320, 944, 1058], '11-03': [324, 940, 1054], '11-18': [339, 927, 1041], '11-28': [349, 922, 1036], '11-29': [350, 922, 1036] };
  // Every published day fixes the gap between the sun formula and the table. Between two such days the gap is
  // drawn as a straight line, so any date in any year follows the published table. Loaded months refine it further.
  let fix = {};
  const learn = () => {
    const f = { 0: [], 1: [], 2: [], 3: [] }, seen = new Set();
    const put = (d, v, i) => { const md = d.slice(5); if (seen.has(md + i)) return; seen.add(md + i); f[i].push([day('2001-' + (md === '02-29' ? '02-28' : md)) - day('2001-01-01'), v - raw(d)[i]]); };
    for (const k of [...keys].reverse()) pick(official(k)).forEach((v, i) => put(k, v, i));
    for (const k in PUB) [0, 2, 3].forEach((i, j) => put('2026-' + k, PUB[k][j], i));
    for (const i in f) { const l = f[i].sort((a, b) => a[0] - b[0]); fix[i] = [[l[l.length - 1][0] - 365, l[l.length - 1][1]], ...l, [l[0][0] + 365, l[0][1]]]; }
  };
  const gap = (i, n) => { const l = fix[i]; let k = 1; while (l[k][0] < n) k++; const [a, x] = l[k - 1], [b, y] = l[k]; return x + ((y - x) * (n - a)) / (b - a || 1); };
  const calc = (s) => {
    const n = day('2001-' + (s.slice(5) === '02-29' ? '02-28' : s.slice(5))) - day('2001-01-01'), [f, r, a, m] = raw(s).map((x, i) => Math.round(x + gap(i, n)));
    return [f, r, 760, a, m - 21, m, m + 40, m + 90];
  };
  /* ---------- the rest of the world ---------- */
  // sun angles for the start of Fajr and Isha; a number of minutes instead of an angle means "after Maghrib"
  const METHODS = { mwl: ['Muslim World League', 18, 17], russia: ['Russia, 16° and 15°', 16, 15], makkah: ['Umm al-Qura, Makkah', 18.5, 0, 90], egypt: ['Egyptian Authority', 19.5, 17.5], karachi: ['Karachi', 18, 18], isna: ['ISNA, North America', 15, 15] };
  const usualMethod = (c) => (/Riyadh|Qatar|Kuwait/.test(c.zone) ? 'makkah' : /Cairo/.test(c.zone) ? 'egypt' : /Karachi|Kolkata|Dhaka|Kabul/.test(c.zone) ? 'karachi' : /^America/.test(c.zone) ? 'isna' : /Moscow|Yekaterinburg|Novosibirsk|Vladivostok/.test(c.zone) ? 'russia' : 'mwl');
  const usualAsr = (c) => (/Tashkent|Samarkand|Almaty|Bishkek|Ashgabat|Kabul|Karachi|Kolkata|Dhaka/.test(c.zone) ? 2 : 1);
  const known = (m) => typeof m === 'string' && Object.hasOwn(METHODS, m);
  const world = (s, c, method, asr) => {
    const { dec, eq } = sun(s), lat = c.lat, off = CITY.offset(c.zone, Date.parse(s + 'T12:00:00Z') - c.lon * 24e4) / 6e4, noon = 720 - c.lon * 4 - eq * 60 + off;
    // minutes from noon until the sun stands at this height; null where it never does
    const to = (alt) => { const x = (Math.sin(alt * R) - Math.sin(lat * R) * Math.sin(dec)) / (Math.cos(lat * R) * Math.cos(dec)); return Math.abs(x) > 1 ? null : (Math.acos(x) / R) * 4; };
    const half = to(-0.833) ?? 540, rise = noon - half, set = noon + half, night = 1440 - 2 * half, [, f, i, plus] = METHODS[method];
    // far north the sky never gets dark enough in summer: a part of the night in proportion to the angle is used then
    const deep = (deg) => { const a = to(-deg), most = (night * deg) / 60; return a == null || a - half > most ? most : a - half; };
    const a2 = to(Math.atan(1 / (asr + Math.tan(Math.abs(lat * R - dec)))) / R) ?? half / 2, isha = Math.min(1439, set + (plus || deep(i)));
    const r = [rise - deep(f), rise, noon + 1, noon + a2, set - 20, set, isha - 1, isha].map(Math.round); return r.map((x, k) => (k && x <= r[k - 1] ? r[k - 1] + 1 : x));
  };
  // {official, t: the eight minutes}. c is a city of CITY, o the person's settings
  const times = (s, c, o = {}) => { if (!c.tj) return { official: false, t: world(s, c, known(o.method) ? o.method : usualMethod(c), [1, 2].includes(o.asr) ? o.asr : usualAsr(c)) }; const x = official(s), off = SHIFT[c.id] || 0; return { official: !!x, t: (x || calc(s)).map((m) => m + off) }; };
  const methodName = (c, o = {}) => METHODS[known(o.method) ? o.method : usualMethod(c)][0];

  // Reads the site's table out of anything that holds it: copied text, saved HTML or a HAR file.
  const parse = (text) => {
    const t = String(text).replace(/\\[ntr]/g, ' ').replace(/<[^<>]{0,200}>/g, ' ').replace(/&nbsp;/g, ' '), out = {};
    const re = /(\d\d)\.(\d\d)\.(\d{4})\D{1,60}\d\d\.\d\d\.\d{4}((?:\D{1,60}\d\d:\d\d\s*[-\u2013]\s*\d\d:\d\d){6})/g;
    for (let m; (m = re.exec(t));) {
      const n = m[4].match(/\d\d:\d\d/g).map((x) => +x.slice(0, 2) * 60 + +x.slice(3));
      const r = [n[0], n[1], n[2], n[4], n[6], n[8], n[9], n[10]];
      const d = m[3] + '-' + m[2] + '-' + m[1];
      if (!isNaN(day(d)) && r.every((x, i) => x < 1440 && (!i || x > r[i - 1]))) out[d] = r;
    }
    return out;
  };
  const load = (rows) => { extra = Object.fromEntries(Object.entries(rows || {}).filter(([, r]) => Array.isArray(r) && r.length === 8 && r.every((x, i) => Number.isInteger(x) && x >= 0 && x < 1440 && (!i || x > r[i - 1])))); keys = [...new Set([...Object.keys(OFFICIAL), ...Object.keys(extra)])].sort(); learn(); };
  learn();

  const hf = new Intl.DateTimeFormat('en-u-ca-islamic-civil', { day: 'numeric', month: 'numeric', year: 'numeric', timeZone: 'UTC' });
  const hijri = (s) => { const p = Object.fromEntries(hf.formatToParts(new Date(s + 'T00:00:00Z')).map((x) => [x.type, x.value])), m = +p.month, y = parseInt(p.year || p.relatedYear, 10); return { d: +p.day, m, y, text: p.day + ' ' + C('hj')[m - 1] + ' ' + y }; };
  return { START, METHODS, times, calc, parse, load, hijri, official, methodName, usualMethod };
})();
