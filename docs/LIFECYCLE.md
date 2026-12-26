# Life of a version

How a change becomes a release, and what holds it up on the way. It follows the practice groups of the NIST Secure Software Development Framework (SP 800-218; version 1.2 was a public draft when this was written) and the Open Source Project Security Baseline of the OpenSSF. No outside body has checked the project against either of them.

| Stage | What happens | Where |
|---|---|---|
| Plan | One list of ideas with a decision and a reason for each | `docs/PLAN.md` |
| Design | What has to be protected, from whom, and what is not | `docs/SECURITY.md` |
| Write | No library in the running program besides Electron. Input is checked in the main process. A text exists in three languages | `CONTRIBUTING.md` |
| Fetch parts | Exact versions from the lock file; install scripts are off; a new version of a part waits several days, because most poisoned packages are found within hours or days | `.npmrc`, `.github/dependabot.yml` |
| Test | Unit tests on Linux, Windows and Mac; all screens in a browser; the web version from start to end | `test.yml` |
| Break | Fuzzing with a new seed each time; the program killed while it writes; a full disk; a server that lies, stalls and floods; years of data | `test/fuzz.test.js`, `test/hard/` |
| Look | CodeQL and OpenSSF Scorecard each week and with each change | `scan.yml` |
| Build | On GitHub from a tag, with actions named by their exact commit | `release.yml` |
| Try | Each package is installed on its own system and checks itself. If one does not start, nothing is published | `release.yml`, `src/selftest.js` |
| Sign | In a job of its own that runs no code from npm: a signed list of files, a proof of origin, a list of parts | `scripts/release.js` |
| Hand out | To all copies within 48 hours, one after another. A line in the changes with the word "urgent" lets all take it at once | `src/update.js` |
| Take back | Delete the release on GitHub: copies that have not had their turn keep the old version. Then publish a higher version with the repair. Copies never go back to an older one by themselves | GitHub |
| End | Only the newest version gets repairs. A system that no longer gets fixes from its engine is dropped, and the installer says why | `README.md`, Install |

## A security problem

1. The report comes in private (`SECURITY.md`). Answer within three days.
2. Write a test that shows it. Look for the same mistake elsewhere.
3. Repair, release with "urgent", publish an advisory on GitHub that names the versions, the damage and the finder.
4. Add it to `docs/AUDIT.md` with the test that now guards it.
5. If the signing key may be known to others: remove the secret, take the releases down, tell the users. Installed copies trust only the old key, so everyone has to install a version with a new key by hand.

## Laws

The Cyber Resilience Act of the European Union puts duties on those who sell products with software. A project that earns nothing from it is mostly outside, and one that is offered in the course of business is not. Donations alone are usually not business, but selling support, a paid version or using the program to sell something can be. This is not legal advice: ask a lawyer before you earn money with the project in the EU.
