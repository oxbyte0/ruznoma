'use strict';
/* npm run donate -- https://...: sets the address behind "Support the project" in the program, on GitHub and in the README. */
const fs = require('node:fs'), path = require('node:path'), at = (f) => path.join(__dirname, '..', f);
let u; try { u = new URL(process.argv[2]); if (u.protocol !== 'https:' || u.username) throw 0; } catch { console.error('Give an address that starts with https://'); process.exit(1); }
const j = JSON.parse(fs.readFileSync(at('package.json'), 'utf8')); j.donate = u.href; fs.writeFileSync(at('package.json'), JSON.stringify(j, null, 2) + '\n');
fs.writeFileSync(at('.github/FUNDING.yml'), `custom: [${JSON.stringify(u.href)}]\n`);
const r = fs.readFileSync(at('README.md'), 'utf8'), line = `<!-- donate --><p align="center"><a href="${u.href.replace(/"/g, '%22')}"><b>Support the project</b></a></p>`; fs.writeFileSync(at('README.md'), r.replace(/<!-- donate -->.*/, () => line));
console.log('Done. Commit package.json, README.md and .github/FUNDING.yml.');
