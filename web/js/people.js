/* People: who to write to, when, and what to say. */
const CIR = ['Close', 'Colleague', 'Acquaintance', 'Mentor', 'Recruiter'];
const theirMin = (p) => { const d = new Date(Date.now() + CITY.offset(CITY.get(p.city).zone)); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
const lastOf = (p) => (p.log || []).reduce((a, x) => (x.d > a ? x.d : a), '');
const dueOf = (p) => p.next || (p.every ? (lastOf(p) ? add(lastOf(p), +p.every) : now().iso) : '');
const bday = (p) => { const m = /^(\d\d)-(\d\d)$/.exec(p.bday || ''); if (!m) return null; const t = now().iso, on = (y) => new Date(Date.UTC(y, m[1] - 1, +m[2])).toISOString().slice(0, 10), y = +t.slice(0, 4), x = on(y); return dn(x < t ? on(y + 1) : x) - dn(t); };
const bdText = (p) => { const b = bday(p); return b === 0 ? L('bToday') : b === 1 ? L('bTom') : b != null && b <= 7 ? L('bIn', { t: N('day', b) }) : ''; };
const toBday = (s) => { const m = /^(\d{1,2})[./ -](\d{1,2})$/.exec((s || '').trim()); return m && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= new Date(Date.UTC(2024, +m[2], 0)).getUTCDate() ? p2(+m[2]) + '-' + p2(+m[1]) : ''; };
const due = () => all('people').filter((p) => (dueOf(p) && dueOf(p) <= now().iso) || (bday(p) === 0 && lastOf(p) !== now().iso)).sort((a, b) => (bday(b) === 0) - (bday(a) === 0) || (dueOf(a) || '9').localeCompare(dueOf(b) || '9'));
const TONES = ['#ffe14d', '#b9e8d0', '#c6d6ff', '#ffc9b0', '#f3c8ec', '#d5e3dc'], tone = (p) => TONES[[...p.name].reduce((a, c) => a + c.charCodeAt(0), 0) % 6];
const av = (p) => '<span class="av" style="background:' + tone(p) + '" aria-hidden="true">' + esc([...p.name.trim()][0] || '?') + '</span>';
const ago = (d) => { if (!d) return L('neverW'); const n = dn(now().iso) - dn(d); return n <= 0 ? L('wroteToday') : n === 1 ? L('yesterdayLow') : L('agoT', { t: N('day', n) }); };
const logTouch = (id, text, href) => { const p = byId('people', id); if (!p) return; const b = STORE.clone(p); p.log = [...(p.log || []), { d: now().iso, x: (text || L('wroteLog')).slice(0, 300) }].slice(-200); p.next = ''; save('people', p); say(p.every ? L('loggedW', { x: p.name, d: nice(dueOf(p)) }) : L('loggedOnly', { x: p.name }), L('undo'), () => { const c = byId('people', id); if (c) save('people', { ...c, log: b.log || [], next: b.next || '' }); }, href); };
// the message language is one of these three words, as saved settings know them
const TALK = ['English', 'Russian', 'Tajik'], talk = () => (TALK.includes(cfg().lang) ? cfg().lang : TALK[LI]);
const LN = (lang) => (lang === 'Russian' ? 1 : lang === 'Tajik' ? 2 : 0);
/* Ready messages for everyday situations, one per language. {f} is the first name, {a} the next topic.
   They are a starting point the person edits, not something the app sends by itself. */
const TEMPLATES = {
  checkin: ['Hi {f}, it has been a while and you came to mind. {a}How are you doing?', 'Здравствуйте, {f}! Давно не виделись, решил написать. {a}Как у вас дела?', 'Салом, {f}! Кайҳо боз надидаем, навиштам. {a}Аҳволатон чӣ хел?'],
  birthday: ['Happy birthday, {f}! I wish you good health and a year full of good things.', 'С днём рождения, {f}! Желаю здоровья и чтобы год был добрым во всём.', '{f}, зодрӯзатон муборак! Саломатӣ ва соли пур аз хубӣ мехоҳам.'],
  thanks: ['Thank you, {f}, I really appreciate your help. {a}', 'Спасибо, {f}, правда ценю вашу помощь. {a}', 'Ташаккур, {f}, кӯмакатонро қадр мекунам. {a}'],
  congrats: ['Congratulations, {f}! Well deserved. {a}', 'Поздравляю, {f}! Вы это заслужили. {a}', 'Табрик, {f}! Сазовори он будед. {a}'],
  meet: ['Hi {f}, are you free this week to meet or have a call? {a}', 'Привет, {f}, есть время на этой неделе встретиться или созвониться? {a}', 'Салом, {f}, ин ҳафта барои вохӯрӣ ё занг вақт доред? {a}'],
  work: ['Hi {f}, a quick work question. {a}When would suit you to go over it?', 'Здравствуйте, {f}, короткий рабочий вопрос. {a}Когда удобно обсудить?', 'Салом, {f}, як саволи кории кӯтоҳ. {a}Кай муҳокима кунем?'],
  update: ['Hi {f}, a short update on where things stand. {a}Let me know if you need more.', 'Привет, {f}, короткий апдейт по статусу. {a}Если нужно больше, скажите.', 'Салом, {f}, маълумоти кӯтоҳ оид ба вазъ. {a}Агар бештар даркор бошад, гӯед.'],
  incident: ['Hi {f}, flagging an issue that needs attention. {a}What I saw and when, and what I have done so far, below. Can we look together?', 'Здравствуйте, {f}, сообщаю о проблеме, нужна реакция. {a}Ниже что произошло, когда и что я уже сделал. Посмотрим вместе?', 'Салом, {f}, дар бораи як мушкил хабар медиҳам, диққат даркор аст. {a}Поён: чӣ шуд, кай ва ман чӣ кардам. Якҷоя бинем?'],
  jobq: ['Hi {f}, I saw an opening that fits me and you came to mind. {a}Could you tell me more, or point me to the right person?', 'Здравствуйте, {f}, увидел подходящую вакансию и вспомнил о вас. {a}Можете рассказать подробнее или подсказать, к кому обратиться?', 'Салом, {f}, як ҷойи кории мувофиқ дидам ва шуморо ба ёд овардам. {a}Метавонед бештар гӯед ё роҳнамоӣ кунед?'],
  techq: ['Hi {f}, a technical question when you have a moment. {a}What I tried and the result are below. Any idea what I am missing?', 'Привет, {f}, технический вопрос, когда будет минута. {a}Ниже написал, что пробовал и что получилось. Есть мысли, что не так?', 'Салом, {f}, як саволи техникӣ, вақт шавад. {a}Чӣ кор кардам ва натиҷа дар поён. Фикре доред, хато дар куҷост?'],
  ask: ['Hi {f}, could I ask you for a small favour? {a}No rush at all.', 'Привет, {f}, можно небольшую просьбу? {a}Совсем не срочно.', 'Салом, {f}, як хоҳиши хурд мумкин аст? {a}Тезӣ лозим нест.'],
  apology: ['Hi {f}, I am sorry about {a}. I should have handled it better. Can we find a new time?', 'Здравствуйте, {f}, извините за {a}. Мне стоило поступить иначе. Найдём новое время?', 'Салом, {f}, барои {a} узр мехоҳам. Бояд дигар хел мекардам. Вақти нав ёбем?'],
  condolence: ['{f}, I was very sorry to hear your news. I am thinking of you and I am here if you need anything.', '{f}, мне очень жаль из-за вашей утраты. Я думаю о вас и рядом, если что-то нужно.', '{f}, аз хабаратон бисёр ғамгин шудам. Дар фикратон ҳастам ва агар чизе даркор бошад, дар назди шумоам.'],
};
const TPL_LABEL = { checkin: 'tpCheckin', birthday: 'tpBirthday', thanks: 'tpThanks', congrats: 'tpCongrats', meet: 'tpMeet', work: 'tpWork', update: 'tpUpdate', incident: 'tpIncident', jobq: 'tpJobq', techq: 'tpTechq', ask: 'tpAsk', apology: 'tpApology', condolence: 'tpCondolence' };
const tpl = (key, p, lang) => { const f = (p.name || '').split(' ')[0] || p.name, a = p.topic ? (lang === 'Russian' ? 'По поводу: ' + p.topic + '. ' : lang === 'Tajik' ? 'Оид ба: ' + p.topic + '. ' : 'About: ' + p.topic + '. ') : ''; return (TEMPLATES[key] || TEMPLATES.checkin)[LN(lang)].replace('{f}', f).replace('{a}', a).replace(/\s+\./g, '.').trim(); };
const template = (p, lang) => tpl(bday(p) === 0 ? 'birthday' : 'checkin', p, lang);
