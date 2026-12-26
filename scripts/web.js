'use strict';
/* npm run build:web: the web version as a folder of plain files for any static host with https, for example GitHub Pages. */
const fs = require('node:fs'), path = require('node:path'), { createHash } = require('node:crypto'), esbuild = require('esbuild');
const { rules } = require('../src/page'), { version, donate } = require('../package.json');
const root = path.join(__dirname, '..'), out = path.join(root, 'dist', 'web'), online = (f) => path.join(root, 'online', f), read = (f) => fs.readFileSync(f, 'utf8');
const ALIAS = { fs: 'fs.js', path: 'path.js', crypto: 'crypto.js', net: 'net.js', dns: 'net.js' };
const node = { name: 'node', setup(b) { b.onResolve({ filter: /^(node:)?(fs|path|crypto|net|dns)$/ }, (a) => ({ path: online(ALIAS[a.path.replace('node:', '')]) })); } };
(async () => {
  fs.rmSync(out, { recursive: true, force: true }); fs.cpSync(path.join(root, 'web'), out, { recursive: true });
  const { metafile } = await esbuild.build({ entryPoints: [online('worker.js')], bundle: true, minify: true, format: 'iife', target: 'es2023', outfile: path.join(out, 'worker.js'), plugins: [node], define: { __VERSION__: JSON.stringify(version), __DONATE__: JSON.stringify(/^https:\/\//.test(donate) ? donate : ''), __dirname: '"/ruznoma"', global: 'globalThis' }, inject: [online('globals.js')], legalComments: 'none', metafile: true });
  const parts = [...new Set(Object.keys(metafile.inputs).map((f) => /node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(f)?.[1]).filter(Boolean))].sort();
  fs.writeFileSync(path.join(out, 'licences.txt'), [`Ruznoma\n${read(path.join(root, 'LICENSE'))}`, ...parts.map((p) => { const d = path.join(root, 'node_modules', p), f = fs.readdirSync(d).find((x) => /^licen[cs]e/i.test(x)); return `${p}\n${read(path.join(d, f))}`; })].join('\n\n----\n\n'));
  // a static host sends no headers, so the rules on what a page may load stand in the pages themselves
  for (const [from, to] of [['index.html', 'app.html'], ['gate.html', 'gate.html']]) {
    const s = read(path.join(root, 'web', from)), hash = [...s.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => `'sha256-${createHash('sha256').update(m[1]).digest('base64')}'`).join(' ');
    fs.writeFileSync(path.join(out, to), s.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="${rules(hash).replace(/; frame-ancestors[^;]*/, '')}">\n<meta name="referrer" content="no-referrer">\n<script src="bridge.js"></script>`));
  }
  for (const f of ['shell.js', 'shell.css', 'bridge.js']) fs.copyFileSync(online(f), path.join(out, f)); fs.copyFileSync(online('shell.html'), path.join(out, 'index.html')); fs.copyFileSync(path.join(root, 'build', 'icon.png'), path.join(out, 'icon.png')); fs.writeFileSync(path.join(out, '.nojekyll'), '');
  fs.writeFileSync(path.join(out, 'manifest.json'), JSON.stringify({ name: 'Ruznoma', short_name: 'Ruznoma', start_url: './', display: 'standalone', background_color: '#ebeef6', theme_color: '#2443a8', icons: [{ src: 'icon.png', sizes: '512x512', type: 'image/png', purpose: 'any' }] }));
  const list = fs.readdirSync(out, { recursive: true }).map((f) => f.split(path.sep).join('/')).filter((f) => fs.statSync(path.join(out, f)).isFile() && f !== '.nojekyll').sort(), h = createHash('sha256'); for (const f of list) h.update(f).update(fs.readFileSync(path.join(out, f)));
  fs.writeFileSync(path.join(out, 'sw.js'), read(online('sw.js')).replace('__STAMP__', h.digest('hex').slice(0, 16)).replace('__LIST__', JSON.stringify(list)));
  console.log(`dist/web: ${list.length + 1} files, ${Math.round(list.reduce((a, f) => a + fs.statSync(path.join(out, f)).size, 0) / 1024)} KB`);
})().catch((e) => { console.error(e); process.exit(1); });
