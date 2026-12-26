'use strict';
/* "Start with the computer": a login item on Windows and Mac, a file in ~/.config/autostart on Linux. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const entry = () => path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'autostart', 'ruznoma.desktop');
// the rules of the desktop entry format for a path with spaces and special characters
const quote = (s) => '"' + s.replace(/(["`$\\])/g, '\\$1').replace(/\\/g, '\\\\').replace(/%/g, '%%') + '"';

// with no value it only tells whether it is on; a program run from its source folder is never added
const autostart = (app, on, log = () => {}) => {
  const change = typeof on === 'boolean' && app.isPackaged;
  try {
    if (process.platform === 'darwin') { if (change) app.setLoginItemSettings({ openAtLogin: on }); return app.getLoginItemSettings().openAtLogin; }
    if (process.platform === 'win32') {
      const o = { path: process.env.PORTABLE_EXECUTABLE_FILE || process.execPath, args: ['--hidden'] };
      if (change) app.setLoginItemSettings({ ...o, openAtLogin: on });
      return app.getLoginItemSettings(o).openAtLogin;
    }
    if (change && on) {
      fs.mkdirSync(path.dirname(entry()), { recursive: true });
      fs.writeFileSync(entry(), `[Desktop Entry]\nType=Application\nName=Ruznoma\nExec=${quote(process.env.APPIMAGE || process.execPath)} --hidden\nX-GNOME-Autostart-enabled=true\n`);
    } else if (change) fs.rmSync(entry(), { force: true });
    return fs.existsSync(entry());
  } catch (e) { log('autostart: ' + e.message); return false; }
};

module.exports = { autostart, quote };
