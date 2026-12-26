# Contributing

## Without programming

Report wrong wording, a missing holiday or a news site in [Issues](https://github.com/oxbyte0/ruznoma/issues/new/choose). Reviews of the Tajik texts by native speakers are especially useful.

## Setup

Node.js 24. The page tests also need Python 3, Playwright and Google Chrome.

```
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start
npm test                # unit tests
npm run check           # all tests and an audit of dependencies
npm run test:hard       # for changes in storage, files, network or updates
npm run build           # packages, in dist/
```

## Where things are

| Path | Contents |
|---|---|
| `src/` | Main process: accounts, encryption, storage, network, alerts, updates |
| `web/` | The interface, plain scripts without a framework |
| `web/js/lang.js`, `web/js/words*.js` | Texts, as `English \| Русский \| Тоҷикӣ` |
| `web/js/topics.js` | Professions, topics, news sites |
| `web/js/holidays.js` | Public holidays |
| `src/channels.js` | Services for alerts |
| `online/` | Replacements for Node in the web version |
| `scripts/` | Build and release |
| `test/` | Unit tests, `pages/` for the interface, `hard/` for failures |

## Rules

- New texts exist in all three languages.
- Data from the page, a file or the internet is checked in the main process.
- A fixed bug gets a test that failed before.
- No new runtime dependency without a discussion in an issue first.
- Code in `src/` also runs in the web version. A new use of a Node module needs its counterpart in `online/`.

Releases: [docs/RELEASING.md](docs/RELEASING.md).
