<h1 align="center">Ruznoma</h1>

<p align="center"><img alt="Ruznoma: your day, notes, money, prayer times and passwords in one encrypted program" src="docs/img/social.png" width="820"></p>

<p align="center">
  <a href="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-blue"></a>
  <img alt="Systems" src="https://img.shields.io/badge/runs%20on-Windows%20%7C%20Linux%20%7C%20Mac%20%7C%20browser-informational">
</p>
<!-- donate -->

<p align="center"><a href="docs/GUIDE.md#ruznoma-тоҷикӣ">Тоҷикӣ</a> · <a href="docs/GUIDE.md#ruznoma-русский">Русский</a> · <a href="docs/GUIDE.md">English</a></p>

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

| System | File |
|---|---|
| Windows 10, 11 | [Ruznoma-windows-10-11.exe](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-windows-10-11.exe) |
| Debian, Ubuntu | [Ruznoma-linux.deb](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-linux.deb) |
| Other Linux | [Ruznoma-linux.AppImage](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-linux.AppImage) |
| Mac, Apple chip | [Ruznoma-mac-apple.dmg](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-mac-apple.dmg) |
| Mac, Intel | [Ruznoma-mac-intel.dmg](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-mac-intel.dmg) |

The files have no commercial signature, so Windows and macOS ask before the first start.

## Build

Node.js 24 is required.

```
git clone https://github.com/oxbyte0/ruznoma && cd ruznoma
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start
```

`npm run build` makes the installers, `npm run build:web` the browser version.

## Documentation

[Manual](docs/MANUAL.md) · [Security](docs/SECURITY.md) · [Testing](docs/AUDIT.md) · [Deployment](docs/ENTERPRISE.md) · [Roadmap](docs/ROADMAP.md) · [Contributing](CONTRIBUTING.md)

## License

[MIT](LICENSE). Components by others: [THIRD-PARTY.txt](docs/THIRD-PARTY.txt).
