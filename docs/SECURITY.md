# Security and its limits

Ruznoma has no server of its own. An account is a folder with encrypted files on one computer. This page says what the encryption protects and what it does not.

## What is encrypted

| On the disk | State |
|---|---|
| Tasks, money, people, notes, prayers, study cards, settings, and their copies of 14 days | encrypted |
| Files of notes; their names are made with a key, so they say nothing | encrypted |
| The folder that several computers share | encrypted; readable are the number of files, their sizes and the times |
| Passwords, cards and codes | encrypted under a second key |
| Downloaded news, rates and jobs | encrypted |
| The list of account events | encrypted |
| Account names and the settings of the sign-in | readable, because the sign-in page needs them |
| Theme, language, text size, window size | readable |
| `ruznoma.log` | readable; technical messages without your items, addresses, folder names or your user name |
| Places for alerts: tokens, passwords, addresses (`channels.bin`) | encrypted; the page never gets the secrets back |
| `updates/` | a downloaded new version and its signed list; nothing about you |
| Copies in the backup folder | encrypted; the name of the account can be read in them |
| The choice of the backup folder | encrypted, and out of reach for the page |
| "Save without encryption", a CSV of passwords | readable; you create them yourself |

A guest gets samples that are kept in memory. The main process refuses to save anything for a guest.

Files that an older version left without encryption are encrypted and moved into the first account that is created. The old files are deleted after the encrypted copy has been read back. Deleting does not overwrite the disk, so a recovery tool may still find parts of them.

## Keys

- The password goes through scrypt (N=2^17, r=8, p=1, 128 MB of memory).
- Each account has two random 256-bit keys, one for the items and one for the passwords. They are stored wrapped.
- The wrapping key comes from the password, the key file if there is one, and a secret of the operating system if the account is tied to the computer. HKDF combines them.
- Data is sealed with AES-256-GCM. A label is bound to each piece, so it cannot be put in the place of another.
- The recovery key has 160 bits and opens the same two keys. After it is used, a new one is made.

## Signing in

- Codes from an authenticator app follow RFC 6238. A code works one time. Ten spare codes are stored as hashes.
- After five wrong tries the program waits 30 seconds, and the wait doubles up to 15 minutes.
- The account locks after a time without use, in sleep, and when the screen locks. Passwords lock on a shorter timer of their own.

## Backups

A copy holds the encrypted files of the account as they are, with checksums. After writing, the program opens the copy in memory and reads the items; only then does it replace an older one. Once a month it looks at the newest copy again. A copy opens with the password that was in use when it was made, so an old copy still opens with an old password. If that password became known to someone, delete the old copies.

## Alerts

- Tokens and passwords stay in the main process. The page can add a place, test it and remove it, but gets back only its name and state. If the server of a place changes, the secret has to be typed again, so it cannot be redirected.
- Telegram, Discord, Slack and Teams are held to their own sites. Other addresses need https. An address on your own network is used only after you allow it in a window of the system, which the page cannot press or reword. This is checked again before each message, so a name that starts to point into your network is refused.
- Redirects are not followed, and certificates have to be valid. Mail goes out only over an encrypted connection.
- A Telegram chat is connected by a random code that works once, for 15 minutes, or by an ID that you type. The bot is yours; Ruznoma has none of its own. A bot that serves another program is refused.
- While the account is locked and "Keep sending" is on, the alerts of the next seven days and the secrets of the places stay in the memory of the program. On the screen a locked program shows only the kind of an alert, not its text.
- Alerts are not encrypted end to end. Telegram and the other services can read what you let them deliver.

## Updates

- A release carries a list of files with their sizes and SHA-512 sums, signed with Ed25519. The key for checking is part of the program. The key for signing is only in a secret of the repository and with the maintainer, and in the release job no package from npm runs beside it.
- The signature is checked when the list arrives, each time it is read from the disk, and the sum of the file once more right before it is installed. Only a newer version is taken, only for this system, and only from github.com and its file servers.
- On Debian the administrator's part copies the file first and checks the copy, so it cannot be swapped in between.
- Whoever has both the repository and the signing key can publish a version that everyone installs. That is true for every program that updates itself. Protect the account with a second step.

## Several computers

Each computer writes one encrypted file of its own into the shared folder and reads the files of the others. The keys are those of the account, so only a computer with a copy of the account can take part. A changed or foreign file is not accepted. Someone who can write to the folder can delete files or put old ones back; an old one changes nothing, because of each item the newer version stays. For passwords and notes the same holds.

## The web version

The same code signs in, encrypts and stores, in a worker beside the page. The encryption comes from @noble/ciphers and @noble/hashes instead of Node; a test compares both byte by byte. Three things are weaker than on the desktop:

- The browser loads the program from a server. Whoever controls that server can send a changed program that reads your password. The desktop program checks a signature before it changes.
- Extensions of the browser can read pages.
- There is no tie to the computer and no protection of the screen, and the clipboard can be cleared only while the page has the focus.

## Page and program

The page draws the screen and has no access to Node, the disk or other sites. It asks the main process through the named actions in `src/preload.js`. Keys stay in the main process. The page gets one secret at a time, when you show it.

An error in the page could still ask for the secrets one after another while the vault is open. The vault timer and the lock limit how long that is possible.

## What this protects against

- Someone copies the files. Without the password they see ciphertext. With a key file or a tie to the computer the password alone is not enough.
- Someone sits down at your computer after it has locked.
- A site or a file sends hostile text. Saved, imported and downloaded items are checked field by field, and values are escaped when they are drawn.

## What it does not protect against

- **A program that already runs on your computer under your name.** While Ruznoma is open, it can read what you see and type. The packed program does not start with switches that would let such a program drive it, but its files could still be replaced.
- **A weak password.** Someone with a copy of the files can try passwords without the waiting time. Codes from an app do not slow this down, because the app and the files are on the same computer. A key file or the tie to the computer does.
- **Losing everything.** Without the password and without the recovery key the account cannot be opened by anyone.

scrypt was chosen because it is part of Node.js. Argon2id is stronger against attacks with graphics cards and would need an extra library. There are no passkeys, because a program without a web address cannot register one.

Encrypt the whole disk as well if others can reach your computer.
