# Audit

Scope: the desktop program (`src/`) and the page code it runs (`web/`). Each finding was shown by a test on the unchanged code, then fixed, then the test was run again. The latest findings come first. `SECURITY.md` describes the limits of the design.

## Notes, web version, hard tests (25 December 2026, night)

Method: fuzzing of everything that reads foreign data (ten groups, up to 8,000 rounds each with four seeds); the program killed 80 times while writing; a full disk; a server that stalls, cuts, lies and floods, against the program's own request code in the real engine; an account with 25,000 items; screens with 17,000 items on a processor slowed down six times. `FUZZ_SEED=… FUZZ=1` repeats a case.

| ID | Severity | Where | What could happen | Proof |
|---|---|---|---|---|
| Z1 | medium | `src/files.js` | On a full disk half a file stayed behind and took the last free space, so nothing could be saved any more | `test/hard/full.sh` |
| Z2 | medium | `src/accounts.js` | An `account.json` that was readable but not whole stopped the sign-in, although a good copy lay beside it | fuzz, "damaged account folders" |
| Z3 | medium | `web/js/md.js` | A note with 60,000 brackets or empty lines froze the page for up to 4 seconds. Found before release | fuzz, "texts of notes" |
| Z4 | low | `src/transfer.js` | One empty entry in a password file of another program stopped the whole import | fuzz, "files of password managers" |
| Z5 | low | `src/fetcher.js` | Addresses such as `https://../` passed the first check. The look-up of the name stopped them | fuzz, "addresses" |
| Z6 | low | `src/alerts.js` | One damaged entry in a plan threw away the whole plan | fuzz, "planned alerts" |
| Z7 | low | `src/alerts.js` | Alerts that waited for the network were lost when the program ended | `alerts.test.js`, last test |

Checked without a finding: 80 kills during 2,905 writes with nothing lost; a zip bomb, an endless answer, 20,000 headers, broken chunks and 300 requests at once; an update over a connection that broke three times; a swapped update; hostile text in notes, in the exported website and in imported folders; 24,000 random calls to the account, the passwords, the notes and the alerts from a page that was taken over; nothing readable in the storage of the browser.

The packages: the Debian package passed its self-test. Under Wine the installer refused Windows 7 and 8.1 with the message and code 10. On "Windows 10" it opened, but Wine cannot answer its question whether the program is running, so it did not finish there, and the engine does not run under this Wine.

The unit tests run on Windows, macOS and Linux on GitHub with each change, and the maintainer has tried the program on real computers. Not checked here: the services themselves. No test can show that a program has no mistakes. These show that the known ways to break it do not work any more.

## Alerts, updates, speed (25 December 2026, evening)

Method: the main process and the new page code read line by line from each outside input to the disk, network and screen; ESLint with the security, no-unsanitized and regexp rules; Electronegativity 1.x for Electron settings; actionlint and zizmor for the workflows; `npm audit`; a profile of the page with 5,000 tasks and 10,000 entries.

| ID | Severity | Where | What could happen | Proof |
|---|---|---|---|---|
| U1 | high | `src/update.js`, state file | A program of the same user could name its own file in `state.json` and have it installed, on Debian with administrator rights. Found before release | `update.test.js`, "a state file written by another program" |
| N1 | medium | `src/main.js`, question about the own network | The words of the question came from the page, so a taken-over page could have changed what a person agrees to. Found before release | the words are fixed in the main process |
| N2 | medium | `src/alerts.js`, `near` | A name that could not be looked up counted as safe. Found before release | `alerts.test.js`, "a name that cannot be looked up" |
| N3 | medium | `src/alerts.js`, locked account | The text of an alert, such as an appointment, appeared on a locked screen. Found before release | the same test |
| L1 | medium | build tools | Known problems in `tar`, `minimatch` and `semver` below electron-builder | replaced by fixed versions; `npm audit` finds 0 |
| L2 | low | `src/tidy.js` | A very long log text cost up to 0.4 s, because the patterns are tried at each place | input is cut first; 81 ms at worst |

| Speed | Before | After | Change |
|---|---|---|---|
| Open Money | 445 ms | 70 ms | settings are put together only after a change, not at each of thousands of questions |
| Open Tasks | 438 ms | 186 ms | lists are kept until something in them changes |
| Open Today | 510 ms | 260 ms | both |
| Plan of alerts for a week | 428 ms | 11 ms | open tasks and each day are looked up once |
| Memory of the page | 36 MB | 16 MB | the same |

Checked without a finding: hostile names, texts and answers in alerts; addresses inside the own network in eight spellings; swapped, cut, older and wrongly signed updates; a redirect to other sites; line breaks in mail headers; text slipped in before STARTTLS; a self-signed mail certificate; mass sending by a wrong rule. Time offsets after the change were compared with the old way at 18,432 moments in six zones, summer time included, without a difference.

Run for real: a packaged AppImage found a new version on a stand-in for GitHub, checked and downloaded it, installed it at the next start and came up as the new version within two seconds. The Telegram connection was driven in the real program against a stand-in for Telegram, also while locked.

Not run: a real Telegram, mail or other service; the update on Windows and Debian; the workflows on GitHub.

## Backups, learning, progress (25 December 2026)

| ID | Severity | Where | What could happen | Proof |
|---|---|---|---|---|
| X1 | high | `src/storage.js`, flush | A flush with nothing to write left the writer marked as busy. After "Delete all my data" nothing was saved until the next start | `storage.test.js`, last test; also the full run in `test/app.py` |
| X2 | medium | `src/main.js` | The packed program accepted `--remote-debugging-port`, so another program of the same user could drive the window | the packed program ends with code 2 |
| X3 | medium | `web/js/main.js`, backup | The only backup was a readable file, and nobody was told | `backup.test.js`; encrypted is the default, the readable file asks first |
| X4 | medium | `src/main.js`, log | Messages of the system could carry the user's folder and name into the log | `backup.test.js`, last test but one |
| X5 | medium | prayer log | A tick had no time, so any share "in time" would have been invented | `growth.py`, old ticks |
| X6 | low | `docs/THIRD-PARTY.txt` | Latin letters for verses came from a site that allows only non-commercial use | replaced by own rules, `hifz.test.js` |

Checked without a finding: 6000 random messages to the account, the passwords and the sign-in, and 3000 to the store; 40 kills while writing, with no confirmed change lost; 3000 damaged backups; hostile learning and progress records.

## December 2026: guest view, categories, news by profession

| ID | Severity | Where | What could happen | Proof |
|---|---|---|---|---|
| W1 | high | `src/session.js` | Without an account the items lay on the disk in plain text | `session.test.js`; now nothing is saved without an account, and old plain files are encrypted and moved |
| W2 | medium | `src/fetcher.js` | Downloaded news and rates showed the interests of a person in plain files, also next to an account | `session.test.js`, search through all bytes on the disk |
| W3 | medium | `src/fetcher.js` | The log named the sites that were asked | the log now holds the state without the address |

## Accounts, passwords, focus

| ID | Severity | Where | What could happen | Proof |
|---|---|---|---|---|
| V1 | high | `web/js/store.js`, focus-log shape | Hostile text in a saved focus record (`prof`, `want`, `at`, `q`) reached a word-key lookup and could place markup in the statistics view | hostile-data suite; the record is now whitelisted field by field |
| V2 | high | `src/vault.js`, import | The duplicate check compared an uncleaned password, so a leading or trailing space hid a duplicate | vault test; now compares the cleaned secret text |
| V3 | medium | `src/fetcher.js`, leaked-password check | A HIBP range answer would have been cached to disk under the hash of its URL, revealing which prefixes were queried | audit test; the check now uses a no-cache, no-log source |
| V4 | medium | `web/js/money.js`, quick entry | The quick "45 lunch" entry read the wrong form element and refused every input | functional suite, money |
| V5 | medium | `web/js/views.js`, planning | Automatic day-planning was never called after the page rewrite, so the day was left unplanned | functional suite; `auto()` restored to the render path |
| V6 | low | `web/css/app.css`, segmented control | The selected tab in dark mode fell below the contrast floor | contrast check, both themes |
| V7 | low | `web/js/focus.js`, count-up timer | A count-up block counted time the computer spent asleep | functional suite, focus |

Checked without a finding: the page receives one secret at a time; the gate and account forms against script and foreign input; the account keys never leave the main process; locking wipes the keys from memory; damaged account, vault, deck and card records on load; every form field rejects invisible, direction-changing, Braille and over-long input; prototype-pollution through saved keys and settings (`__proto__`, `constructor`); a hostile backup file cannot write outside its place; a model's own study card made to slow the page.

## First audit

| ID | Severity | Where | What could happen | Proof |
|---|---|---|---|---|
| S1 | critical | `src/storage.js`, flush | A change made in the instant between two writes was never written to the disk | `storage.test.js`, 8 tests stopped |
| A1 | high | `src/storage.js`, wipe | "Delete all my data" left 14 daily copies on the disk | `audit.test.js` A1 |
| A3 | high | `src/fetcher.js`, robots rules | A hostile robots.txt froze the whole program for over two minutes | A3, 136 s before, under 1 ms after |
| F1 | medium | `src/fetcher.js`, tidy | Answers that arrived together lost their cache notes, so sites were asked again at every update | `fetcher.test.js`, last test |
| A2 | medium | `src/storage.js`, load | Data came back from an old copy, or was lost, without a word | A2 |
| A4 | medium | `src/fetcher.js`, decode | Feeds in windows-1251 showed unreadable letters | A4 |
| A5 | medium | `web/js/auto.js`, jobs | One empty entry in an answer lost the whole list of jobs | run with `[null, 5]` |
| P1 | medium | `src/main.js` | The engine contacted Google for a spelling dictionary at each start | seen in the traffic of the running program |
| P2 | low | `web/js/store.js` | A corrected bank rate for the same day was ignored | end-to-end run |

Checked without a finding: script and markup in feeds, jobs and posts; entity bombs in XML; addresses inside the home or office network, also after a redirect; file paths in requests for the page and in saving; the page reaching Node, other sites or a new window; a damaged data file; a crash of the page; loss of the connection; a second start.

## Open

- The end-to-end test drives the same code from its folder in the plain engine, because the packed program refuses the switch it needs. The packed program itself is started and looked at.
- The packages are not signed. Compare the checksum in `SHA256SUMS.txt` after downloading.
- Key derivation uses scrypt. Argon2id would be stronger against attacks with graphics cards (see `SECURITY.md`).
