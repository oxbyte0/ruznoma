<h1 align="center">Ruznoma</h1>

<p align="center"><img alt="Ruznoma: your day, notes, money, prayer times and passwords in one encrypted program" src="docs/img/social.png" width="820"></p>

<p align="center">
  <a href="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT licence" src="https://img.shields.io/badge/licence-MIT-blue"></a>
  <img alt="Systems" src="https://img.shields.io/badge/runs%20on-Windows%20%7C%20Linux%20%7C%20Mac%20%7C%20browser-informational">
</p>
<!-- donate -->

<p align="center"><a href="docs/GUIDE.md#ruznoma-тоҷикӣ">Тоҷикӣ</a> · <a href="docs/GUIDE.md#ruznoma-русский">Русский</a> · <a href="docs/GUIDE.md">English</a></p>

A private daily planner made for Tajikistan and Central Asia. It works offline, needs no server, and encrypts everything you write.

> [!NOTE]
> Version 0.1, an early version. No outside audit yet: keep your most important passwords in an audited password manager for now.

![The Today tab](docs/img/today.png)

## What it does

| | |
|---|---|
| **Made for the region** | Tajik, Russian and English. Official prayer times of Tajikistan, rates of the National Bank, somoni and the other currencies, public holidays of five countries |
| **Day** | Tasks find free hours by themselves, around prayers and meetings. Calendar, board, habits |
| **Notes** | Links, history, tables, files, import from Obsidian and Notion |
| **Money** | Type `45 lunch`. Bills, debts, budgets, goals |
| **Prayer** | Times, the Quran with a Tajik translation, learning by heart |
| **Focus** | Timer and study cards |
| **Passwords** | Encrypted vault with one-time codes |
| **Alerts** | To your own Telegram bot, e-mail and seven other places |

<table><tr>
<td><img alt="Notes" src="docs/img/notes.png"></td>
<td><img alt="Money" src="docs/img/money.png"></td>
<td><img alt="Prayer" src="docs/img/prayer.png"></td>
</tr></table>

## Install

Take the file for your system from [Releases](https://github.com/oxbyte0/ruznoma/releases). Until the first release is there, build it yourself:

```
git clone https://github.com/oxbyte0/ruznoma && cd ruznoma
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start                    # try it
npm run build                # make the installers, in dist/
npm run build:web            # the version for a browser, in dist/web
```

You need Node.js 24. Windows 7 and 8 are not supported, because they no longer get security fixes.

## More

[Manual](docs/MANUAL.md) · [Security](docs/SECURITY.md) · [What was checked](docs/AUDIT.md) · [For companies](docs/ENTERPRISE.md) · [Plan](docs/PLAN.md) · [How to help](CONTRIBUTING.md) · [Works of others](docs/THIRD-PARTY.txt)

A better Tajik word, a missing holiday or a local news site is as welcome as code: [open an issue](https://github.com/oxbyte0/ruznoma/issues/new/choose).
