# Security

Ruznoma has no server. An account is a folder of encrypted files on your computer. To report a problem, see [SECURITY.md](../SECURITY.md).

## Encryption

- The password goes through scrypt (N=2^17, r=8, p=1).
- Each account has two random 256-bit keys, one for items and one for passwords, stored wrapped.
- Data is sealed with AES-256-GCM. Each piece is bound to its place, so pieces cannot be swapped.
- The recovery key has 160 bits. It is replaced after use.

| Encrypted | Readable on the disk |
|---|---|
| Tasks, notes and their files, money, people, prayers, cards, settings | Account names and sign-in settings |
| Passwords, cards and codes, under their own key | Theme, language, text and window size |
| Alert tokens and addresses | `ruznoma.log`, technical messages without your items |
| Downloaded news and rates | Downloaded updates |
| Daily copies, backups, the shared folder | Name of the account in a backup; number, size and time of shared files |

"Save without encryption" and the password CSV are readable files that you create yourself.

## Sign-in

- Optional second step: authenticator code (RFC 6238), key file, or a tie to the computer.
- After five wrong tries there is a wait of 30 seconds, doubling up to 15 minutes.
- The account locks when unused, in sleep and with the screen. Passwords have their own shorter timer.

## Program

- The page runs in a sandbox without access to Node, the disk or other sites. It calls named actions in the main process, which checks each one.
- Keys stay in the main process. The page receives one secret at a time, when you show it.
- The packed program refuses debugging switches and accepts only its own packed code. Windows also checks that code's integrity.

## Alerts

- Tokens never return to the page. If the server address changes, the secret must be typed again.
- HTTPS or encrypted mail only, valid certificates, no redirects. Addresses in the local network need your permission in a system window.
- Alerts are not end-to-end encrypted: the service that delivers them can read them.

## Updates

With an update key, each release carries a list of files signed with Ed25519. The signature and the SHA-512 sum are checked again right before installation, and older versions are refused. Without a key the program does not update itself.

## Limits

Ruznoma does not protect against:

- **Malware running under your user.** It can read the screen and the keyboard, or replace the program.
- **A weak password.** Someone who has the files can guess without the waiting time. A key file or the tie to the computer prevents that; an authenticator code does not.
- **A lost password and recovery key.** Nobody can restore the account.
- **Whoever hosts the web version.** They can change the program at any visit. Browser extensions can read the page.

The installers are not signed with a commercial certificate, and there has been no independent audit. Deleted files are not overwritten. Use full-disk encryption if others can reach the computer.
