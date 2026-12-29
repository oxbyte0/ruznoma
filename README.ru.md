<h1 align="center">Ruznoma</h1>

<p align="center"><img alt="Ruznoma: день, заметки, деньги, намаз и пароли в одной зашифрованной программе" src="docs/img/social.png" width="820"></p>

<p align="center">
  <a href="https://github.com/oxbyte0/ruznoma/releases/latest"><img alt="Release" src="https://img.shields.io/github/v/release/oxbyte0/ruznoma"></a>
  <a href="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml"><img alt="Tests" src="https://github.com/oxbyte0/ruznoma/actions/workflows/test.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/licence-MIT-blue"></a>
</p>

<p align="center"><a href="README.tg.md">Тоҷикӣ</a> · <b>Русский</b> · <a href="README.md">English</a></p>

Ежедневник, заметки и хранилище паролей в одной программе для компьютера. Работает без интернета и без сервера, шифрует всё, что вы пишете. Подходит для любой страны, а Таджикистану и Центральной Азии уделено особое внимание.

> [!NOTE]
> Это версия 0.1. Независимой проверки безопасности ещё не было.

![Вкладка «Сегодня»](docs/img/today-ru.png)

## Что умеет

| | |
|---|---|
| **День** | Задачи сами находят свободные часы между намазами и встречами. Календарь, доска, привычки |
| **Заметки** | Ссылки, история, таблицы, файлы, импорт из Obsidian и Notion |
| **Деньги** | Впишите `45 обед`. Счета, долги, бюджеты, цели |
| **Намаз** | Время намаза, Коран с таджикским и английским переводом, заучивание |
| **Фокус** | Таймер и карточки для учёбы |
| **Пароли** | Зашифрованное хранилище с одноразовыми кодами |
| **Уведомления** | В Telegram, на почту, в ntfy, Discord, Slack, Teams, Matrix, Gotify или на свой адрес |
| **Центральная Азия** | Интерфейс на таджикском и русском, официальное время намаза в Таджикистане, курсы Нацбанка, местные валюты, праздники пяти стран |

<table><tr>
<td><img alt="Заметки" src="docs/img/notes-ru.png"></td>
<td><img alt="Деньги" src="docs/img/money-ru.png"></td>
<td><img alt="Намаз" src="docs/img/prayer-ru.png"></td>
</tr></table>

## Установка

Скачайте файл для своей системы. Больше ничего не нужно.

| Система | Файл | Как установить |
|---|---|---|
| Windows 10, 11 | [Ruznoma-windows-10-11.exe](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-windows-10-11.exe) | Откройте файл. Если Windows пишет, что издатель неизвестен: «Подробнее», «Выполнить в любом случае» |
| Debian, Ubuntu, Mint | [Ruznoma-linux.deb](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-linux.deb) | `sudo apt install ./Ruznoma-linux.deb` |
| Другой Linux | [Ruznoma-linux.AppImage](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-linux.AppImage) | `chmod +x Ruznoma-linux.AppImage`, затем откройте файл |
| Mac с чипом Apple | [Ruznoma-mac-apple.dmg](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-mac-apple.dmg) | Откройте и перетащите Ruznoma в «Программы». При первом запуске: «Системные настройки», «Конфиденциальность и безопасность», «Всё равно открыть» |
| Mac с Intel | [Ruznoma-mac-intel.dmg](https://github.com/oxbyte0/ruznoma/releases/latest/download/Ruznoma-mac-intel.dmg) | Так же |

Предупреждения появляются потому, что у файлов нет платного сертификата. [Все файлы и контрольные суммы](https://github.com/oxbyte0/ruznoma/releases/latest).

Дальше: [первые шаги](docs/GUIDE.ru.md).

## Сборка из исходного кода

Нужен Node.js 24.

```
git clone https://github.com/oxbyte0/ruznoma && cd ruznoma
npm ci --ignore-scripts
node node_modules/electron/install.js
npm start
```

`npm run build` собирает установщики, `npm run build:web` версию для браузера.

## Документация

[Руководство на русском](docs/GUIDE.ru.md)

На английском: [подробное руководство](docs/MANUAL.md) · [безопасность](docs/SECURITY.md) · [проверки](docs/AUDIT.md) · [установка в организации](docs/ENTERPRISE.md) · [планы](docs/ROADMAP.md) · [как помочь](CONTRIBUTING.md)

## Лицензия

[MIT](LICENSE). Чужие компоненты перечислены в [THIRD-PARTY.txt](docs/THIRD-PARTY.txt).
