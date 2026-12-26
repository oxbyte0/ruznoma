'use strict';
/* node test/hard/crash.js [times]: a program that writes all the time is killed at random moments (kill -9). Everything it was told
   to be on the disk has to be there afterwards, and the file has to open every time. */
const { fork } = require('node:child_process'), fs = require('node:fs'), os = require('node:os'), path = require('node:path'), { Session } = require('../../src/session');
const PW = 'yellow tractor 58 minaret', cost = { N: 1024, r: 8, p: 1 }, out = { clip: { read: () => '', write() {} }, idle: () => 0, changed() {}, notify() {}, loader: () => ({ close() {} }), alerts: {} };
const open = async (home, id) => { const s = new Session(home, { cost, outside: out }); if (id) await s.gate().signIn(id, PW); else await s.gate().create({ name: 'Sam', password: PW }); return s; };
if (process.send) (async () => {
  const [, , home, id] = process.argv, s = await open(home, id); let n = s.items()['lists/tasks/n']?.n || 0; process.send({ ready: n });
  for (;;) { n++; const w = [s.set('lists/tasks/n', { t: 'n', n }), s.set('lists/notes/x', { t: 'x', b: 'z'.repeat((n * 997) % 200000) })]; if (n % 7 === 0) await s.passwords().save({ title: 'p' + n, password: 'x' }); if (n % 11 === 0) await s.noteActions().filePut(Buffer.from('file ' + n)); await Promise.all(w); process.send({ n }); }
})(); else (async () => {
  const times = +process.argv[2] || 60, home = fs.mkdtempSync(path.join(os.tmpdir(), 'crash-')), first = await open(home), id = first.accounts.need().id; await first.end(); let said = 0, states = {}, writes = 0;
  for (let i = 0; i < times; i++) {
    const c = fork(__filename, [home, id], { stdio: 'inherit' }); await new Promise((ok) => { c.on('message', (m) => { if (m.n) { said = m.n; writes++; } if (m.ready !== undefined) setTimeout(() => c.kill('SIGKILL'), 5 + Math.random() * 250); }); c.on('exit', ok); });
    const s = await open(home, id), n = s.items()['lists/tasks/n']?.n || 0; states[s.state] = (states[s.state] || 0) + 1; if (n < said) { console.error(`lost: told ${said}, found ${n}`); process.exit(1); } if (s.state !== 'good') { console.error('state ' + s.state); process.exit(1); } s.passwords().list(); for (const f of s.files.list()) await s.files.get(f); await s.end();
  }
  fs.rmSync(home, { recursive: true }); console.log(`killed ${times} times during ${writes} writes: nothing lost, ${JSON.stringify(states)}`);
})().catch((e) => { console.error(e); process.exit(1); });
