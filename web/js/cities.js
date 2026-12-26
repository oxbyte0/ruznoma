/* Cities: id | Русский | Тоҷикӣ | time zone | latitude | longitude. The id is the English name and is what gets saved.
   The first group follows the official prayer table of Tajikistan; the rest are calculated. */
const CITY = (() => {
  const T = 'Asia/Dushanbe', rows = `Dushanbe|Душанбе|Душанбе||38.56|68.78
Khujand|Худжанд|Хуҷанд||40.28|69.62
Bokhtar|Бохтар|Бохтар||37.84|68.78
Kulob|Куляб|Кӯлоб||37.91|69.78
Khorugh|Хорог|Хоруғ||37.49|71.55
Istaravshan|Истаравшан|Истаравшан||39.91|69.00
Konibodom|Канибадам|Конибодом||40.29|70.43
Isfara|Исфара|Исфара||40.13|70.63
Asht|Ашт|Ашт||40.67|70.33
Rasht|Рашт|Рашт||39.03|70.38
Panjakent|Пенджикент|Панҷакент||39.50|67.61
Ayni|Айни|Айнӣ||39.39|68.54
Tursunzoda|Турсунзаде|Турсунзода||38.51|68.23
Shahritus|Шахритус|Шаҳритӯс||37.26|68.14
N. Khusrav|Н. Хусрав|Н. Хусрав||36.99|67.97
Hamadoni|Хамадони|Ҳамадонӣ||37.63|69.63
Sh. Shohin|Ш. Шохин|Ш. Шоҳин||37.98|70.03
Muminobod|Муминабад|Мӯъминобод||38.11|70.03
Murghob|Мургаб|Мурғоб||38.17|73.97
Tashkent|Ташкент|Тошканд|Asia/Tashkent|41.31|69.28
Samarkand|Самарканд|Самарқанд|Asia/Samarkand|39.65|66.96
Bukhara|Бухара|Бухоро|Asia/Samarkand|39.77|64.42
Almaty|Алматы|Алмаато|Asia/Almaty|43.24|76.89
Astana|Астана|Остона|Asia/Almaty|51.17|71.43
Bishkek|Бишкек|Бишкек|Asia/Bishkek|42.87|74.59
Osh|Ош|Ӯш|Asia/Bishkek|40.51|72.80
Ashgabat|Ашхабад|Ашқобод|Asia/Ashgabat|37.95|58.38
Kabul|Кабул|Кобул|Asia/Kabul|34.53|69.17
Mazar-i-Sharif|Мазари-Шариф|Мазори Шариф|Asia/Kabul|36.71|67.11
Tehran|Тегеран|Теҳрон|Asia/Tehran|35.69|51.39
Islamabad|Исламабад|Исломобод|Asia/Karachi|33.69|73.05
Karachi|Карачи|Карочӣ|Asia/Karachi|24.86|67.01
Delhi|Дели|Деҳлӣ|Asia/Kolkata|28.61|77.21
Mumbai|Мумбаи|Мумбай|Asia/Kolkata|19.08|72.88
Bangalore|Бангалор|Бангалор|Asia/Kolkata|12.97|77.59
Dhaka|Дакка|Дакка|Asia/Dhaka|23.81|90.41
Dubai|Дубай|Дубай|Asia/Dubai|25.20|55.27
Abu Dhabi|Абу-Даби|Абу-Забӣ|Asia/Dubai|24.45|54.38
Doha|Доха|Доҳа|Asia/Qatar|25.29|51.53
Kuwait|Эль-Кувейт|Кувайт|Asia/Kuwait|29.38|47.98
Riyadh|Эр-Рияд|Риёз|Asia/Riyadh|24.71|46.68
Mecca|Мекка|Макка|Asia/Riyadh|21.42|39.83
Medina|Медина|Мадина|Asia/Riyadh|24.47|39.61
Baghdad|Багдад|Бағдод|Asia/Baghdad|33.31|44.37
Istanbul|Стамбул|Истанбул|Europe/Istanbul|41.01|28.98
Ankara|Анкара|Анкара|Europe/Istanbul|39.93|32.86
Baku|Баку|Боку|Asia/Baku|40.41|49.87
Tbilisi|Тбилиси|Тбилиси|Asia/Tbilisi|41.72|44.79
Yerevan|Ереван|Ереван|Asia/Yerevan|40.18|44.51
Tel Aviv|Тель-Авив|Тел-Авив|Asia/Jerusalem|32.07|34.79
Cairo|Каир|Қоҳира|Africa/Cairo|30.04|31.24
Moscow|Москва|Маскав|Europe/Moscow|55.76|37.62
Saint Petersburg|Санкт-Петербург|Санкт-Петербург|Europe/Moscow|59.94|30.31
Kazan|Казань|Қазон|Europe/Moscow|55.79|49.12
Yekaterinburg|Екатеринбург|Екатеринбург|Asia/Yekaterinburg|56.84|60.61
Novosibirsk|Новосибирск|Новосибирск|Asia/Novosibirsk|55.03|82.92
Vladivostok|Владивосток|Владивосток|Asia/Vladivostok|43.12|131.89
Minsk|Минск|Минск|Europe/Minsk|53.90|27.57
Kyiv|Киев|Киев|Europe/Kyiv|50.45|30.52
Warsaw|Варшава|Варшава|Europe/Warsaw|52.23|21.01
Prague|Прага|Прага|Europe/Prague|50.08|14.44
Berlin|Берлин|Берлин|Europe/Berlin|52.52|13.40
Munich|Мюнхен|Мюнхен|Europe/Berlin|48.14|11.58
Vienna|Вена|Вена|Europe/Vienna|48.21|16.37
Zurich|Цюрих|Сюрих|Europe/Zurich|47.38|8.54
Rome|Рим|Рим|Europe/Rome|41.90|12.50
Paris|Париж|Париж|Europe/Paris|48.86|2.35
Amsterdam|Амстердам|Амстердам|Europe/Amsterdam|52.37|4.90
Madrid|Мадрид|Мадрид|Europe/Madrid|40.42|-3.70
London|Лондон|Лондон|Europe/London|51.51|-0.13
Dublin|Дублин|Дублин|Europe/Dublin|53.35|-6.26
Stockholm|Стокгольм|Стокҳолм|Europe/Stockholm|59.33|18.07
Lagos|Лагос|Лагос|Africa/Lagos|6.52|3.38
Nairobi|Найроби|Найробӣ|Africa/Nairobi|-1.29|36.82
Johannesburg|Йоханнесбург|Йоҳаннесбург|Africa/Johannesburg|-26.20|28.05
Singapore|Сингапур|Сингапур|Asia/Singapore|1.35|103.82
Kuala Lumpur|Куала-Лумпур|Куала-Лумпур|Asia/Kuala_Lumpur|3.14|101.69
Jakarta|Джакарта|Ҷакарта|Asia/Jakarta|-6.21|106.85
Bangkok|Бангкок|Бангкок|Asia/Bangkok|13.76|100.50
Beijing|Пекин|Пекин|Asia/Shanghai|39.90|116.41
Urumqi|Урумчи|Урумчӣ|Asia/Shanghai|43.83|87.62
Seoul|Сеул|Сеул|Asia/Seoul|37.57|126.98
Tokyo|Токио|Токио|Asia/Tokyo|35.68|139.69
Sydney|Сидней|Сидней|Australia/Sydney|-33.87|151.21
New York|Нью-Йорк|Ню-Йорк|America/New_York|40.71|-74.01
Toronto|Торонто|Торонто|America/Toronto|43.65|-79.38
Chicago|Чикаго|Чикаго|America/Chicago|41.88|-87.63
Austin|Остин|Остин|America/Chicago|30.27|-97.74
Los Angeles|Лос-Анджелес|Лос-Анҷелес|America/Los_Angeles|34.05|-118.24
San Francisco|Сан-Франциско|Сан-Франсиско|America/Los_Angeles|37.77|-122.42
Seattle|Сиэтл|Сиэтл|America/Los_Angeles|47.61|-122.33
Mexico City|Мехико|Мехико|America/Mexico_City|19.43|-99.13
São Paulo|Сан-Паулу|Сан-Паулу|America/Sao_Paulo|-23.55|-46.63`;
  // no prototype: a saved name such as "constructor" must not find anything
  const all = Object.assign(Object.create(null), Object.fromEntries(rows.split('\n').map((r) => { const [id, ru, tg, z, lat, lon] = r.split('|'); return [id, { id, names: [id, ru, tg], zone: z || T, lat: +lat, lon: +lon, tj: !z }]; })));
  const get = (id) => all[id] || all.Dushanbe, name = (id) => (all[id] ? all[id].names[LI] : id || '');
  // offset from UTC in milliseconds, daylight saving included. A day that begins and ends with the same offset has it all day;
  // on the few other days it is looked up for every ten minutes
  const fmt = {}, seen = new Map();
  const at = (zone, t) => { const f = fmt[zone] ||= new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' }), p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute) - t; };
  const kept = (key, f) => { let o = seen.get(key); if (o === undefined) { o = f(); if (seen.size > 5000) seen.clear(); seen.set(key, o); } return o; };
  const offset = (zone, ms = Date.now()) => { const d = Math.floor(ms / 864e5), a = kept(zone + d, () => at(zone, d * 864e5)), b = kept(zone + (d + 1), () => at(zone, (d + 1) * 864e5)); if (a === b) return a; const s = Math.floor(ms / 6e5); return kept(zone + '/' + s, () => at(zone, s * 6e5)); };
  const here = () => { const z = Intl.DateTimeFormat().resolvedOptions().timeZone; return Object.values(all).find((c) => c.zone === z)?.id || Object.values(all).find((c) => offset(c.zone) === -new Date().getTimezoneOffset() * 6e4)?.id || 'Dushanbe'; };
  const sorted = () => Object.keys(all).map((id) => [id, name(id)]).sort((a, b) => a[1].localeCompare(b[1], LANGS[LI][0]));
  return { all, get, name, offset, here, sorted };
})();
