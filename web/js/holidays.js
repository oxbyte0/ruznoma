/* Public holidays of Central Asia that have a fixed date. Days off that a government moves each year are not here, and neither is a
   day on which sources disagree. The two Eids and other holy days come from the Hijri calendar, in deen.js and faith.js. */
const HOLIDAYS = (() => {
  const N = { ny: "New Year | Новый год | Соли нав", xm: 'Orthodox Christmas | Рождество | Мавлуди Исо', w: "Women's Day | 8 Марта | Рӯзи модар", nav: 'Navruz | Навруз | Наврӯз', may: 'Labour Day | День труда | Рӯзи меҳнат', kz1: 'Unity Day | День единства | Рӯзи ваҳдат', def: 'Defender’s Day | День защитника Отечества | Рӯзи посдори Ватан', vic: 'Victory Day | День Победы | Рӯзи Ғалаба', mem: 'Day of Remembrance | День памяти и почестей | Рӯзи хотира',
    uni: 'National Unity Day | День национального единства | Рӯзи Ваҳдати миллӣ', ind: 'Independence Day | День независимости | Рӯзи Истиқлолият', con: 'Constitution Day | День Конституции | Рӯзи Конститутсия', tea: 'Teachers’ Day | День учителя | Рӯзи омӯзгор', cap: 'Capital City Day | День столицы | Рӯзи пойтахт', rep: 'Republic Day | День Республики | Рӯзи Ҷумҳурӣ', anc: 'Days of History and Ancestors | Дни истории и памяти предков | Рӯзҳои таърих ва ниёгон', tmr: 'Day of Remembrance | День памяти | Рӯзи хотира', neu: 'Neutrality Day | День нейтралитета | Рӯзи бетарафӣ' };
  const D = {
    TJ: '0101 ny,0308 w,0321 nav,0322 nav,0323 nav,0324 nav,0501 may,0509 vic,0627 uni,0909 ind,1106 con', UZ: '0101 ny,0308 w,0321 nav,0509 mem,0901 ind,1001 tea,1208 con',
    KZ: '0101 ny,0102 ny,0107 xm,0308 w,0321 nav,0322 nav,0323 nav,0501 kz1,0507 def,0509 vic,0706 cap,1025 rep,1216 ind', KG: '0101 ny,0107 xm,0308 w,0321 nav,0501 may,0505 con,0509 vic,0831 ind,1107 anc,1108 anc', TM: '0101 ny,0308 w,0321 nav,0322 nav,0518 con,0927 ind,1006 tmr,1212 neu',
  }, ZONE = { 'Asia/Dushanbe': ['TJ', 'TJS'], 'Asia/Tashkent': ['UZ', 'UZS'], 'Asia/Samarkand': ['UZ', 'UZS'], 'Asia/Almaty': ['KZ', 'KZT'], 'Asia/Bishkek': ['KG', 'KGS'], 'Asia/Ashgabat': ['TM', 'TMT'] };
  const T = Object.fromEntries(Object.entries(D).map(([c, s]) => [c, Object.fromEntries(s.split(',').map((x) => x.split(' ')))])), here = () => (Object.hasOwn(ZONE, city().zone) ? ZONE[city().zone] : ['', 'USD']);
  return { of: (iso) => { const k = T[here()[0]]?.[iso.slice(5, 7) + iso.slice(8)]; return k ? N[k].split(' | ')[LI] : ''; }, money: () => here()[1], T, N };
})();
