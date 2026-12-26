'use strict';
/* npm run build -- [linux] [win] [mac]: runs the tests, then makes the packages in dist/. The code goes in as it is, so anyone can
   compare a package with the source. */
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const path = require('node:path');
const { build, Platform, Arch } = require('electron-builder');

// the uninstaller is taken out of the finished installer by reading it, so Wine is not needed to build on Linux
if (process.platform === 'linux') require('app-builder-lib/out/util/macosVersion').isMacOsCatalina = () => true;

const root = path.join(__dirname, '..');
const run = (...a) => execFileSync(process.execPath, a, { cwd: root, stdio: 'inherit' });
const local = process.env.ELECTRON_ZIPS;                             // a folder with Electron archives, for building offline
const LICENSES = [{ from: 'LICENSE', to: 'licenses/Ruznoma-MIT.txt' }, { from: 'web/fonts/OFL.txt', to: 'licenses/Amiri-Quran-OFL.txt' }, { from: 'web/fonts/OFL-Onest.txt', to: 'licenses/Onest-OFL.txt' }, { from: 'docs/THIRD-PARTY.txt', to: 'licenses/THIRD-PARTY.txt' }];
const out = path.join(root, 'dist');
// switches in the program file: it cannot run as plain Node, ignores NODE_OPTIONS and --inspect, and loads only the packed code
const fuses = { runAsNode: false, enableNodeOptionsEnvironmentVariable: false, enableNodeCliInspectArguments: false, enableCookieEncryption: true, onlyLoadAppFromAsar: true, enableEmbeddedAsarIntegrityValidation: true };
const MODERN = require('../package.json').devDependencies.electron;      // the newest one; Dependabot raises it

const TEST_FILES = fs.readdirSync(path.join(root, 'test')).filter((f) => f.endsWith('.test.js')).map((f) => 'test/' + f);

// a new config object every call: electron-builder edits these arrays in place, so each target needs its own
const common = (projectDir) => ({
  appId: 'tj.ruznoma.desktop', productName: 'Ruznoma', copyright: 'Ruznoma contributors', directories: { output: out, buildResources: path.join(projectDir, 'build') },
  files: ['src/**', 'web/**', 'build/icon.png', 'build/icon.ico', 'build/bot.jpg', 'build/tray.png', 'build/tray@2x.png', 'build/trayTemplate.png', 'build/trayTemplate@2x.png', 'package.json'], extraFiles: LICENSES.map((x) => ({ ...x })),
  electronLanguages: ['en-US', 'ru'], npmRebuild: false,
  afterPack: ({ appOutDir }) => fs.promises.rm(path.join(appOutDir, 'resources', 'default_app.asar'), { force: true }),   // Electron's own welcome page
  publish: null, compression: 'maximum',
  // without a paid Apple certificate the program is signed "ad hoc": Macs with Apple chips start nothing that has no signature at all
  mac: { icon: 'build/icon.png', category: 'public.app-category.productivity', identity: process.platform === 'darwin' ? '-' : null, hardenedRuntime: false, gatekeeperAssess: false, extendInfo: { NSHumanReadableCopyright: 'Ruznoma contributors, MIT' } },
  dmg: { title: 'Ruznoma', sign: false },
  win: { icon: 'build/icon.ico', signAndEditExecutable: true },
  nsis: { oneClick: false, perMachine: false, allowToChangeInstallationDirectory: true, deleteAppDataOnUninstall: false, installerLanguages: ['en_US', 'ru_RU'], uninstallDisplayName: 'Ruznoma', include: 'build/installer.nsh' },
  linux: { category: 'Office', icon: 'build/icons', synopsis: 'Daily planner', maintainer: 'Ruznoma contributors <noreply@ruznoma.invalid>', desktop: { entry: { Name: 'Ruznoma', 'Name[ru]': 'Рузнома', 'Name[tg]': 'Рӯзнома' } }, syncDesktopName: true },
  ...(local ? { electronDist: path.resolve(local) } : {}),
});
const JOBS = (pd) => ({
  linux: () => ({ targets: Platform.LINUX.createTarget(['AppImage', 'deb'], Arch.x64), config: { ...common(pd), electronVersion: MODERN, electronFuses: { ...fuses }, artifactName: 'Ruznoma-linux.${ext}' } }),
  win: () => ({ targets: Platform.WINDOWS.createTarget('nsis', Arch.x64), config: { ...common(pd), electronVersion: MODERN, electronFuses: { ...fuses }, artifactName: 'Ruznoma-windows-10-11.${ext}' } }),
  // The cookie switch would make the Mac ask for its keychain at every start, and Ruznoma uses no cookies. A disk image can only be made on a Mac.
  ...Object.fromEntries([['macApple', Arch.arm64, 'apple'], ['macIntel', Arch.x64, 'intel']].map(([k, arch, name]) => [k, () => ({ targets: Platform.MAC.createTarget(process.platform === 'darwin' ? ['zip', 'dmg'] : ['zip'], arch), config: { ...common(pd), electronVersion: MODERN, electronFuses: { ...fuses, enableCookieEncryption: false, resetAdHocDarwinSignature: process.platform === 'darwin' }, artifactName: `Ruznoma-mac-${name}.\${ext}` } })])),
});

(async () => {
  run('--test', ...TEST_FILES);
  const projectDir = root;
  const jobs = JOBS(projectDir);
  const want = process.argv.slice(2).flatMap((x) => (x === 'mac' ? ['macApple', 'macIntel'] : [x]));
  for (const k of want.length ? want : process.platform === 'darwin' ? ['macApple', 'macIntel'] : ['linux', 'win']) console.log(await build({ ...jobs[k](), projectDir, publish: 'never' }));
})().catch((e) => { console.error(e); process.exit(1); });
