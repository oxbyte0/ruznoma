# Manual

Everything in detail. For the first steps, the [guide](GUIDE.md) in Tajik, Russian and English is shorter.

## Web version

The same program in a browser, with the same accounts and encryption. Everything stays in the browser, encrypted; the server only hands out the files. After the first visit it opens without the internet and can be installed like an app. A backup from the desktop program opens there, and the other way round.

A browser cannot do everything:

| | Desktop | Web |
|---|---|---|
| Tasks, notes, money, focus, prayer times, passwords, people, tools | yes | yes |
| Alerts | also with the window closed | only while the page is open; Telegram, ntfy, Discord, Matrix |
| News, jobs, exchange rates | yes | no, the sites do not answer other pages |
| Sync folder, daily backup to a folder | yes | no, save a backup file by hand |

The browser can clear its data, for example when the disk is full. And whoever runs the address can change the program at any visit, so use the desktop program for your most important passwords. To put it online yourself: `npm run build:web` makes `dist/web`, or run the workflow "Web version".

## First start

![The sign-in page](img/sign-in.png)

Create an account with a name and a password of at least 12 characters. The program shows a recovery key once. Write it on paper: if you forget the password, only this key opens the account.

To look first, choose "Look around as a guest". A guest sees samples, cannot change them, and leaves with "Log out". Nothing from the guest view is saved.

![The language question after the first sign-in](img/language.png)

After the first sign-in you choose a language. Then you set your city, your profession and the hours of your day. Each tab explains itself the first time you open it. You can read the same explanations later in Settings, Help.

## Alerts

![The Alerts tab with two places and five alerts](img/alerts.png)

Alerts bring what matters to your phone. Connecting Telegram takes about two minutes:

1. Open Alerts and press **Connect Telegram**.
2. In Telegram, send `/newbot` to [@BotFather](https://t.me/BotFather). Paste the token, or the whole answer.
3. Scan the code and press **Start**. Ruznoma finds the chat ID by itself. If you know the ID, or want a group or a channel, type it instead.
4. Tick what should come there. The usual ones are ticked already.

Ruznoma does the rest through the Telegram Bot API: it gives your bot a name, a picture, a description in three languages and the Start command. A bot that already has its own texts is changed only after you agree. There is no Ruznoma bot in between: your program writes to Telegram with your token.

![The code to scan](img/telegram.png)

**What can be sent**

| Alert | When it comes |
|---|---|
| Task time | At the start, or 5 minutes to 2 hours before; all tasks or only important ones |
| Deadlines, bills | At an hour you choose, on the day or up to 7 days before |
| Prayer times | At the time or up to an hour before, for the prayers you choose |
| Plan for the day, evening summary | At an hour you choose |
| Birthdays, people to write to, habits not ticked | At an hour you choose |
| End of a focus block | At once |
| Budget limits | At 50, 80, 90 or 100 % of a limit |
| News, new jobs | When a headline contains your words |
| Exchange rate | Above or below your value |
| Your own reminder | Any text, on the days and at the hour you choose |
| Safety of the account | Sign-in, a wrong password, a backup that failed |
| New version | When it is ready |

![Changing an alert](img/alert-edit.png)

Click an alert to change its time, places and text. Words such as `{what}` and `{time}` are put in with a click, and a preview shows the result. Quiet hours hold back what can wait.

**Where it can go**

| Place | What you need |
|---|---|
| Telegram (you, a group or a channel) | The token of your bot |
| ntfy | The free app on the phone |
| E-mail | The mail server and an app password; encrypted connections only |
| Discord, Slack, Microsoft Teams | A webhook address of a channel |
| Matrix, Gotify | Your server and a token |
| Webhook | Any address of yours. It gets JSON, signed with HMAC-SHA256 if you set a secret |

<details><summary>What a webhook receives</summary>

```json
{ "from": "ruznoma", "id": "0f8b…", "event": "task", "title": "Task time",
  "text": "14:30 Send the report", "important": false, "at": "2026-12-25T09:20:00.000Z" }
```

Check the header `X-Ruznoma-Signature`: `sha256=` and the HMAC-SHA256 of the body with your secret, in hex.
</details>

If a message does not arrive, Ruznoma tries again after 15 seconds, then more and more slowly, for at least two hours. The list on the page says what went wrong. One place gets at most 60 messages an hour. The computer has to be on, because there is no Ruznoma server that could send them.

## Updates

Ruznoma looks for a new version shortly after the start and then about every four hours. It downloads the file in the background and shows **Update Ruznoma** at the bottom of the menu. One click closes the program, puts the new version in place and opens it again. If you do nothing, this happens at the next start.

| System | What happens |
|---|---|
| Windows | The installer runs silently and keeps your folder |
| AppImage | The file is swapped for the new one |
| Mac | The program is swapped for the new one; the old one comes back if that fails |
| Debian, Ubuntu | The system asks for the administrator password, so this happens only after your click |

A new version reaches the copies one after another within two days, so a bad release can be taken back before everyone has it. "Check now" does not wait.

Each version is checked against the signature of the project (Ed25519) before it is used. A changed file, an older version or a file from another site is refused. Settings can switch updates off. To look for a version, the program contacts github.com, which sees your IP address, as with any visit.

## The tabs

### Today

The picture at the top of this page shows this tab. Type a task in the field at the top and press Enter. `Report tomorrow 14:30 1h !1 #work` sets the day, time, length, priority and group.

Tasks without a time are placed in the free hours of your day, around prayers and meetings. You can drag a block to another hour. Below the plan are the tasks, habits, people to write to, and a note for the day.

### Tasks

![The task list](img/tasks.png)

All tasks, grouped by day. Click a task to change its date, steps, deadline, reminder or repetition. "After the task" makes one task wait for another: the plan of the day keeps the order, and if the first one moves to a later day, the ones that wait move with it.

![The task board](img/board.png)

The board shows the same tasks in four columns. Drag a card to change its status.

![The calendar](img/calendar.png)

The calendar shows a month with tasks and bills. Drag a task to another day, or click a day to add one.

The search field takes rules: `#work !1 @Farrukh due<7 late nodate`. "Save filter" keeps them as a button.

### Notes

![A note with a list, a box and a table](img/notes.png)

Click a line to edit it, press `/` for headings, lists, tables, boxes, pictures and code. Type `[[` to link another note; a new name goes into every link. The side shows the outline, properties, which notes link here and which only mention this one.

- **History.** All versions of the last two days, one a day for three months, then one a week. Any of them comes back with a click.
- **Tables and lists.** Properties of notes become columns. A block ```` ```tasks ```` or ```` ```notes ```` with words such as `#work limit:10` stays up to date by itself.
- **Templates, daily notes, a graph of links, full-text search, print and PDF.**
- **Files** up to 200 MB each, encrypted.
- **Import** a folder of Obsidian or an unpacked Notion export. **Export** Markdown, or a finished website for any free hosting.
- **Several computers.** Choose a folder that Syncthing, a cloud drive or a USB stick carries over. Everything in it is encrypted. If a note was changed on both, the newer text stays and the other one goes into its history.

![Notes as a table](img/notes-table.png)

### Focus

![The focus timer](img/focus.png)

A timer with ready profiles, such as Pomodoro and Deep work. You can change them or add your own. The timer tells you how long you have until the next prayer, and a thought written under it becomes a task.

![Focus statistics](img/focus-stats.png)

Statistics show the last 12 weeks, the hours when you work, and the profiles you use. The third part of the tab holds study cards, which come back on a schedule.

### Money

![The money overview](img/money.png)

Type `45 lunch` and press Enter. The program finds the category by the words. Before you add the entry you can click the category and choose another.

![Money categories](img/money-categories.png)

In Categories you change the name, icon, colour, order and month limit, or add a category. If you delete one that is in use, the program asks where its entries should go. "Undo" brings it back.

![Money entries](img/money-entries.png)

Entries can be searched and saved as CSV. Click the icon in front of an entry to change its category. The other parts of the tab hold bills, debts, shopping lists and savings goals.

### Prayer

![Prayer times](img/prayer.png)

Times for your city. Tajik cities follow the table of shuroiulamo.tj where it is loaded; for other days and cities the times are calculated, and the page says so. The tab can be switched off in Settings.

![The Quran page](img/prayer-quran.png)

The same tab has the Quran with search and a reading plan, duas, a counter for tasbih, and recitation, which needs the internet.

A click on a prayer while it lasts marks it as prayed in time. A later mark says "time not known" until you set it. The program never decides that a prayer was missed.

![Learning by heart](img/by-heart.png)

"By heart" plans the learning of one surah or of the whole Quran within the minutes you have each day. Old, recent and new verses come in separate groups. After missed days the plan is spread again, and the page shows the new end date. You say the verse aloud and judge it yourself, or a teacher does: the program does not listen.

![Similar verses](img/similar.png)

"Similar verses" asks how a verse goes on when several begin alike, then shows both with the differences marked. The pairs come from a published list and from a comparison by the program. The second kind is marked, because no person has checked it yet.

### Passwords

![A saved login](img/passwords-item.png)

Logins, cards, notes, documents, keys and Wi-Fi. The tab makes passwords, shows one-time codes and finds weak and repeated passwords. On request it checks them against a list of leaked ones. A copied password is erased from the clipboard after 10 to 90 seconds, as you choose.

You can import from Bitwarden, 1Password, KeePass, Chrome, Edge and Firefox.

### News

![News for the chosen profession](img/news.png)

Headlines and jobs for your profession. The list has 26 professions, from teacher and farmer to lawyer and programmer.

![Topics and sites](img/news-topics.png)

In Topics you add or remove any of 27 topics, switch single sites off, and add your own RSS address. News sites are read directly. There is no Ruznoma server.

### People

![People and their local time](img/people.png)

The people you want to stay in touch with, when you last wrote, and what time it is where they live. "Message" prepares a short text. You send it yourself.

### Tools

![The calculator](img/tools.png)

Calculator, currency, internet speed, map, units, world clock, timer, dates, QR code, and information about the computer.

### My week

![The week](img/week.png)

Finished tasks, focus time, prayers and people for a week, compared with the week before. "Weekly report" makes a text you can copy.

![Progress](img/progress.png)

"Progress" counts days in a row, milestones and a small goal for each day. An important task gives more points than ten small ones. Seven good days save a rest day for habits and focus. Prayer and the Quran have no points. A gap starts the count again and takes nothing away. The whole part can be switched off in Settings.

### Dark theme

![The dark theme](img/dark.png)

The theme follows the system or your choice in Settings.

## On weak and old computers

| Measured with 300 tasks on Linux | Before the power saving | Now |
|---|---|---|
| In the tray: processor | 0.48 % | 0.03 %, asleep 0.02 % |
| In the tray: wake-ups a second | 35 | 4, asleep 1 |
| In the tray: memory | 326 MB | 322 MB, asleep 249 MB |

Ten minutes after you close the window (two on battery) the page is put to sleep. Reminders and alerts go on, and the window comes back at a click.

Light mode switches off motion, blur and shadows. It turns on by itself on battery, with two processor cores or fewer, less than 4.5 GB of memory, or without a graphics card. If the graphics driver fails twice, the program starts again and draws with the processor. Both can be set by hand in Settings.

On a processor slowed down six times, with 6,000 tasks, 3,000 notes and 8,000 payments, every tab opened in less than 0.8 seconds.

## Your data

Everything you write in an account is encrypted with AES-256-GCM. The key comes from your password through scrypt. Downloaded news and rates are encrypted too.

These things stay readable on the disk: account names, window size, theme, language and text size, and a technical log without your items.

**Backups.** In Account, choose a folder on another disk, a USB stick or a synced folder. An encrypted copy goes there once a day and is opened again to check it. The last 14 copies stay. To move to another computer, choose "Open a backup" on the first page and sign in with your password or the recovery key. A copy opens with the password you had when it was made. "Save without encryption" is for moving to another program; anyone can read that file.

If an older version left unencrypted files, they are encrypted and moved into the first account you create.

| System | Folder |
|---|---|
| Windows | `%APPDATA%\ruznoma` |
| Linux | `~/.config/ruznoma` |
| Mac | `~/Library/Application Support/ruznoma` |
| Web version | the storage of the browser for that address |

As a second step at sign-in you can turn on codes from an authenticator app, a key file, or a tie to this computer. [docs/SECURITY.md](../SECURITY.md) explains what each one protects against and what it does not.

## How it is built

```mermaid
flowchart LR
  subgraph Page["Page (sandboxed, no access to disk or network)"]
    UI[Tabs and forms]
    PL[Plan of alerts]
  end
  subgraph Main["Main process"]
    S[Session and locks]
    V[(Encrypted files)]
    A[Alerts: queue, limits, repeats]
    U[Updates: signature check]
    F[Downloads: fixed list of sites]
  end
  UI -- named actions, each checked --> S --> V
  PL --> A --> T[Telegram, mail, ntfy, ...]
  U --> G[GitHub releases]
  F --> N[News, rates, prayer times]
```

- **Page.** Plain scripts without a framework. A strict content policy allows only the program's own files.
- **Main process.** The only part that touches the disk, the network and the keys. It checks who asks and what is asked.
- **No libraries at run time** besides Electron. The web version adds two small audited ones for encryption, @noble/ciphers and @noble/hashes. The mail client, the updater and the encryption around Node's own crypto are in `src/`.

## Free and open source

Every function is free: no paid part, no subscription, no advertising and no telemetry. The code is under the [MIT licence](../LICENSE), so you may use, change and share it, also at work.

Some texts, fonts and lists come from other people and keep their own terms. [docs/THIRD-PARTY.txt](THIRD-PARTY.txt) names each one. The translations of the Quran must stay unchanged and keep the name of their source.

## Build it yourself

You need Node.js 24.

```
npm ci --ignore-scripts
node node_modules/electron/install.js
npm test
npm run test:pages         # needs Python 3, Playwright and Chrome
npm start
npm run build                # the packages, in dist/
npm run build -- linux       # or: win, mac (the last one on a Mac)
npm run build:web            # the web version, in dist/web
npm run test:hard            # kills, big data, a hostile network
```

The packages hold the same code as this folder, so you can compare them. The program file accepts only its own packed code and refuses switches for debugging.

Set `ELECTRON_ZIPS` to a folder with Electron archives to build without the internet.

| Path | Contents |
|---|---|
| `src/main.js` | window, tray, and the actions a page may ask for |
| `src/session.js` | who is signed in; locking; the guest view |
| `src/accounts.js`, `src/crypto.js` | accounts, keys, codes, recovery |
| `src/vault.js`, `src/transfer.js` | passwords; import and export |
| `src/storage.js` | the data file and its copies |
| `src/fetcher.js`, `src/sources.js` | downloads, and the list of sites they may come from |
| `src/backup.js` | encrypted copies in a folder |
| `src/alerts.js`, `src/channels.js`, `src/smtp.js` | sending alerts; the places they can go to; mail |
| `src/files.js`, `src/folder.js`, `src/sync.js` | files of notes; import and export of folders; several computers |
| `src/power.js`, `src/graphics.js` | sleep; drawing without a graphics card |
| `src/policy.js`, `src/selftest.js` | rules of an administrator; `--self-test` |
| `src/update.js`, `src/install.js` | finding, checking and installing a new version |
| `web/` | the pages |
| `web/js/hifz-plan.js`, `web/js/hifz.js` | learning by heart |
| `web/js/progress-calc.js`, `web/js/progress.js` | progress |
| `web/js/alerts.js`, `web/js/updates.js` | the Alerts tab and the plan; the update button |
| `web/js/notes.js`, `web/js/md.js` | the Notes tab; Markdown |
| `online/` | what the web version has instead of Node: files, encryption, a worker |
| `web/js/topics.js` | professions, topics and news sites |
| `scripts/build.js`, `scripts/release.js` | packages; signing and releasing |
| `test/` | unit tests; `test/pages/` drives the pages, `test/hard/` breaks things, `test/app.py` runs the whole program, `test/online.py` the web version |
| `docs/PLAN.md`, `docs/STATE.md` | what comes next and why; where the work stands |

## Publish a release

Once, on your computer:

```
git clone https://github.com/oxbyte0/ruznoma && cd ruznoma
npm ci --ignore-scripts
npm run release:setup        # makes the signing key and saves it as a secret of the repository
npm run donate -- https://…  # optional: the address behind "Support the project"
git commit -am "Set up the project"
```

The translations of the Quran come from QuranEnc.com through the workflow "Quran translations". Its terms ask for the unchanged text with its version, so a release stops without them. `git pull` before you release.

Then for each release:

```
npm run release -- 0.1.0     # the first one; later: patch, minor, major or a number
```

This runs the tests, raises the version, writes `CHANGELOG.md`, and pushes a tag. GitHub then builds the files on Linux and on a Mac, starts each package on its own system, signs the list, adds a proof of origin and a list of parts, and publishes them together. If a package does not start, nothing is published. Started by hand, the workflow "Release" does all this without publishing. Installed copies find the version by themselves.

- The private key is in `~/.ruznoma-update-key` and in the secret `UPDATE_KEY`. Keep a copy in a safe place. Without it, installed copies cannot be updated any more.
- A fork gets its own key and its own updates with the same two commands, after emptying `update.key` in `package.json`.
- Dependabot suggests new versions of Electron and the build tools every week.
- To check where a file came from: `gh attestation verify Ruznoma-linux.deb --repo oxbyte0/ruznoma`.

## Questions

<details><summary>Can the maintainers read my data?</summary>No. There is no server, and the files on your disk are encrypted with your password.</details>
<details><summary>What does the program contact on the internet?</summary>The sites you see in News, Topics; nbt.tj and CoinGecko for rates; shuroiulamo.tj and quranreflect.com when prayer times are on; github.com for updates; and the places you connect in Alerts. Most of it can be switched off.</details>
<details><summary>Can someone else write to my bot and see my alerts?</summary>No. Ruznoma sends only to the chat that pressed Start with the one-time code. Messages from others are ignored. Telegram itself can read what a bot sends, so write the text of an alert accordingly.</details>
<details><summary>I forgot my password.</summary>Use the recovery key that was shown when you made the account. Without both, nobody can open it.</details>
<details><summary>Do alerts work while Ruznoma is locked?</summary>Yes, unless you switch it off in Alerts. The alerts of the next seven days and the keys of the connected places then stay in memory.</details>

## Known limits

- The packed program does not start with switches for remote debugging. Another program running under your name can still replace its files.
- There is no phone app and no browser extension. The web version works on a phone. Alerts need the computer to be on.
- Notes are for one person: there is no editing by several people at once.
- Most news sites are in English, a few are in Russian, and none is in Tajik yet.
