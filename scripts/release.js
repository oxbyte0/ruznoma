'use strict';
/* Everything around a release.

     npm run release:setup             once: makes the key that signs updates, and connects the project to its GitHub repository
     npm run release -- patch          tests, raises the version (patch, minor, major or 2.3.4), commits, tags and pushes
     node scripts/release.js sign DIR  in the release job: makes update.json and SHA256SUMS.txt for the files in DIR

   After the push GitHub builds the files, signs the list and publishes them; every installed copy finds the new version by itself. */
const { execFileSync, spawnSync } = require('node:child_process');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { FILES, REPO, VERSION, newer, open, seal, sumOf } = require('../src/update');

const root = path.join(__dirname, '..'), pkgFile = path.join(root, 'package.json');
const pkg = () => JSON.parse(fs.readFileSync(pkgFile, 'utf8'));
const put = (j) => fs.writeFileSync(pkgFile, JSON.stringify(j, null, 2) + '\n');
const stop = (m) => { console.error('\n' + m + '\n'); process.exit(1); };
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
const quiet = (f) => { try { return f(); } catch { return ''; } };
const repoOf = (url) => { const m = /github\.com[/:]([^/]+\/[^/]+?)(?:\.git)?\/?$/.exec(url || ''); return m && REPO.test(m[1]) ? m[1] : ''; };
const remote = () => repoOf(quiet(() => git('config', '--get', 'remote.origin.url')));
const keyOf = (text) => crypto.createPrivateKey({ key: Buffer.from(String(text).trim(), 'base64'), format: 'der', type: 'pkcs8' });
const publicOf = (k) => crypto.createPublicKey(k).export({ type: 'spki', format: 'der' }).toString('base64');

const setup = () => {
  const repo = remote(); if (!repo) stop('This folder has no GitHub repository yet. Make an empty one on github.com, then:\n  git remote add origin https://github.com/NAME/ruznoma.git\n  npm run release:setup');
  const j = pkg(), file = path.join(os.homedir(), '.ruznoma-update-key'); let k = null;
  if (fs.existsSync(file)) { k = keyOf(fs.readFileSync(file, 'utf8')); if (j.update.key && publicOf(k) !== j.update.key) stop(`The key in ${file} is not the one this project uses. Installed copies accept only the first one.\nPut the right key there, or empty "update.key" in package.json to start with a new one: copies that are already installed then have to be updated by hand once.`); }
  else if (j.update.key) stop(`This project already has a key, but ${file} is missing. Copy it from where you keep it.\nWithout it, installed copies cannot be updated: a new key needs a new installation by hand.`);
  if (!k) { k = crypto.generateKeyPairSync('ed25519').privateKey; fs.writeFileSync(file, k.export({ type: 'pkcs8', format: 'der' }).toString('base64') + '\n', { mode: 0o600, flag: 'wx' }); console.log('A new signing key was made: ' + file); }
  j.update = { repo, key: publicOf(k) }; j.homepage = 'https://github.com/' + repo; j.repository = { type: 'git', url: `git+https://github.com/${repo}.git` }; j.bugs = { url: `https://github.com/${repo}/issues` }; put(j);
  const read = path.join(root, 'README.md'); if (fs.existsSync(read)) fs.writeFileSync(read, fs.readFileSync(read, 'utf8').replace(/^<!-- After publishing.*\n/m, '').replaceAll('OWNER/REPO', repo));
  const gh = spawnSync('gh', ['secret', 'set', 'UPDATE_KEY', '--repo', repo], { input: fs.readFileSync(file, 'utf8').trim(), encoding: 'utf8' });
  console.log(gh.status === 0 ? `The key was saved as the secret UPDATE_KEY in ${repo}.` : `One step by hand: open https://github.com/${repo}/settings/secrets/actions/new\n  Name: UPDATE_KEY\n  Secret: the text in ${file}`);
  console.log('\nKeep a copy of the key file in a safe place, for example in the password tab of Ruznoma. Never put it into the project.\nThen: git commit -am "Set up updates", and npm run release -- ' + j.version + ' for the first version');
};

const next = (v, how) => { if (VERSION.test(how)) return how; const [a, b, c] = v.split('.').map(Number); return { patch: `${a}.${b}.${c + 1}`, minor: `${a}.${b + 1}.0`, major: `${a + 1}.0.0` }[how] || ''; };
const release = (how) => {
  const j = pkg(), v = next(j.version, how || ''); if (!v) stop('Say what kind of release it is: npm run release -- patch | minor | major | 2.3.4');
  if (v !== j.version && !newer(v, j.version)) stop(`${v} is not newer than ${j.version}. Installed copies take only a newer version.`);
  if (!j.update.key || !j.update.repo) stop('Run this first, once: npm run release:setup');
  if (!quiet(() => JSON.parse(fs.readFileSync(path.join(root, 'web/data/quran-tr.json'), 'utf8')))?.about?.en?.version) stop('The translations of the Quran have to be the newest ones from QuranEnc.com, unchanged and with their version. Run this first: npm run quran');
  if (git('status', '--porcelain')) stop('There are changes that are not committed. Commit them first.');
  if (quiet(() => git('rev-parse', '-q', '--verify', `refs/tags/v${v}`))) stop(`The tag v${v} exists already.`);
  if (remote() !== j.update.repo) stop(`The repository of this folder is ${remote() || 'not set'}, but updates come from ${j.update.repo}. Run npm run release:setup.`);
  console.log('Running the tests…');
  if (spawnSync(process.execPath, ['--test', '--test-reporter=dot', 'test/*.test.js'], { cwd: root, stdio: 'inherit' }).status !== 0) stop('A test failed, so nothing was released. Look closer with: npm test');
  j.version = v; put(j);
  const lock = path.join(root, 'package-lock.json'), l = JSON.parse(fs.readFileSync(lock, 'utf8')); l.version = v; l.packages[''].version = v; fs.writeFileSync(lock, JSON.stringify(l, null, 2) + '\n');
  const last = quiet(() => git('describe', '--tags', '--abbrev=0')), notes = git('log', '--no-merges', '--format=- %s', ...(last ? [`${last}..HEAD`] : ['-30'])), log = path.join(root, 'CHANGELOG.md'), old = fs.existsSync(log) ? fs.readFileSync(log, 'utf8') : '# Changes\n';
  fs.writeFileSync(log, old.replace(/^# Changes\n/, `# Changes\n\n## ${v}, ${new Date().toISOString().slice(0, 10)}\n\n${notes || '- Small fixes'}\n`));
  git('add', 'CHANGELOG.md', 'package.json', 'package-lock.json'); git('commit', '-m', `Release ${v}`); git('tag', '-a', `v${v}`, '-m', `Ruznoma ${v}`); execFileSync('git', ['push', '--follow-tags', 'origin', 'HEAD'], { cwd: root, stdio: 'inherit' });
  console.log(`\nGitHub is building ${v} now: https://github.com/${j.update.repo}/actions`);
};

const notesOf = (v) => { const t = quiet(() => fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8')), i = t.indexOf(`## ${v}, `); if (i < 0) return ''; const s = t.slice(t.indexOf('\n', i) + 1), e = s.search(/^## /m); return (e < 0 ? s : s.slice(0, e)).trim().slice(0, 4000); };
const sign = async (dir, { key = process.env.UPDATE_KEY, info = pkg() } = {}) => {
  const plain = !key && !info.update.key;                        // a project without a key yet: checksums only, and its copies do not look for updates
  if (!key && !plain) throw new Error('The secret UPDATE_KEY is missing. Run npm run release:setup on your computer.');
  const k = plain ? null : keyOf(key); if (k && publicOf(k) !== info.update.key) throw new Error('UPDATE_KEY does not belong to the key in package.json, so installed copies would refuse this version.');
  const files = {}; for (const [n, f] of Object.entries(FILES)) { const p = path.join(dir, f); if (!fs.existsSync(p)) throw new Error(f + ' is missing'); files[n] = { size: fs.statSync(p).size, sha512: await sumOf(p) }; }
  if (k) { const text = seal({ v: 1, version: info.version, made: new Date().toISOString(), ...(/^- .*\burgent\b/im.test(notesOf(info.version)) ? { urgent: true } : {}), notes: notesOf(info.version), files }, k);
    open(text, info.update.key);                                   // read back the way an installed copy will read it
    fs.writeFileSync(path.join(dir, 'update.json'), text); }
  fs.writeFileSync(path.join(dir, 'notes.md'), notesOf(info.version) || `Ruznoma ${info.version}`);
  const images = fs.readdirSync(dir).filter((f) => /^Ruznoma-mac-\w+\.dmg$/.test(f)), sums = [...Object.values(FILES), ...images, ...(fs.existsSync(path.join(dir, 'sbom.cdx.json')) ? ['sbom.cdx.json'] : []), ...(k ? ['update.json'] : [])].map((f) => `${crypto.createHash('sha256').update(fs.readFileSync(path.join(dir, f))).digest('hex')}  ${f}`); fs.writeFileSync(path.join(dir, 'SHA256SUMS.txt'), sums.join('\n') + '\n');
  return files;
};

module.exports = { next, repoOf, sign, publicOf };
if (require.main === module) {
  const [what, x] = process.argv.slice(2);
  if (what === 'setup') setup(); else if (what === 'sign') sign(path.resolve(x || 'dist')).then(() => console.log('signed'), (e) => stop(e.message)); else release(what);
}
