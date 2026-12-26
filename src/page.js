'use strict';
/* Serves the page's own files as app://ruznoma/..., with the rules on what the page may load. */
const fs = require('node:fs');
const path = require('node:path');

const TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8', json: 'application/json; charset=utf-8', txt: 'text/plain; charset=utf-8', png: 'image/png', woff2: 'font/woff2', svg: 'image/svg+xml' };
const rules = (hash) => ["default-src 'none'", `script-src 'self' ${hash}`, "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob:", "font-src 'self'", "connect-src 'self' https://speed.cloudflare.com", 'media-src blob: https://download.quranicaudio.com', "form-action 'none'", "base-uri 'none'", "frame-ancestors 'none'"].join('; ');

// gives the file for an address, or null when it is not one of the page's files
const find = (root, url) => {
  let u;
  try { u = new URL(url); } catch { return null; }
  if (u.protocol !== 'app:' || u.host !== 'ruznoma') return null;
  let name;
  try { name = decodeURIComponent(u.pathname); } catch { return null; }
  const file = path.resolve(root, '.' + (name === '/' ? '/index.html' : name));
  const type = TYPES[path.extname(file).slice(1)];
  return type && !name.includes('\0') && file.startsWith(path.resolve(root) + path.sep) ? { file, type } : null;
};

const page = (protocol, root) => {
  // the page has one inline script, which sets the theme before the first paint; it is allowed by its fingerprint
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${require('node:crypto').createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
  const answer = async (url) => {
    const f = find(root, url);
    let body = null;
    if (f) try { body = await fs.promises.readFile(f.file); } catch { body = null; }
    const headers = { 'Content-Type': f && body ? f.type : 'text/plain', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Content-Security-Policy': rules(inline), 'Cache-Control': 'no-cache' };
    return { status: body ? 200 : 404, headers, body: body || Buffer.from('') };
  };
  protocol.handle('app', async (r) => { const a = await answer(r.url); return new Response(a.body, { status: a.status, headers: a.headers }); });
};

module.exports = { page, find, rules };
