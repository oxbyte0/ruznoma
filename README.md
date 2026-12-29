<h1 align="center">Ruznoma</h1>

<p align="center"><img alt="Ruznoma: your day, notes, money, prayer times and passwords in one encrypted program" src="docs/img/social.png" width="820"></p>

<p align="center">
  <a href="https://github.com/oxbyte0/ruznoma/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/oxbyte0/ruznoma"></a>
  <a href="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/licence-MIT-blue"></a>
</p>
<!-- donate -->
<p align="center"><a href="README.tg.md">Тоҷикӣ</a> · <a href="README.ru.md">Русский</a> · <b>English</b></p>

A daily planner, notebook and password vault in one desktop program. It works offline, needs no server, and encrypts everything you write. Usable anywhere, with extra care for Tajikistan and Central Asia.

> [!NOTE]
> Ruznoma is at version 0.1 and has not had an independent security audit.

![The Today tab](docs/img/today.png)

## What it does

| | |
|---|---|
| **Day** | Tasks find free hours by themselves, around prayers and meetings. Calendar, board, habits |
| **Notes** | Links, history, tables, files, import from Obsidian and Notion |
| **Money** | Type `45 lunch`. Bills, debts, budgets, goals |
| **Prayer** | Times, the Quran with a Tajik translation, learning by heart |
| **Focus** | Timer and study cards |
| **Passwords** | Encrypted vault with one-time codes |
| **Alerts** | To Telegram, e-mail, ntfy, Discord, Slack, Teams, Matrix, Gotify or a webhook |
| **Central Asia** | Tajik and Russian interface, official prayer times of Tajikistan, National Bank rates, local currencies, public holidays of five countries |

<table><tr>
<td><img alt="Notes" src="docs/img/notes.png"></td>
<td><img alt="Money" src="docs/img/money.png"></td>
<td><img alt="Prayer" src="docs/img/prayer.png"></td>
</tr></table>

## Install

Download the file for your system. Nothing else is needed.

| System | File | Install |
|---|---|---|
| Windows 10, 11 | [Ruznoma-windows-10-11.exe](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-windows-10-11.exe) | Open the file. If Windows says the publisher is unknown: "More info", "Run anyway" |
| Debian, Ubuntu, Mint | [Ruznoma-linux.deb](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-linux.deb) | `sudo apt install ./Ruznoma-linux.deb` |
| Other Linux | [Ruznoma-linux.AppImage](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-linux.AppImage) | `chmod +x Ruznoma-linux.AppImage`, then open it |
| Mac, Apple chip | [Ruznoma-mac-apple.dmg](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-mac-apple.dmg) | Open, drag Ruznoma to Applications. At the first start: System Settings, Privacy & Security, "Open Anyway" |
| Mac, Intel | [Ruznoma-mac-intel.dmg](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-mac-intel.dmg) | The same |

The warnings appear because the files have no paid certificate. [All files and checksums](https://github.com/oxbyte0/ruznoma/releases/latest).

Next: [first steps](docs/GUIDE.md).

## Build from source

Node.js 24 is required.

```
git clone https://github.com/oxbyte0/ruznoma && cd ruznoma
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start
```

`npm run build` makes the installers, `npm run build:web` the browser version.

## Documentation

[Guide](docs/GUIDE.md) · [Manual](docs/MANUAL.md) · [Security](docs/SECURITY.md) · [Testing](docs/AUDIT.md) · [Deployment](docs/ENTERPRISE.md) · [Roadmap](docs/ROADMAP.md) · [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE). Components by others: [THIRD-PARTY.txt](docs/THIRD-PARTY.txt).
