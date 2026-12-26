# How to help

You need Node.js 24. For the page tests also Python 3, Playwright and Google Chrome.

```
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start          # runs the program from this folder
npm run check      # all tests and the check of packages; run it before you send a change
```

**A text is wrong or sounds odd.** Texts are in `web/js/lang.js`, `words.js`, `words-more.js`, `words-alerts.js` and `words-notes.js`, in the form `English | Русский | Тоҷикӣ`. Tajik texts that nobody has checked yet are listed in [docs/TRANSLATIONS-TO-CHECK.md](docs/TRANSLATIONS-TO-CHECK.md).

**A new place for alerts.** Add it to `KINDS` in `src/channels.js`: the fields it needs, a check for them, and the request it makes. Add its name and a short help text as `ch_…` and `cx_…` in `web/js/words-alerts.js`. The form, saving, encryption, repeated tries and limits come by themselves.

**A new alert.** Add it to `EV` in `web/js/alerts.js` with its options, and to `upcoming` for something at a set time, or call `ALERTS.happen` at the moment it happens.

**A news site.** One line in `SOURCES` in `web/js/topics.js`.

## Rules

- No library in the running program without a strong reason. Electron is the only one.
- What comes from the page, a file or the internet is checked in the main process, field by field.
- Every fixed bug gets a test that failed before.
- A new text exists in all three languages and says plainly what happens.
- `npm run test:hard` before a change in `src/storage.js`, `src/files.js`, `src/request.js` or `src/update.js`.
