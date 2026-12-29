# Manual

Short version: [English](GUIDE.md), [Русский](GUIDE.ru.md), [Тоҷикӣ](GUIDE.tg.md).

[First start](#first-start) · [Tabs](#tabs) · [Alerts](#alerts) · [Backups and data](#backups-and-data) · [Updates](#updates) · [Web version](#web-version) · [Slow computers](#slow-computers) · [Questions](#questions)

## First start

1. Create an account: a name and a password of at least 12 characters.
2. Write down the recovery key. It is shown once and is the only way in if you forget the password.
3. Choose the language, city, profession and working hours.

"Look around as a guest" opens the program with sample data and saves nothing.

## Tabs

### Today

Type a task and press Enter. `Report tomorrow 14:30 1h !1 #work` sets the day, time, length, priority and group. Tasks without a time go into the free hours of the day, around prayers and meetings. Drag a block to move it.

### Tasks

![Task board](img/board.png)

List, calendar and board. A task can have steps, a deadline, a reminder, a repetition, or wait for another task. The calendar shows public holidays of Tajikistan, Uzbekistan, Kazakhstan, Kyrgyzstan and Turkmenistan, depending on your city.

Search accepts filters: `#work !1 @Farrukh due<7 late nodate`. "Save filter" keeps one as a button.

### Notes

![Notes](img/notes.png)

| Key or text | Result |
|---|---|
| `/` | Headings, lists, tables, pictures, code |
| `[[` | Link to another note |
| ```` ```tasks ```` or ```` ```notes ```` | A list that updates itself, for example with `#work limit:10` |

Every note keeps its history: all versions for two days, then one a day for three months, then one a week. Files can be up to 200 MB. Import reads Markdown folders, including Obsidian vaults and Notion exports. Export writes Markdown or a ready website.

To use several computers, choose a folder that Syncthing, a cloud drive or a USB stick carries between them. Its contents are encrypted. If a note was changed on two computers, the newer text stays and the other goes into the history.

### Focus

![Focus statistics](img/focus-stats.png)

A timer with profiles such as Pomodoro, statistics for 12 weeks, and study cards with spaced repetition.

### Money

![Money](img/money.png)

Type `45 lunch` and press Enter; the category is found from the words. Bills, debts, budgets, shopping lists and savings goals are in the same tab. Entries can be saved as CSV.

### Prayer

![Prayer times](img/prayer.png)

Cities in Tajikistan use the table of shuroiulamo.tj when it is loaded. Other cities use calculated times, and the page says so. The tab also has the Quran with translation and search, duas, tasbih, and a plan for learning by heart. It can be switched off in Settings.

### Passwords

![A saved login](img/passwords-item.png)

Logins, cards, documents, keys and one-time codes. The tab generates passwords and finds weak, repeated and leaked ones. Import works from Bitwarden, 1Password, KeePass, Chrome, Edge and Firefox.

### News, People, Tools, My week

- **News:** headlines and jobs for 26 professions, plus your own RSS feeds.
- **People:** who to write to, when you last did, and their local time.
- **Tools:** calculator, currency, units, dates, world clock, map, QR code, speed test.
- **My week:** a weekly summary and progress. Progress can be switched off.

## Alerts

![Alerts](img/alerts.png)

To connect Telegram:

1. Open Alerts and press **Connect Telegram**.
2. Send `/newbot` to [@BotFather](https://t.me/BotFather) and paste its answer.
3. Scan the code and press **Start**.

| Service | You need |
|---|---|
| Telegram | A bot token |
| ntfy | The phone app |
| E-mail | A mail server and an app password |
| Discord, Slack, Microsoft Teams | A webhook address |
| Matrix, Gotify | A server and a token |
| Webhook | Any HTTPS address |

Alerts cover tasks, deadlines, bills, prayer times, birthdays, budget limits, exchange rates, news keywords, sign-ins and your own reminders. Click one to change its time, text and destination. Failed messages are retried for at least two hours. The computer must be on.

<details><summary>Webhook format</summary>

```json
{ "from": "ruznoma", "id": "0f8b…", "event": "task", "title": "Task time",
  "text": "14:30 Send the report", "important": false, "at": "2026-12-25T09:20:00.000Z" }
```

With a secret set, the header `X-Ruznoma-Signature` holds `sha256=` and the HMAC-SHA256 of the body in hex.
</details>

## Backups and data

In Account, Backups, choose a folder on another disk. An encrypted copy goes there once a day, and the last 14 are kept. On a new computer choose "Open a backup" on the first page. A copy opens with the password that was in use when it was made, or with its recovery key.

| System | Data folder |
|---|---|
| Windows | `%APPDATA%\ruznoma` |
| Linux | `~/.config/ruznoma` |
| Mac | `~/Library/Application Support/ruznoma` |
| Web | The browser's storage for that address |

Sign-in can also ask for an authenticator code or a key file, or be tied to one computer. See [Security](SECURITY.md).

## Updates

If a release was built with an update key, Ruznoma finds new versions on GitHub, checks their signature and installs them at the next start or when you press "Update Ruznoma". **Version 0.1.0 has no key: download new versions from [Releases](https://github.com/oxbyte0/ruznoma/releases) and install them over the old one.** Your data stays.

## Web version

`npm run build:web` creates a static site in `dist/web`. It uses the same accounts, encryption and backups, and works offline after the first visit. News, exchange rates, folder sync and automatic backups need the desktop program. Alerts are sent only while the page is open, to Telegram, ntfy, Discord and Matrix.

A browser can clear its data, so save a backup file regularly.

## Slow computers

Light mode removes motion, blur and shadows. It turns on by itself on battery, with two processor cores or fewer, with less than 4.5 GB of memory, or without a graphics card. Settings, Look has the switch, and another one for drawing without the graphics card.

## Questions

**Can anyone read my data?** Only with your password or recovery key. There is no Ruznoma server.

**I forgot my password.** Use the recovery key. Without both, the account cannot be opened.

**Which sites does it contact?** The news sites you see in News, Topics; nbt.tj and CoinGecko for rates; shuroiulamo.tj, quranreflect.com and quran.com for the Prayer tab; job sites; github.com for updates; and the services you connect in Alerts.

**Do alerts work while it is locked?** Yes, for the next seven days, unless you switch that off in Alerts.
