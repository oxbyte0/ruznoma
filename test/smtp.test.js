'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const net = require('node:net');
const { Duplex } = require('node:stream');
const { send, letter } = require('../src/smtp');

// a small mail server; "secure" in the test stands for the encryption, so the talk itself can be looked at
const server = (o = {}) => new Promise((ok) => {
  const seen = [], s = net.createServer((c) => { let data = false, auth = 0; const say = (x) => c.write(x + '\r\n'); say('220 hi'); let held = ''; c.on('error', () => {}); c.on('data', (b) => { held += b; for (let i; (i = held.indexOf('\r\n')) >= 0;) { const l = held.slice(0, i); held = held.slice(i + 2); seen.push(l); if (data) { if (l === '.') { data = false; say('250 ok'); } continue; } if (auth) { say(auth === 1 ? '334 x' : '235 ok'); auth = auth === 1 ? 2 : 0; continue; } const w = l.split(' ')[0]; if (w === 'EHLO') say(o.ehlo || '250-me\r\n250-STARTTLS\r\n250 AUTH PLAIN LOGIN'); else if (w === 'STARTTLS') say('220 go' + (o.inject ? '\r\n250 injected' : '')); else if (w === 'AUTH') { if (l === 'AUTH LOGIN') { auth = 1; say('334 u'); } else say(o.auth || '235 ok'); } else if (w === 'RCPT') say(o.rcpt || '250 ok'); else if (w === 'DATA') { data = true; say('354 go'); } else say('250 ok'); } }); });
  s.listen(0, '127.0.0.1', () => ok({ s, seen, port: s.address().port }));
});
const over = ({ socket, port }) => { if (!socket) { const c = net.connect(port, '127.0.0.1'); return c; } const d = new Duplex({ read() {}, write(b, _e, f) { socket.write(b, f); }, destroy(e, f) { socket.destroy(); f(e); } }); socket.on('data', (b) => d.push(b)); socket.on('close', () => d.destroy()); setImmediate(() => d.emit('secureConnect')); return d; };
const M = { host: '127.0.0.1', user: 'me@example.org', pass: 'p', from: 'me@example.org', to: 'you@example.org', subject: 'Салом', text: 'Матн\n.\nend', timeout: 2000, secure: over };
const code = (p, c) => assert.rejects(p, (e) => { assert.equal(e.code, c); return true; });

test('a letter goes out after STARTTLS, with the password only after it', async () => {
  const { s, seen, port } = await server(); await send({ ...M, port, connect: () => net.connect(port, '127.0.0.1') }); s.close();
  assert.ok(seen.indexOf('STARTTLS') < seen.findIndex((l) => l.startsWith('AUTH'))); assert.ok(seen.includes('RCPT TO:<you@example.org>')); const body = seen.slice(seen.indexOf('') + 1, seen.indexOf('.')).join(''); assert.equal(Buffer.from(body, 'base64').toString(), 'Матн\n.\nend');
});
test('without encryption nothing is sent', async () => { const { s, seen, port } = await server({ ehlo: '250 me' }); await code(send({ ...M, port, connect: () => net.connect(port, '127.0.0.1') }), 'noTls'); s.close(); assert.ok(!seen.some((l) => l.startsWith('AUTH'))); });
test('words slipped in before the encryption stop the talk', async () => { const { s, seen, port } = await server({ inject: true }); await code(send({ ...M, port, connect: () => net.connect(port, '127.0.0.1') }), 'tls'); s.close(); assert.ok(!seen.some((l) => l.startsWith('AUTH'))); });
test('a wrong password and a refused address are told apart', async () => { for (const [o, c] of [[{ auth: '535 no' }, 'login'], [{ rcpt: '550 no' }, 'address']]) { const { s, port } = await server(o); await code(send({ ...M, port, connect: () => net.connect(port, '127.0.0.1') }), c); s.close(); } });
test('an invalid certificate is refused, before the password', async (t) => {
  const { execFileSync } = require('node:child_process'), os = require('node:os'), fs = require('node:fs'), path = require('node:path'), tls = require('node:tls'), d = fs.mkdtempSync(path.join(os.tmpdir(), 'ce-')); try { execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:P-256', '-nodes', '-subj', '/CN=localhost', '-keyout', d + '/k', '-out', d + '/c', '-days', '2'], { stdio: 'ignore' }); } catch { return t.skip('no openssl'); }
  let got = ''; const s = tls.createServer({ key: fs.readFileSync(d + '/k'), cert: fs.readFileSync(d + '/c') }, (c) => { c.on('error', () => {}); c.on('data', (b) => { got += b; }); c.write('220 hi\r\n'); }); s.on('tlsClientError', () => {}); await new Promise((r) => { s.listen(0, '127.0.0.1', r); });
  await code(send({ ...M, host: 'localhost', port: 465, secure: (o) => tls.connect({ ...o, host: '127.0.0.1', port: s.address().port }) }), 'tls'); s.close(); assert.equal(got, ''); return undefined;
});
test('a line break in a subject cannot add a header', () => { const t = letter({ from: 'a@b.c', to: 'd@e.f', subject: 'x\r\nBcc: evil@x.y ' + 'ж'.repeat(200), text: 't' }), head = t.split('\r\n\r\n')[0]; assert.ok(!/^Bcc/m.test(head)); for (const l of head.split('\r\n')) assert.ok(l.length < 80, l); });
