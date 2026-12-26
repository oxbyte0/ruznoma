'use strict';
/* What may stand in the log: no web addresses, no folder or user names, no quoted words. */
const os = require('node:os');
const names = () => { const h = os.homedir(); let u = ''; try { u = os.userInfo().username; } catch { /* no name to hide */ } return [h, h.replace(/\\/g, '/'), encodeURI(h.replace(/\\/g, '/'))].filter((x) => x.length > 3).sort((a, b) => b.length - a.length).map((x) => [x, '~']).concat(u.length > 2 && u !== 'root' ? [[u, '<user>']] : []); };
const tidy = (text, hide = names()) => {
  let s = String(text).slice(0, 6000); for (const [x, y] of hide) s = s.split(x).join(y);
  return s.replace(/\b(?:https?|wss?|ftp):\/\/[^\s'"<>)]+/gi, '<address>').replace(/(["'`])(?:(?!\1)[^\n]){1,400}\1/g, '<text>').replace(/[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+/g, '<mail>').replace(/\s+/g, ' ').slice(0, 2000);
};
module.exports = { tidy };
