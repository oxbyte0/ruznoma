# State

A new session starts here. Decisions with reasons are in `docs/PLAN.md`.

## Commands

| Command | What it does |
|---|---|
| `npm test` | unit tests |
| `npm run test:pages` | the page in Chrome, all suites (Python 3, Playwright, Chrome) |
| `npm run check` | both, then a dependency audit |
| `npm run release:setup`, `npm run release -- patch` | signing key once; a release |
| `npm run build:web`, `python3 test/online.py` | the web version in `dist/web`; its test |
| `npm run test:hard`, `test/hard/full.sh` | kills, big data, network; a full disk (as root) |
| `npm run quran`, `npm run donate -- <address>` | newest translations; the donation button |
| `npm run build` | tests, then the packages in `dist/`. `ELECTRON_ZIPS=<folder>` builds offline |
| `node scripts/similar.js` | makes `web/data/similar.json` again after a change of the Quran text |

## Decisions that are easy to undo by mistake

- `src/storage.js`, `flush()`: with nothing to write it must not set `busy`. Before this was fixed, nothing was saved after "Delete all my data" until the next start.
- `days.prayed` stays a list of yes and no, so older versions can read it. How and when stands beside it in `days.plog`: `t` in time, `l` late, `m` made up, `x` not prayed, `n` not required, `u` time not known.
- Progress is counted from the items each time. Only the day of a reached milestone is saved.
- A backup is the account's own encrypted files. It opens with the password the account had at that moment, or with its recovery key.
- The packed program refuses switches for debugging. The end-to-end test therefore runs the code from its folder in the plain engine.

- `src/update.js` keeps the signed list, not its own notes, in `state.json`, and checks the signature at each reading.
- `STORE.all()` gives frozen items that are shared until the list changes. Make a copy before changing one.
- Commits carry the name of the GitHub account and nobody else's.
- `src/` runs in the web version too, through `online/`. A new use of `fs`, `crypto` or `path` there needs its counterpart in `online/`.
- In `web/js/md.js` a pattern must not contain `\s*` at the start of a line with the flag `m`: it runs over empty lines and gets slow. The fuzz test shows it.

## Open

- The project is at github.com/oxbyte0/ruznoma. `npm run release:setup` is still to be run by the owner: it makes the signing key.
- A change of the packages is tried on all systems by a pull request, or on a branch `build/…`, without publishing.
- Installers are not signed and were never started on a real Windows computer.
- The update on Windows and Debian, and real accounts of the alert services, were not tried.
- Tajik texts to be checked by a native speaker: `docs/TRANSLATIONS-TO-CHECK.md`.
- Someone who knows the Quran by heart should check 100 of the pairs that carry a `~` in `web/data/similar.json`.
