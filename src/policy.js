'use strict';
/* Rules that an administrator sets for a computer. The file lies where only an administrator can write, and the main process
   keeps to it, so neither the page nor a setting of the person can go around it.

     Windows  C:\Program Files\Ruznoma\policy.json
     Linux    /etc/ruznoma/policy.json
     Mac      /Library/Application Support/Ruznoma/policy.json

   A file that cannot be read or holds a mistake does not mean "no rules": the strict ones count until it is repaired. */
const fs = require('node:fs');
const path = require('node:path');

const PLACES = ['telegram', 'ntfy', 'email', 'discord', 'slack', 'teams', 'matrix', 'gotify', 'webhook'];
const FREE = { updates: true, alerts: PLACES, alertHosts: null, localNetwork: true, alertsWhileLocked: true, lockMinutes: 0, vaultMinutes: 0, plainExport: true, passwordExport: true, ownFeeds: true, guest: true };
const STRICT = { ...FREE, alerts: [], localNetwork: false, alertsWhileLocked: false, lockMinutes: 5, vaultMinutes: 1, plainExport: false, passwordExport: false, ownFeeds: false };
const yes = (x) => typeof x === 'boolean', minutes = (x) => Number.isInteger(x) && x >= 0 && x <= 240;
const HOST = /^(\*\.)?[a-z0-9-]+(\.[a-z0-9-]+)*$/;
const CHECK = {
  updates: yes, localNetwork: yes, alertsWhileLocked: yes, plainExport: yes, passwordExport: yes, ownFeeds: yes, guest: yes, lockMinutes: minutes, vaultMinutes: minutes,
  alerts: (x) => Array.isArray(x) && x.every((k) => PLACES.includes(k)), alertHosts: (x) => x === null || (Array.isArray(x) && x.length <= 200 && x.every((h) => typeof h === 'string' && HOST.test(h))),
};

const whereIs = (platform = process.platform, env = process.env) => (platform === 'win32' ? path.win32.join(env.ProgramW6432 || env.ProgramFiles || 'C:\\Program Files', 'Ruznoma', 'policy.json') : platform === 'darwin' ? '/Library/Application Support/Ruznoma/policy.json' : '/etc/ruznoma/policy.json');

// gives { rules, managed, bad }. On Linux and Mac the file has to belong to the administrator, or anybody could set rules for others
const read = ({ file = whereIs(), owner = 0, platform = process.platform } = {}) => {
  let text;
  try {
    const s = fs.statSync(file, { throwIfNoEntry: false }); if (!s) return { rules: { ...FREE }, managed: false, bad: '' };
    if (s.size > 100000) throw new Error('too large');
    if (platform !== 'win32' && (s.uid !== owner || s.mode & 0o022)) return { rules: { ...FREE }, managed: false, bad: 'the file does not belong to the administrator alone, so it was left out' };
    text = fs.readFileSync(file, 'utf8');
  } catch (e) { return { rules: { ...STRICT }, managed: true, bad: 'cannot be read: ' + (e.code || e.message) }; }
  let j; try { j = JSON.parse(text.replace(/^\ufeff/, '')); } catch { return { rules: { ...STRICT }, managed: true, bad: 'is not JSON' }; }
  if (!j || typeof j !== 'object' || Array.isArray(j)) return { rules: { ...STRICT }, managed: true, bad: 'is not a list of rules' };
  const wrong = Object.keys(j).filter((k) => k !== '$comment' && !(Object.hasOwn(CHECK, k) && CHECK[k](j[k])));
  if (wrong.length) return { rules: { ...STRICT }, managed: true, bad: 'unknown or wrong: ' + wrong.join(', ').slice(0, 200) };
  const { $comment: _c, ...own } = j; return { rules: { ...FREE, ...own }, managed: true, bad: '' };
};
const hostFits = (host, list) => !list || list.some((h) => (h.startsWith('*.') ? host.endsWith(h.slice(1)) : host === h));

module.exports = { read, whereIs, hostFits, FREE, STRICT, PLACES };
