'use strict';
/* The places a message can go to. Each one says which fields it needs, checks them, and makes one request.
   Addresses with a fixed owner (Telegram, Discord, Slack, Teams) are held to that owner's sites. */
const crypto = require('node:crypto');

const fail = (code, field) => Object.assign(new Error(code), { code, field });
const str = (x, n = 2000) => String(x ?? '').trim().slice(0, n);
const json = (o) => ({ headers: { 'Content-Type': 'application/json; charset=utf-8' }, body: JSON.stringify(o) });
const MAIL = /^[^\s@<>"',;:\\()[\]]{1,64}@[a-z0-9-]+(\.[a-z0-9-]+)+$/i;
const CHAT = /^-?\d{1,20}$|^@\w{5,32}$/;
const TOKEN = /^\d{5,20}:[\w-]{30,80}$/;

// an address on the internet, or on the person's own network when it is their own server
const address = (raw, field = 'url') => { let u; try { u = new URL(str(raw)); } catch { throw fail('badUrl', field); } if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || !u.hostname) throw fail('badUrl', field); u.hash = ''; return u; };
const owned = (raw, hosts, path) => { const u = address(raw); if (u.protocol !== 'https:' || u.port || !hosts.test(u.hostname) || !path.test(u.pathname)) throw fail('otherSite', 'url'); return u.href; };
const plain = (s, n) => { const a = [...s]; return a.length > n ? a.slice(0, n - 1).join('') + '…' : s; };
const base = (raw, field) => { const u = address(raw, field); u.search = ''; return u.href.replace(/\/+$/, ''); };

/* secret: never goes back to the page. make(f, m): the request for the message m = { title, text, loud, key }.
   said(body): what is wrong with an answer that has status 200 but reports a failure */
const KINDS = {
  telegram: {
    fields: { token: { secret: true }, chat: {} },
    check: (f) => { const token = str(f.token), chat = str(f.chat, 40); if (!TOKEN.test(token)) throw fail('badToken', 'token'); if (!CHAT.test(chat)) throw fail('badChat', 'chat'); return { token, chat }; },
    make: (f, m) => ({ url: `https://api.telegram.org/bot${f.token}/sendMessage`, ...json({ chat_id: f.chat, text: plain(m.title ? `${m.title}\n${m.text}` : m.text, 4000), disable_notification: !m.loud, link_preview_options: { is_disabled: true } }) }),
    said: (b) => (b?.ok === true ? '' : 'refused'), wait: (b) => +b?.parameters?.retry_after || 0,
  },
  ntfy: {
    fields: { server: {}, topic: { secret: true }, token: { secret: true, free: true } },
    check: (f) => { const topic = str(f.topic, 64), token = str(f.token, 200); if (!/^[\w-]{6,64}$/.test(topic)) throw fail('badTopic', 'topic'); if (token && !/^[\w-]+$/.test(token)) throw fail('badToken', 'token'); return { server: base(str(f.server) || 'https://ntfy.sh', 'server'), topic, token }; },
    make: (f, m) => { const r = json({ topic: f.topic, title: plain(m.title || 'Ruznoma', 200), message: plain(m.text, 3500), priority: m.loud ? 4 : 3 }); return { url: f.server + '/', ...r, headers: { ...r.headers, ...(f.token ? { Authorization: 'Bearer ' + f.token } : {}) } }; },
  },
  email: {
    fields: { host: {}, port: {}, user: {}, pass: { secret: true }, to: {} },
    check: (f) => {
      const host = str(f.host, 253).toLowerCase(), port = +f.port || 465, user = str(f.user, 200), pass = String(f.pass ?? '').slice(0, 500), to = str(f.to, 254) || user;
      if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host)) throw fail('badHost', 'host'); if (![465, 587].includes(port)) throw fail('badPort', 'port'); if (!MAIL.test(user)) throw fail('badMail', 'user'); if (!pass || /[\r\n\0]/.test(pass)) throw fail('noPass', 'pass'); if (!MAIL.test(to)) throw fail('badMail', 'to');
      return { host, port, user, pass, to };
    },
    letter: (f, m) => ({ host: f.host, port: f.port, user: f.user, pass: f.pass, from: f.user, to: f.to, subject: plain(m.title || m.text.split('\n')[0], 150), text: m.text }),
  },
  discord: { fields: { url: { secret: true } }, check: (f) => ({ url: owned(f.url, /^(discord|discordapp)\.com$/, /^\/api\/webhooks\/\d+\/[\w-]+$/) }), make: (f, m) => ({ url: f.url, ...json({ content: plain(m.title ? `**${m.title}**\n${m.text}` : m.text, 1900), allowed_mentions: { parse: [] }, flags: 4 | (m.loud ? 0 : 4096) }) }) },
  slack: { fields: { url: { secret: true } }, check: (f) => ({ url: owned(f.url, /^hooks\.slack(-gov)?\.com$/, /^\/(services|workflows|triggers)\//) }), make: (f, m) => ({ url: f.url, ...json({ text: plain(m.title ? `${m.title}\n${m.text}` : m.text, 3500).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) }) }) },
  teams: { fields: { url: { secret: true } }, check: (f) => ({ url: owned(f.url, /^[\w.-]+\.(webhook\.office\.com|logic\.azure\.com|api\.powerplatform\.com)$/, /^\/./) }), make: (f, m) => ({ url: f.url, ...json({ type: 'message', attachments: [{ contentType: 'application/vnd.microsoft.card.adaptive', content: { type: 'AdaptiveCard', version: '1.4', body: [...(m.title ? [{ type: 'TextBlock', weight: 'Bolder', text: m.title, wrap: true }] : []), { type: 'TextBlock', text: plain(m.text, 3500), wrap: true }] } }] }) }) },
  matrix: {
    fields: { server: {}, room: {}, token: { secret: true } },
    check: (f) => { const room = str(f.room, 255), token = str(f.token, 1000); if (!/^![^\s/]+$/.test(room)) throw fail('badRoom', 'room'); if (!/^[\w.~+/=-]{10,}$/.test(token)) throw fail('badToken', 'token'); return { server: base(f.server, 'server'), room, token }; },
    make: (f, m) => { const r = json({ msgtype: m.loud ? 'm.text' : 'm.notice', body: plain(m.title ? `${m.title}\n${m.text}` : m.text, 4000) }); return { method: 'PUT', url: `${f.server}/_matrix/client/v3/rooms/${encodeURIComponent(f.room)}/send/m.room.message/${encodeURIComponent(m.id)}`, ...r, headers: { ...r.headers, Authorization: 'Bearer ' + f.token } }; },
  },
  gotify: { fields: { server: {}, token: { secret: true } }, check: (f) => { const token = str(f.token, 100); if (!/^[\w.-]{8,}$/.test(token)) throw fail('badToken', 'token'); return { server: base(f.server, 'server'), token }; }, make: (f, m) => { const r = json({ title: plain(m.title || 'Ruznoma', 200), message: plain(m.text, 4000), priority: m.loud ? 7 : 4 }); return { url: f.server + '/message', ...r, headers: { ...r.headers, 'X-Gotify-Key': f.token } }; } },
  // any program of the person's own. With a secret the body is signed, so the receiver can tell that it comes from here
  webhook: {
    fields: { url: { secret: true }, secret: { secret: true, free: true } }, check: (f) => ({ url: address(f.url).href, secret: str(f.secret, 200) }),
    make: (f, m, now) => { const r = json({ from: 'ruznoma', id: m.id, event: m.event, title: m.title, text: m.text, important: !!m.loud, at: new Date(now).toISOString() }); return { url: f.url, ...r, headers: { ...r.headers, ...(f.secret ? { 'X-Ruznoma-Signature': 'sha256=' + crypto.createHmac('sha256', f.secret).update(r.body).digest('hex') } : {}) } }; },
  },
};

// where a channel sends to, for the question about the person's own network
const target = (kind, f) => { if (kind === 'email') return { host: f.host, open: false }; const u = new URL(KINDS[kind].make(f, { text: 'x', id: 'x' }, 0).url); return { host: u.hostname, open: u.protocol === 'http:' }; };

module.exports = { KINDS, TOKEN, CHAT, target, fail };
