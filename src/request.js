'use strict';
/* One HTTPS request through the browser engine, so it follows the computer's proxy and certificate settings. */
const dns = require('node:dns');
const { net, session } = require('electron');

let own = null;
// a session of its own: no cookies, nothing shared with the page
const box = () => {
  if (own) return own;
  own = session.fromPartition('loader', { cache: false });
  own.setPermissionRequestHandler((_w, _p, ok) => ok(false));
  return own;
};

const flat = (h) => Object.fromEntries(Object.entries(h).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v[0] : v]));
// into: a stream; the body goes there instead of into memory, and the time limit counts from the last piece
const request = (url, headers, { timeout, maxBytes, method = 'GET', body = null, into = null, onPiece = null }) => new Promise((resolve, reject) => {
  let done = false;
  let t = 0;
  let file = null;
  const r = net.request({ url, method, session: box(), redirect: 'manual', useSessionCookies: false, credentials: 'omit' });
  const end = (f, x) => { if (done) return; done = true; clearTimeout(t); if (f === reject) file?.destroy(); f(x); };
  const stop = (why) => { end(reject, new Error(why)); try { r.abort(); } catch { /* already over */ } };
  const clock = () => { clearTimeout(t); t = setTimeout(() => stop('no answer in time'), timeout); };
  clock();
  for (const k in headers) r.setHeader(k, headers[k]);
  r.on('redirect', (status, _m, location, h) => { end(resolve, { status, headers: { ...flat(h), location }, body: '' }); try { r.abort(); } catch { /* already over */ } });
  r.on('error', (e) => end(reject, e));
  r.on('response', (a) => {
    const parts = [];
    let n = 0;
    file = into && a.statusCode >= 200 && a.statusCode < 300 ? into(a.statusCode, flat(a.headers)) : null;
    file?.on('error', (e) => { end(reject, e); try { r.abort(); } catch { /* already over */ } });
    a.on('data', (c) => {
      n += c.length;
      if (n > maxBytes) { stop('answer too large'); return; }
      if (done) return;
      if (!file) { parts.push(c); return; }
      clock(); file.write(c); onPiece?.(n);
    });
    a.on('error', (e) => end(reject, e));
    a.on('aborted', () => end(reject, new Error('connection cut')));
    a.on('end', () => { const ok = () => end(resolve, { status: a.statusCode, headers: flat(a.headers), body: Buffer.concat(parts), bytes: n }); if (file) file.end(ok); else ok(); });
  });
  if (body !== null) r.write(body);
  r.end();
});

// where a site's name leads; behind a proxy the proxy finds that out, and this computer often cannot
const lookup = async (host) => ((await box().resolveProxy(`https://${host}/`)) === 'DIRECT' ? dns.promises.lookup(host, { all: true }) : [{ address: '1.1.1.1' }]);

module.exports = { request, lookup };
