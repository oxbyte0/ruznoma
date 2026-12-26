'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { Alerts } = require('../src/alerts');
const { KINDS } = require('../src/channels');

const TOK = '123456789:AAE_abcdefghijklmnopqrstuvwxyz01234', T0 = 1.8e12;
const make = (o = {}) => {
  const w = { t: T0, asked: [], sent: [], told: [], mails: [], file: o.file || null, answer: () => ({ status: 200, headers: {}, body: '{"ok":true}' }), names: {}, yes: true };
  const a = new Alerts({ load: () => w.file && JSON.parse(JSON.stringify(w.file)), save: (x) => { w.file = JSON.parse(JSON.stringify(x)); }, now: () => w.t, notify: (t) => w.told.push(t), ask: async (h) => { w.asked.push(h); return w.yes; }, lookup: async (h) => [{ address: w.names[h] || '93.184.216.34' }], mail: async (m) => { w.mails.push(m); if (w.mailFails) throw Object.assign(new Error(), { code: w.mailFails }); },
    request: async (url, headers, x) => { w.sent.push({ url, headers, ...x }); const r = w.answer(url, w.sent.length); if (r instanceof Error) throw r; return { headers: {}, ...r, body: Buffer.from(r.body || '') }; } });
  return { a, w };
};
const code = (p, c) => assert.rejects(async () => p(), (e) => { assert.equal(e.code, c); return true; });
const settle = () => new Promise((r) => setTimeout(r, 5));
const tg = (a) => a.put({ kind: 'telegram', name: 'Phone', fields: { token: TOK, chat: '42' } });
const go = async (a, w, ms = 2000) => { w.t += ms; a.tick(); await settle(); };

test('a planned message goes out once at its time, to each place, and not again after a new plan', async () => {
  const { a, w } = make(), id = await tg(a), x = { key: 'r1:t1', ev: 'task', ch: [id, 'desk'], at: T0 + 60000, late: 6e5, title: 'Task', text: '14:30 Report' };
  a.setPlan([x]); await go(a, w, 30000); assert.equal(w.sent.length, 0); await go(a, w, 31000); assert.equal(w.sent.length, 1); assert.equal(JSON.parse(w.sent[0].body).text, 'Task\n14:30 Report'); assert.equal(JSON.parse(w.sent[0].body).chat_id, '42'); assert.deepEqual(w.told, ['Task\n14:30 Report']);
  a.setPlan([x]); await go(a, w); await go(a, w); assert.equal(w.sent.length, 1);
  const again = make({ file: w.file }); again.w.t = w.t; again.a.setPlan([x]); await go(again.a, again.w); assert.equal(again.w.sent.length, 0, 'and not after a restart');
});
test('what falls due between two plans is not lost; what is too late is left out', async () => {
  const { a, w } = make(), id = await tg(a); a.setPlan([{ key: 'a', ev: 'own', ch: [id], at: T0 + 5000, text: 'one' }, { key: 'b', ev: 'own', ch: [id], at: T0 + 6000, late: 9e4, text: 'two' }]);
  w.t += 5500; a.setPlan([]); await settle(); assert.equal(w.sent.length, 1);
  a.setPlan([{ key: 'c', ev: 'own', ch: [id], at: w.t - 9e6, late: 9e4, text: 'old' }]); await go(a, w); assert.equal(w.sent.length, 1);
});
test('no answer: tries again later and longer each time, then the state is good again', async () => {
  const { a, w } = make(), id = await tg(a); w.answer = () => new Error('net'); a.send({ key: 'k', ev: 'own', ch: [id], text: 'x' }); await settle(); assert.equal(w.sent.length, 1);
  await go(a, w, 5000); assert.equal(w.sent.length, 1); await go(a, w, 11000); assert.equal(w.sent.length, 2); await go(a, w, 30000); assert.equal(w.sent.length, 2); assert.equal(a.about().channels[0].bad, 'offline');
  w.answer = () => ({ status: 200, body: '{"ok":true}' }); await go(a, w, 31000); assert.equal(w.sent.length, 3); assert.equal(a.about().channels[0].bad, ''); assert.equal(a.about().waiting, 0);
});
test('the wait that Telegram asks for is kept; a blocked bot is said and not asked again', async () => {
  const { a, w } = make(), id = await tg(a); w.answer = () => ({ status: 429, body: '{"ok":false,"parameters":{"retry_after":300}}' }); a.send({ key: 'k', ev: 'own', ch: [id], text: 'x' }); await settle(); await go(a, w, 200000); assert.equal(w.sent.length, 1);
  w.answer = () => ({ status: 403, body: '{"ok":false}' }); await go(a, w, 101000); assert.equal(w.sent.length, 2); assert.equal(a.about().channels[0].bad, 'blocked'); await go(a, w, 4e6); assert.equal(w.sent.length, 2);
});
test('a mistake in a rule does not become a flood: 60 an hour for one place', async () => {
  const { a, w } = make(), id = await tg(a); for (let i = 0; i < 200; i++) { a.send({ key: 'k' + i, ev: 'own', ch: [id], text: 'x' }); await go(a, w, 2000); } assert.equal(w.sent.length, 60); assert.ok(a.about().log.some((x) => x.why === 'tooMuch'));
});
test('tokens never reach the page, the log or an error', async () => {
  const lines = [], { a, w } = make(); a.log = (x) => lines.push(x); const id = await tg(a); w.answer = () => new Error('failed: https://api.telegram.org/bot' + TOK); a.send({ key: 'k', ev: 'own', ch: [id], text: 'x' }); await settle(); await a.test(id).catch((e) => lines.push(e.message, e.code, String(e.stack)));
  assert.ok(!(JSON.stringify(a.about()) + lines.join()).includes('AAE_')); assert.deepEqual(a.about().channels[0].show, { chat: '42' });
});
test('Telegram is found by the one-time code only', async () => {
  const { a, w } = make(); w.answer = (u) => ({ status: 200, body: JSON.stringify(u.endsWith('getWebhookInfo') ? { ok: true, result: { url: w.hook || '' } } : u.endsWith('getMe') ? { ok: true, result: { username: 'my_bot', first_name: 'My' } } : { ok: true, result: w.updates }) });
  const r = await a.tgStart(' ' + TOK + '\n'); assert.equal(r.link, `https://t.me/my_bot?start=${r.code}`); assert.match(r.code, /^[0-9a-f]{18}$/);
  w.updates = [{ update_id: 5, message: { chat: { id: 666, first_name: 'Stranger' }, text: '/start' } }, { update_id: 6, message: { chat: { id: 667 }, text: '/start wrong' } }]; assert.equal(await a.tgFind(), null); assert.equal(JSON.parse((await a.tgFind(), w.sent.at(-1)).body).offset, 7);
  w.updates = [{ update_id: 9, message: { chat: { id: -100123, title: 'Family' }, text: '/start@my_bot ' + r.code } }]; const f = await a.tgFind(); assert.equal(f.who, 'Family'); assert.equal(a.channels[0].f.chat, '-100123'); await code(() => a.tgFind(), 'again');
  await a.tgStart(TOK); w.t += 16 * 6e4; await code(() => a.tgFind(), 'again'); await code(() => a.tgStart('hello'), 'badToken');
  w.hook = 'https://x.org'; await code(() => a.tgStart(TOK), 'botBusy'); w.hook = ''; assert.equal((await a.tgStart(`Done! Use this token to access the HTTP API:\n${TOK}\nKeep your token secure`)).user, 'my_bot');
  w.answer = () => ({ status: 409, body: '{"ok":false}' }); await code(() => a.tgStart(TOK), 'botBusy');
});
test('the bot is set up through the API: within the limits of Telegram, in three languages, and never over the work of others', async () => {
  const { a, w } = make(), did = {}, state = { getMyDescription: { description: '' }, getMyCommands: [], getMyName: { name: 'x' }, getWebhookInfo: { url: '' }, getMe: { username: 'my_bot' }, getChat: { title: 'Family' } }; a.picture = () => Buffer.from([255, 216, 255, 1]);
  w.answer = (u) => { const m = u.split('/').pop(), b = w.sent.at(-1).body; if (m in state) return { status: 200, body: JSON.stringify({ ok: true, result: state[m] }) }; if (m === w.stop) return { status: 429, body: '{"ok":false}' }; (did[m] ||= []).push(Buffer.isBuffer(b) ? b : JSON.parse(b)); return { status: 200, body: '{"ok":true,"result":true}' }; };
  await code(() => a.tgSetup(), 'again'); await a.tgStart(TOK); let r = await a.tgSetup({ name: 'My alerts' }); assert.deepEqual(r, { used: false, done: { name: '', about: '', commands: '', picture: '' } }); assert.deepEqual(did.setMyName, [{ name: 'My alerts' }]);
  assert.deepEqual(did.setMyDescription.map((x) => x.language_code), ['', 'ru', 'tg']); for (const x of did.setMyDescription) assert.ok(x.description.length > 20 && x.description.length <= 512); for (const x of did.setMyShortDescription) assert.ok(x.short_description.length <= 120); for (const x of did.setMyCommands) assert.ok(x.commands[0].description.length <= 256);
  const p = did.setMyProfilePhoto[0], b = /boundary=(\S+)/.exec(w.sent.find((s) => s.url.endsWith('setMyProfilePhoto')).headers['Content-Type'])[1]; assert.ok(p.includes('{"type":"static","photo":"attach://file"}') && p.includes(Buffer.from([255, 216, 255, 1])) && p.toString('latin1').endsWith(`--${b}--\r\n`));
  const n = Object.values(did).flat().length; state.getMyDescription.description = 'My shop'; assert.equal((await a.tgSetup()).used, true); state.getMyDescription.description = ''; state.getMyCommands = [{ command: 'buy' }]; assert.equal((await a.tgSetup()).used, true); assert.equal(Object.values(did).flat().length, n, 'nothing was touched');
  w.stop = 'setMyName'; r = await a.tgSetup({ force: true }); assert.equal(r.done.name, 'busy'); assert.equal(r.done.picture, '', 'the rest goes on');
  await code(() => a.tgChat('1; x'), 'badChat'); const c = await a.tgChat(' -100500 '); assert.equal(c.who, 'Family'); assert.equal(a.channels[0].f.chat, '-100500'); assert.equal((await a.tgSetup({ id: c.id, force: true })).used, false); await code(() => a.tgSetup({ id: 'nope' }), 'again');
});
test('a group gets at most twenty messages a minute, as Telegram asks', async () => { const { a, w } = make(), id = await a.put({ kind: 'telegram', fields: { token: TOK, chat: '-100500' } }); for (let i = 0; i < 30; i++) a.send({ key: 'g' + i, ev: 'own', ch: [id], text: 'x' }); await settle(); for (let i = 0; i < 29; i++) await go(a, w, 2000); assert.ok(w.sent.length <= 20 && w.sent.length >= 14, String(w.sent.length)); });
test('an address on the own network needs a yes outside the page; http on the internet is refused', async () => {
  const { a, w } = make(), hook = (url) => a.put({ kind: 'webhook', name: 'x', fields: { url } });
  await code(() => hook('http://example.org/x'), 'plainHttp'); assert.deepEqual(w.asked, []);
  w.yes = false; for (const u of ['http://127.0.0.1:8080/x', 'http://192.168.1.5/x', 'https://[::1]/x', 'http://nas.local/x', 'http://localhost/x', 'http://169.254.169.254/latest', 'http://2130706433/x', 'http://[::ffff:10.0.0.1]/']) await code(() => hook(u), 'notAllowed'); assert.equal(w.asked.length, 8);
  w.names['rebind.example.org'] = '10.0.0.7'; await code(() => hook('https://rebind.example.org/x'), 'notAllowed');
  w.yes = true; const id = await hook('http://192.168.1.5:8080/x'); await a.test(id); assert.equal(w.sent.length, 1);
  w.names['later.example.org'] = '93.184.216.34'; const id2 = await hook('https://later.example.org/x'); w.names['later.example.org'] = '127.0.0.1'; await code(() => a.test(id2), 'notAllowed'); assert.equal(w.sent.length, 1, 'a name that turns to the own network later is not followed');
  for (const u of ['ftp://a.b/', 'javascript:alert(1)', 'https://u:p@example.org/', '//x', '']) await code(() => hook(u), 'badUrl');
});
test('a saved secret is not sent to a changed server', async () => {
  const { a } = make(), id = await a.put({ kind: 'gotify', name: 'G', fields: { server: 'https://push.example.org', token: 'Abcdefgh123' } });
  await code(() => a.put({ id, fields: { server: 'https://evil.example.net', token: '' } }), 'secretAgain'); await a.put({ id, name: 'New', fields: { server: 'https://push.example.org/', token: '' } }); assert.equal(a.channels[0].f.token, 'Abcdefgh123'); assert.equal(a.channels[0].name, 'New');
  await a.put({ id, fields: { server: 'https://other.example.org', token: 'Zbcdefgh123' } }); assert.equal(a.channels.length, 1);
  const m = await a.put({ kind: 'email', fields: { host: 'smtp.example.org', port: '587', user: 'me@example.org', pass: 'secret', to: '' } }); await code(() => a.put({ id: m, fields: { host: 'smtp.evil.org', port: '587', user: 'me@example.org', pass: '', to: 'me@example.org' } }), 'secretAgain');
});
test('fixed services are held to their own sites', async () => {
  const { a } = make(); for (const [kind, url] of [['discord', 'https://discord.com.evil.org/api/webhooks/1/a'], ['discord', 'https://evil.org/api/webhooks/1/a'], ['discord', 'https://discord.com/other'], ['slack', 'https://hooks.slack.com.evil.org/services/a'], ['slack', 'http://hooks.slack.com/services/a'], ['teams', 'https://webhook.office.com.evil.org/a'], ['teams', 'https://evil.org/x.webhook.office.com']]) await code(() => a.put({ kind, fields: { url } }), 'otherSite');
  for (const [kind, url] of [['discord', 'https://discord.com/api/webhooks/123/abc-DEF'], ['slack', 'https://hooks.slack.com/services/T0/B0/x'], ['teams', 'https://x.webhook.office.com/webhookb2/a']]) await a.put({ kind, fields: { url } });
  await code(() => a.put({ kind: '__proto__', fields: {} }), 'badKind'); await code(() => a.put({ kind: 'telegram', fields: { token: TOK + '/../x', chat: '1' } }), 'badToken'); await code(() => a.put({ kind: 'telegram', fields: { token: TOK, chat: '1&x=2' } }), 'badChat');
});
test('every place gets the text as plain data', () => {
  const m = { id: 'i1', event: 'own', title: '<b>T</b>', text: '@everyone <!channel> *x* "q"\n[a](http://b)', loud: true }, f = { telegram: { token: TOK, chat: '1' }, ntfy: { server: 'https://ntfy.sh', topic: 'abcdef', token: '' }, discord: { url: 'https://discord.com/x' }, slack: { url: 'https://hooks.slack.com/x' }, teams: { url: 'https://a.webhook.office.com/x' }, matrix: { server: 'https://m.org', room: '!a/b:m.org', token: 't' }, gotify: { server: 'https://g.org', token: 't' }, webhook: { url: 'https://w.org/x', secret: 's' } };
  for (const k of Object.keys(KINDS)) if (k !== 'email') { const r = KINDS[k].make(f[k], m, T0); JSON.parse(r.body); assert.ok(r.url.startsWith('https://')); }
  assert.deepEqual(JSON.parse(KINDS.discord.make(f.discord, m).body).allowed_mentions, { parse: [] }); assert.ok(!KINDS.slack.make(f.slack, m).body.includes('<!channel>')); assert.equal(JSON.parse(KINDS.telegram.make(f.telegram, m).body).parse_mode, undefined); assert.ok(KINDS.matrix.make(f.matrix, m).url.includes('%2F'));
  const h = KINDS.webhook.make(f.webhook, m, T0); assert.equal(h.headers['X-Ruznoma-Signature'], 'sha256=' + crypto.createHmac('sha256', 's').update(h.body).digest('hex'));
});
test('a damaged or hostile plan stops nothing', async () => {
  const { a, w } = make(), id = await tg(a); a.setPlan([null, 5, {}, { key: 'a' }, { key: 'x'.repeat(999), ev: 'own', ch: [id], text: 'a' }, { key: 'b', ev: 'OWN!', ch: [id], text: 'a' }, { key: 'c', ev: 'own', ch: 'x', text: 'a' }, { key: 'd', ev: 'own', ch: ['../x'], text: 'a' }, { key: 'e', ev: 'own', ch: [id], at: T0 + 1000, text: 'a\u0000\u202eb' }, ...Array(5000).fill({ key: 'f', ev: 'own', ch: [id], at: T0 + 1e12, text: 'far' })], { wrong: 5 }); assert.equal(a.plan.length, 1); await go(a, w); assert.equal(JSON.parse(w.sent[0].body).text, 'a  b');
  a.setPlan('x'); a.send(null); const b = make({ file: { channels: [{ id: 'zz' }, { id: 'abcdefabcdef', kind: 'constructor', f: {} }, null], sent: [1, ['a']], log: 5 } }); assert.deepEqual(b.a.about().channels, []);
});
test('a name that cannot be looked up counts as no internet, not as safe; a locked screen shows no private words', async () => {
  const { a, w } = make(), id = await a.put({ kind: 'webhook', fields: { url: 'https://x.example.org/a' } }); a.lookup = async () => { throw new Error('dns'); }; await code(() => a.test(id), 'offline'); assert.equal(w.sent.length, 0); await code(() => a.put({ kind: 'webhook', fields: { url: 'https://y.example.org/a' } }), 'offline');
  a.away(); a.setPlan([{ key: 'm', ev: 'morning', ch: ['desk'], at: T0 + 1000, short: 'Plan for the day', text: 'Doctor at 10:00' }]); await go(a, w); assert.deepEqual(w.told, ['Plan for the day']);
});
test('while locked: goes on when allowed, writes nothing, and can be ended', async () => {
  const { a, w } = make(), id = await tg(a); a.setPlan([{ key: 'k', ev: 'own', ch: [id], at: T0 + 5000, text: 'x' }], { wrong: { ch: [id], text: 'wrong password' } }); assert.equal(a.away(), true); const f = JSON.stringify(w.file); await go(a, w, 6000); assert.equal(w.sent.length, 1);
  a.emit('wrong'); a.emit('wrong'); a.emit('backup'); await go(a, w); await go(a, w); assert.equal(w.sent.length, 2, 'one of a kind in ten minutes'); assert.equal(JSON.stringify(w.file), f); a.end(); a.send({ key: 'z', ev: 'own', ch: [id], text: 'x' }); await go(a, w); assert.equal(w.sent.length, 2);
  const c = make(); await tg(c.a); c.a.setLocked(false); assert.equal(c.a.away(), false);
});
test('what was not delivered goes out after a restart, once; waking up does not wait', async () => {
  const { a, w } = make(), id = await tg(a); w.answer = () => new Error('net'); a.send({ key: 'k', ev: 'own', ch: [id], text: 'x' }); await settle(); a.save(); a.end();
  const b = make({ file: w.file }); b.w.t = w.t + 5000; b.w.answer = () => new Error('net'); await go(b.a, b.w, 0); assert.equal(b.w.sent.length, 1); await go(b.a, b.w, 4000); assert.equal(b.w.sent.length, 1);
  b.w.answer = () => ({ status: 200, body: '{"ok":true}' }); b.a.wake(); await go(b.a, b.w, 3100); assert.equal(b.w.sent.length, 2); assert.equal(b.w.file.queue.length, 0);
  const c = make({ file: b.w.file }); c.w.t = b.w.t; await go(c.a, c.w); assert.equal(c.w.sent.length, 0);
});
