<h1 align="center">Ruznoma</h1>

<p align="center"><img alt="Ruznoma: рӯз, қайдҳо, пул, намоз ва паролҳо дар як барномаи рамзшуда" src="docs/img/social.png" width="820"></p>

<p align="center">
  <a href="https://github.com/oxbyte0/ruznoma/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/oxbyte0/ruznoma"></a>
  <a href="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/licence-MIT-blue"></a>
</p>

<p align="center"><b>Тоҷикӣ</b> · <a href="README.ru.md">Русский</a> · <a href="README.md">English</a></p>

Нақшаи рӯз, қайдҳо ва махзани паролҳо дар як барнома барои компютер. Бе интернет ва бе сервер кор мекунад ва ҳар чизи навиштаатонро рамз мекунад. Барои ҳар кишвар мувофиқ аст, вале ба Тоҷикистон ва Осиёи Марказӣ диққати махсус дода шудааст.

> [!NOTE]
> Ин нусхаи 0.1 аст. Амнияти он ҳанӯз аз ҷониби мутахассисони мустақил санҷида нашудааст.

![Саҳифаи «Имрӯз»](docs/img/today-tg.png)

## Чӣ кор мекунад

| | |
|---|---|
| **Рӯз** | Вазифаҳо худашон байни намозҳо ва вохӯриҳо вақти холӣ меёбанд. Тақвим, тахта, одатҳо |
| **Қайдҳо** | Пайвандҳо, таърих, ҷадвалҳо, файлҳо, воридот аз Obsidian ва Notion |
| **Пул** | `45 хӯроки нисфирӯзӣ` нависед. Ҳисобҳо, қарзҳо, буҷет, мақсадҳо |
| **Намоз** | Вақти намоз, Қуръон бо тарҷумаи тоҷикӣ, аз ёд кардан |
| **Тамаркуз** | Вақтсанҷ ва кортҳо барои омӯзиш |
| **Паролҳо** | Махзани рамзшуда бо рамзҳои якдафъаина |
| **Огоҳиҳо** | Ба Telegram, почта, ntfy, Discord, Slack, Teams, Matrix, Gotify ё суроғаи худатон |
| **Осиёи Марказӣ** | Забони тоҷикӣ ва русӣ, вақти расмии намоз дар Тоҷикистон, қурби Бонки миллӣ, асъори маҳаллӣ, идҳои панҷ кишвар |

<table><tr>
<td><img alt="Қайдҳо" src="docs/img/notes-tg.png"></td>
<td><img alt="Пул" src="docs/img/money-tg.png"></td>
<td><img alt="Намоз" src="docs/img/prayer-tg.png"></td>
</tr></table>

## Насб

Файлро барои системаи худ боргирӣ кунед. Дигар ҳеҷ чиз лозим нест.

| Система | Файл | Тарзи насб |
|---|---|---|
| Windows 10, 11 | [Ruznoma-windows-10-11.exe](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-windows-10-11.exe) | Файлро кушоед. Агар Windows нависад, ки ношир номаълум аст: «Подробнее», баъд «Выполнить в любом случае» |
| Debian, Ubuntu, Mint | [Ruznoma-linux.deb](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-linux.deb) | `sudo apt install ./Ruznoma-linux.deb` |
| Дигар Linux | [Ruznoma-linux.AppImage](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-linux.AppImage) | `chmod +x Ruznoma-linux.AppImage`, баъд файлро кушоед |
| Mac бо чипи Apple | [Ruznoma-mac-apple.dmg](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-mac-apple.dmg) | Кушоед ва Ruznoma-ро ба папкаи Applications кашед. Бори аввал: System Settings, Privacy & Security, «Open Anyway» |
| Mac бо Intel | [Ruznoma-mac-intel.dmg](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-mac-intel.dmg) | Ҳамин тавр |

Огоҳии система барои он мебарояд, ки файлҳо сертификати пулакӣ надоранд. [Ҳамаи файлҳо ва SHA256SUMS.txt](https://github.com/oxbyte0/ruznoma/releases/latest).

Баъд: [қадамҳои аввал](docs/GUIDE.tg.md).

## Сохтан аз коди барнома

Node.js 24 лозим аст.

```
git clone https://github.com/oxbyte0/ruznoma && cd ruznoma
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start
```

`npm run build` файлҳои насбро месозад, `npm run build:web` нусхаро барои браузер.

## Ҳуҷҷатҳо

[Дастур бо тоҷикӣ](docs/GUIDE.tg.md)

Бо англисӣ: [дастури муфассал](docs/MANUAL.md) · [амният](docs/SECURITY.md) · [санҷишҳо](docs/AUDIT.md) · [насб дар ташкилот](docs/ENTERPRISE.md) · [нақшаҳо](docs/ROADMAP.md) · [чӣ тавр кӯмак кардан](CONTRIBUTING.md)

Агар дар матни тоҷикӣ хато ёбед, [нависед](https://github.com/oxbyte0/ruznoma/issues/new/choose).

## Иҷозатнома

[MIT](LICENSE). Қисмҳои муаллифони дигар дар [THIRD-PARTY.txt](docs/THIRD-PARTY.txt) номбар шудаанд.
