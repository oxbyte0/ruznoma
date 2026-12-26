# For companies and administrators

## Install without questions

| System | Command |
|---|---|
| Windows, one user | `Ruznoma-windows-10-11.exe /S` |
| Windows, all users | `Ruznoma-windows-10-11.exe /S /allusers` |
| Debian, Ubuntu | `sudo apt install -y ./Ruznoma-linux.deb` |

On Windows older than 10 the installer changes nothing and ends with code 10.

`ruznoma --self-test` checks the engine, the page, encryption and saving in a temporary folder, prints one line of JSON and ends with 0 or 1. On Windows add `--self-test-file=C:\path\result.txt`.

## Rules for all users of a computer

The rules lie in a file that only an administrator can write:

| System | File |
|---|---|
| Windows | `C:\Program Files\Ruznoma\policy.json` |
| Linux | `/etc/ruznoma/policy.json` |
| Mac | `/Library/Application Support/Ruznoma/policy.json` |

```json
{
  "updates": false,
  "alerts": ["email", "matrix"],
  "alertHosts": ["mail.example.org", "*.example.org"],
  "localNetwork": false,
  "alertsWhileLocked": false,
  "lockMinutes": 5,
  "vaultMinutes": 1,
  "plainExport": false,
  "passwordExport": false,
  "ownFeeds": false,
  "guest": false
}
```

| Rule | Without it | Meaning |
|---|---|---|
| `updates` | `true` | The program updates itself. Set `false` if you hand out versions yourself |
| `alerts` | all | Places that alerts may go to; `[]` for none |
| `alertHosts` | any | Servers for mail, Matrix, Gotify, ntfy and webhooks |
| `localNetwork` | `true` | Alerts to addresses in the own network |
| `alertsWhileLocked` | `true` | Alerts go on while the account is locked |
| `lockMinutes`, `vaultMinutes` | `0`, the person decides | The longest time without use |
| `plainExport`, `passwordExport` | `true` | Saving items or passwords without, or at all |
| `ownFeeds` | `true` | News addresses that are not in the list of the program |
| `guest` | `true` | The guest view |

The main process keeps to the rules, so the page cannot go around them. A file with a mistake does not mean "no rules": the strictest ones count until it is repaired, and the log says why. The settings show the person that rules are in force.

## What goes over the network

Nothing goes to the maintainers. The program contacts the sites named in the [manual](MANUAL.md#questions). With `"updates": false`, `"alerts": []` and prayer times and automatic news switched off by the person, it needs no network.

## Check a release

```
sha256sum -c SHA256SUMS.txt
gh attestation verify Ruznoma-linux.deb --repo oxbyte0/ruznoma
```

`sbom.cdx.json` lists all parts in CycloneDX form. Passwords cannot be recovered by an administrator; the recovery key of the person is the only other way in.

There is no central administration, no single sign-on and no shared accounts. The program is for one person on one or several computers.
