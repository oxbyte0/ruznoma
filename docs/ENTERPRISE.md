# Deployment

## Silent installation

| System | Command |
|---|---|
| Windows, one user | `Ruznoma-windows-10-11.exe /S` |
| Windows, all users | `Ruznoma-windows-10-11.exe /S /allusers` |
| Debian, Ubuntu | `sudo apt install -y ./Ruznoma-linux.deb` |

On Windows older than 10 the installer changes nothing and ends with code 10.

`ruznoma --self-test` checks the engine, the page, encryption and saving in a temporary folder, prints one line of JSON and ends with 0 or 1. On Windows add `--self-test-file=C:\path\result.txt`.

## Policy

An administrator can set rules for all users of a computer in one file:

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

| Rule | Default | Meaning |
|---|---|---|
| `updates` | `true` | The program updates itself. Set `false` if you hand out versions yourself |
| `alerts` | all | Places that alerts may go to; `[]` for none |
| `alertHosts` | any | Servers for mail, Matrix, Gotify, ntfy and webhooks |
| `localNetwork` | `true` | Alerts to addresses in the own network |
| `alertsWhileLocked` | `true` | Alerts go on while the account is locked |
| `lockMinutes`, `vaultMinutes` | `0`, the user decides | The longest time without use |
| `plainExport`, `passwordExport` | `true` | Unencrypted export of items; any export of passwords |
| `ownFeeds` | `true` | News addresses that are not in the list of the program |
| `guest` | `true` | The guest view |

If the file has a mistake, the strictest rules apply until it is repaired; the log names the reason. Users see in Settings that a policy is active.

## Network

Nothing is sent to the maintainers. The [manual](MANUAL.md#questions) lists the sites the program contacts. It works without a network.

## Verify a release

```
sha256sum -c SHA256SUMS.txt
gh attestation verify Ruznoma-linux.deb --repo oxbyte0/ruznoma
```

`sbom.cdx.json` lists all components in CycloneDX format.

## Not available

Central administration, single sign-on, shared accounts, and password recovery by an administrator.
