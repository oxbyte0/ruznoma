'use strict';
/* Sends one letter through the person's own mail provider. Always encrypted: either from the first byte (port 465) or after
   STARTTLS (port 587); without encryption nothing is sent, and the server's certificate must be valid. */
const net = require('node:net');
const tls = require('node:tls');
const crypto = require('node:crypto');

const fail = (code) => Object.assign(new Error(code), { code });
const LIMIT = 100000;
const one = (s) => String(s).replace(/[\r\n\u0000]+/g, ' ').trim();                  // a line break here could add a header or a command
// a header with any letters, in pieces short enough for the standard
const word = (s) => { const out = []; let part = ''; for (const c of one(s)) { if (Buffer.byteLength(part + c) > 36) { out.push(part); part = ''; } part += c; } if (part) out.push(part); return out.map((x) => `=?UTF-8?B?${Buffer.from(x).toString('base64')}?=`).join('\r\n '); };
const letter = ({ from, to, subject, text, now = Date.now(), id = crypto.randomBytes(16).toString('hex') }) => [
  `From: Ruznoma <${from}>`, `To: <${to}>`, `Subject: ${word(subject)}`, `Date: ${new Date(now).toUTCString().replace('GMT', '+0000')}`, `Message-ID: <${id}@ruznoma>`,
  'MIME-Version: 1.0', 'Content-Type: text/plain; charset=utf-8', 'Content-Transfer-Encoding: base64', 'Auto-Submitted: auto-generated', '', Buffer.from(String(text)).toString('base64').replace(/.{76}/g, '$&\r\n'), ''].join('\r\n');

const send = ({ host, port, user, pass, from, to, subject, text, timeout = 20000, connect = net.connect, secure = tls.connect }) => new Promise((resolve, reject) => {
  let s = null, wait = null, held = '', over = false, all = 0;
  const end = (e) => { if (over) return; over = true; clearTimeout(t); s?.destroy(); if (e) reject(/^[a-z]/.test(e.code || '') ? e : fail(/^(ERR_TLS|ERR_SSL|CERT|DEPTH|SELF|UNABLE|HOSTNAME)/.test(e.code || '') ? 'tls' : 'offline')); else resolve(); };
  const t = setTimeout(() => end(fail('offline')), timeout);
  const read = (c) => {
    held += c; all += c.length; if (all > LIMIT) return end(fail('offline'));
    const lines = held.split('\r\n'), last = lines.findIndex((l) => /^\d{3}( |$)/.test(l)); if (last < 0) return undefined;
    held = lines.slice(last + 1).join('\r\n'); const w = wait; wait = null; w?.({ code: +lines[last].slice(0, 3), text: lines.slice(0, last + 1).join('\n') }); return undefined;
  };
  const listen = () => { s.setEncoding('utf8'); s.on('data', read); s.on('error', end); s.on('close', () => end(fail('offline'))); };
  const answer = () => new Promise((r) => { wait = r; });
  const say = async (line, ok, why) => { const a = answer(); s.write(line + '\r\n'); const r = await a; if (!ok.includes(r.code)) throw fail(why || (r.code >= 500 ? 'refused' : 'busy')); return r; };
  const go = async () => {
    const direct = port === 465, hello = 'EHLO ruznoma';
    if (direct) { s = secure({ host, port, servername: host, minVersion: 'TLSv1.2' }); listen(); } else { s = connect({ host, port }); listen(); }
    if ((await answer()).code !== 220) throw fail('offline');
    let e = await say(hello, [250]);
    if (!direct) {
      if (!/^250[ -]STARTTLS/im.test(e.text)) throw fail('noTls');
      await say('STARTTLS', [220]);
      if (held) throw fail('tls');                                    // text sent before the encryption began does not count
      const raw = s; raw.removeAllListeners(); s = secure({ socket: raw, servername: host, minVersion: 'TLSv1.2' });
      raw.on('error', end);
      await new Promise((r, no) => { s.once('secureConnect', r); s.once('error', no); }); listen();
      e = await say(hello, [250]);
    }
    if (/^250[ -]AUTH[ =].*\bPLAIN\b/im.test(e.text)) await say('AUTH PLAIN ' + Buffer.from(`\0${user}\0${pass}`).toString('base64'), [235], 'login');
    else { await say('AUTH LOGIN', [334], 'login'); await say(Buffer.from(user).toString('base64'), [334], 'login'); await say(Buffer.from(pass).toString('base64'), [235], 'login'); }
    await say(`MAIL FROM:<${from}>`, [250]); await say(`RCPT TO:<${to}>`, [250, 251], 'address'); await say('DATA', [354]);
    await say(letter({ from, to, subject, text }) + '\r\n.', [250]);
    s.write('QUIT\r\n'); end();
  };
  go().catch(end);
});

module.exports = { send, letter };
