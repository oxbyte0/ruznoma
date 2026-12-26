# Testing

This is the project's own testing. There has been no independent audit.

## With every change

| Check | Covers |
|---|---|
| Unit tests on Windows and Linux; on macOS weekly and for each release | Storage, encryption, accounts, updates, alerts, import |
| Page tests in Chrome | Every tab, forms, three languages, screen sizes, hostile data |
| Fuzzing | Everything that reads foreign data, with a new seed each run |
| Hard tests | The program killed while saving, large accounts, a broken network |
| CodeQL, OpenSSF Scorecard | Code and project settings |
| Package trial, when packages change | The installed program checks itself on each system |

Run them with `npm run check` and `npm run test:hard`.

## Serious problems found and fixed before 0.1.0

| Severity | Problem | Test |
|---|---|---|
| Critical | A change made between two writes was not saved | `storage.test.js` |
| High | "Delete all my data" left the daily copies | `audit.test.js` |
| High | After "Delete all my data", nothing was saved until a restart | `storage.test.js` |
| High | A hostile `robots.txt` froze the program | `audit.test.js` |
| High | Without an account, items were stored in plain text | `session.test.js` |
| High | A saved focus record could place markup in the page | `test/pages/hostile.py` |
| High | Another program could make the updater install its own file | `update.test.js` |

## Not tested

- The package for Intel Macs. It is built, but only the Apple chip version is started before a release.
- Real accounts of the alert services. Local stand-ins were used.
- An update of an installed copy on Windows, macOS and Debian. The AppImage update was run from start to end.
- The similar verses that carry a `~` in `web/data/similar.json` were found by a program and have not been reviewed by a person.
- The Tajik wording has not had a full review by a native speaker.
