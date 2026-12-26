'use strict';
/* Moving passwords in and out. The file is read here and never reaches the page.
   In: Ruznoma's own encrypted file, Bitwarden (JSON, CSV), 1Password, KeePass, Chrome, Edge, Firefox and other CSV files.
   Out: an encrypted file with its own password, or plain CSV after a warning. */
const C = require('./crypto');

const fail = (code) => Object.assign(new Error(code), { code });

// CSV with quotes, commas and line breaks inside quotes; the separator is found from the first line
const csv = (text) => {
  const s = String(text).replace(/^\ufeff/, ''), head = s.slice(0, s.search(/[\r\n]|$/)), sep = [',', ';', '\t'].sort((a, b) => head.split(b).length - head.split(a).length)[0];
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"' && !cell) q = true; else if (c === sep) { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && s[i + 1] === '\n') i++; row.push(cell); if (row.some(Boolean)) rows.push(row); row = []; cell = ''; } else cell += c;
  }
  row.push(cell); if (row.some(Boolean)) rows.push(row);
  return rows;
};
const HEAD = {
  title: ['name', 'title', 'account'], url: ['url', 'login_uri', 'website', 'web site', 'urls', 'uri'], user: ['username', 'login_username', 'user name', 'login name', 'user', 'email', 'login'],
  password: ['password', 'login_password'], notes: ['notes', 'note', 'comments', 'extra', 'notesplain'], otp: ['totp', 'login_totp', 'otpauth', 'otp', 'one-time password'], folder: ['folder', 'group', 'grouping', 'tags', 'vault'],
};
const fromCsv = (text) => {
  const [h, ...rows] = csv(text); if (!h) throw fail('badFile');
  const names = h.map((x) => x.trim().toLowerCase()), at = Object.fromEntries(Object.entries(HEAD).map(([k, l]) => [k, l.map((n) => names.indexOf(n)).find((i) => i >= 0) ?? -1]));
  if (at.password < 0 || (at.user < 0 && at.url < 0)) throw fail('badFile');
  const type = names.indexOf('type');
  return rows.slice(0, 5000).map((r) => { const g = (k) => (at[k] >= 0 ? r[at[k]] || '' : ''), note = type >= 0 && r[type] === 'note'; return { kind: note ? 'note' : 'login', title: g('title'), url: g('url').split(',')[0], user: g('user'), password: g('password'), notes: g('notes'), otp: g('otp'), folder: g('folder').split('/').pop() }; }).filter((x) => x.title || x.url || x.user || x.password || x.notes);
};
const fromBitwarden = (j) => {
  if (j.encrypted) throw fail('otherLocked');
  const folders = Object.fromEntries((Array.isArray(j.folders) ? j.folders : []).filter(Boolean).map((f) => [f.id, f.name]));
  if (!Array.isArray(j.items)) throw fail('badFile');
  return j.items.slice(0, 5000).filter((x) => x && typeof x === 'object').map((x) => {
    const o = { title: x.name, notes: x.notes || '', fav: !!x.favorite, folder: folders[x.folderId] || '', extra: (Array.isArray(x.fields) ? x.fields : []).filter(Boolean).map((f) => ({ name: f.name || '', value: String(f.value ?? ''), hidden: f.type === 1 })) };
    if (x.type === 1) return { ...o, kind: 'login', user: x.login?.username || '', password: x.login?.password || '', otp: x.login?.totp || '', url: x.login?.uris?.[0]?.uri || '' };
    if (x.type === 3) return { ...o, kind: 'card', holder: x.card?.cardholderName || '', number: x.card?.number || '', cvv: x.card?.code || '', expiry: [x.card?.expMonth, x.card?.expYear].filter(Boolean).join('/') };
    if (x.type === 4) { const i = x.identity || {}; return { ...o, kind: 'identity', full: [i.firstName, i.middleName, i.lastName].filter(Boolean).join(' '), email: i.email || '', phone: i.phone || '', address: [i.address1, i.address2, i.city, i.state, i.postalCode, i.country].filter(Boolean).join(', '), document: i.passportNumber || i.licenseNumber || i.ssn || '' }; }
    if (x.type === 5) return { ...o, kind: 'key', secret: x.sshKey?.privateKey || '' };
    return { ...o, kind: 'note' };
  });
};

const OWN = 'ruznoma-vault';
const pack = async (items, password, cost = C.COST) => { const salt = C.random(32), k = await C.stretch(password, salt, cost), box = C.seal(k, JSON.stringify(items), OWN).toString('base64'); C.wipe(k); return JSON.stringify({ type: OWN, v: 1, kdf: { ...cost, salt: salt.toString('base64') }, box }); };
const unpack = async (j, password) => { const k = await C.stretch(password || '', Buffer.from(j.kdf.salt, 'base64'), j.kdf); try { const l = JSON.parse(C.unseal(k, j.box, OWN)); if (!Array.isArray(l)) throw 0; return l; } catch { throw fail('wrong'); } finally { C.wipe(k); } };

// text of a file -> items. Throws needPassword for our own encrypted file until a password is given.
const read = async (text, password) => {
  const t = String(text).trim();
  if (t.startsWith('{')) {
    let j; try { j = JSON.parse(t); } catch { throw fail('badFile'); }
    if (j.type === OWN && typeof j.kdf?.salt === 'string' && typeof j.box === 'string') { if (!password) throw fail('needPassword'); return unpack(j, password); }
    if (Array.isArray(j.items) || j.encrypted) return fromBitwarden(j);
    throw fail('badFile');
  }
  return fromCsv(t);
};
// a cell that starts like a formula would run in a spreadsheet, so it gets an apostrophe there; passwords stay exact
const cell = (x, exact) => { let s = String(x ?? ''); if (!exact && /^[=+@\t\r-]/.test(s)) s = "'" + s; return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
const toCsv = (items) => ['name,url,username,password,notes,totp,folder,type', ...items.map((x) => [cell(x.title), cell(x.url), cell(x.user || x.holder || x.full || x.ssid), cell(x.password || x.number || x.secret || x.document, true), cell([x.notes, x.expiry && 'expiry: ' + x.expiry, x.cvv && 'cvv: ' + x.cvv, x.pin && 'pin: ' + x.pin, x.address && 'address: ' + x.address, x.email, x.phone, ...(x.extra || []).map((e) => e.name + ': ' + e.value)].filter(Boolean).join('\n')), cell(x.otp, true), cell(x.folder), x.kind === 'login' ? 'login' : 'note'].join(','))].join('\r\n') + '\r\n';

module.exports = { read, pack, toCsv, csv };
