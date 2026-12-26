'use strict';
/* Puts a checked update in place, in the way that fits how this copy was installed. */
const { spawn, execFile } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');

// /Applications/Ruznoma.app from the path of the program inside it
const bundleOf = (exe) => /^(\/.+\.app)\/Contents\/MacOS\/[^/]+$/.exec(exe)?.[1] || '';

// which file of a release this copy came from; '' for a copy that runs from the source folder or was unpacked by hand
const kindOf = ({ packed, platform = process.platform, arch = process.arch, env = process.env, exe = process.execPath, exists = fs.existsSync }) => {
  if (!packed) return '';
  if (platform === 'win32') return exists(path.join(path.dirname(exe), 'Uninstall Ruznoma.exe')) ? 'win' : '';
  // a Mac runs a program from the download folder or a disk image out of a hidden copy, which cannot be replaced
  if (platform === 'darwin') return bundleOf(exe) && !/\/AppTranslocation\/|^\/Volumes\//.test(exe) ? (arch === 'arm64' ? 'macArm' : 'macIntel') : '';
  if (platform !== 'linux') return '';
  if (env.APPIMAGE) return 'appimage';
  return exe.startsWith('/opt/') && exists('/usr/bin/dpkg') && exists('/usr/bin/pkexec') ? 'deb' : '';
};

// The administrator's part works on its own copy and checks the sum itself, so the file cannot be swapped between the check and the installation.
const AS_ADMIN = 'set -e; d=$(mktemp -d); trap \'rm -rf "$d"\' EXIT; cp -- "$1" "$d/r.deb"; echo "$2  $d/r.deb" | sha512sum -c --status; dpkg -i "$d/r.deb"';

const swapAppImage = async (file, target) => {
  const tmp = path.join(path.dirname(target), `.${path.basename(target)}.new`);
  try {
    await fs.promises.copyFile(file, tmp);
    await fs.promises.chmod(tmp, 0o755);
    const h = await fs.promises.open(tmp, 'r+'); try { await h.sync(); } finally { await h.close(); }
    await fs.promises.rename(tmp, target);                 // the old file or the new one, never half of one
  } catch (e) { await fs.promises.rm(tmp, { force: true }); throw Object.assign(new Error('denied'), { code: ['EACCES', 'EPERM', 'EROFS'].includes(e.code) ? 'denied' : e.code || 'error' }); }
};

// On a Mac the program is a folder. The new one is unpacked beside it and looked at first; if anything fails, the old one goes back.
const swapBundle = async (file, target, run) => {
  const call = (cmd, args) => new Promise((resolve, reject) => { run(cmd, args, { timeout: 5 * 6e4 }, (e) => (e ? reject(Object.assign(new Error('install'), { code: 'install' })) : resolve())); });
  let dir = '';
  try {
    dir = await fs.promises.mkdtemp(path.join(path.dirname(target), '.ruznoma-'));
    const old = path.join(dir, 'old.app'), next = path.join(dir, 'new', path.basename(target));
    await call('/usr/bin/ditto', ['-x', '-k', file, path.join(dir, 'new')]);
    const made = (await fs.promises.readdir(path.join(dir, 'new'))).filter((f) => f.endsWith('.app')); if (made.length !== 1) throw Object.assign(new Error('install'), { code: 'install' });
    if (made[0] !== path.basename(target)) await fs.promises.rename(path.join(dir, 'new', made[0]), next);
    await call('/usr/bin/codesign', ['--verify', '--deep', '--strict', next]);
    await fs.promises.rename(target, old);
    try { await fs.promises.rename(next, target); } catch (e) { await fs.promises.rename(old, target); throw e; }
  } catch (e) { throw Object.assign(new Error('install'), { code: ['EACCES', 'EPERM', 'EROFS'].includes(e.code) ? 'denied' : 'install' }); } finally { if (dir) await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => {}); }
};

// leave(): ends the program; again(path): starts it again after it has ended
const installer = ({ leave, again, env = process.env, exe = process.execPath, start = spawn, run = execFile }) => async (kind, file, sha512) => {
  if (kind === 'appimage') { await swapAppImage(file, env.APPIMAGE); again(env.APPIMAGE); leave(); return; }
  if (kind === 'deb') {
    await new Promise((resolve, reject) => run('/usr/bin/pkexec', ['/bin/sh', '-c', AS_ADMIN, 'sh', file, sha512], { timeout: 10 * 6e4 }, (e) => (e ? reject(Object.assign(new Error('install'), { code: e.code === 126 || e.code === 127 ? 'denied' : 'install' })) : resolve())));
    again(process.execPath); leave(); return;
  }
  if (kind.startsWith('mac')) { await swapBundle(file, bundleOf(exe), run); again(exe); leave(); return; }
  // the installer of electron-builder: silent, waits for this program to end, keeps the folder, starts the new version
  const p = start(file, ['/S', '--updated', '--force-run'], { detached: true, stdio: 'ignore' });
  await new Promise((resolve, reject) => { p.once('spawn', resolve); p.once('error', (e) => reject(Object.assign(new Error('install'), { code: e.code === 'EACCES' ? 'denied' : 'install' }))); });
  p.unref(); leave();
};

module.exports = { kindOf, installer, bundleOf, swapAppImage, AS_ADMIN };
