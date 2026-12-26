# May this project be open source?

Checked on 25 December 2026. This is a check by reading licences and terms, not legal advice.

**The code: yes.** It was written for this project and is under the MIT licence. No library with a licence that would force other terms (GPL and the like) is inside. The parts below allow being passed on, if their names and licences go with them. `docs/THIRD-PARTY.txt` does that, and each package contains it.

| Part | Terms | State |
|---|---|---|
| Electron, Chromium, Node.js; zxcvbn, qrcode-generator, ts-fsrs, @noble, buffer; Lucide icons | MIT, BSD, ISC | fine, named |
| Amiri Quran and Onest fonts | SIL Open Font License | fine, licence files are in the package |
| EFF word list, Quran text (quran-json) | CC BY | fine, named, change stated |
| Similar verses, feed list, Natural Earth map | CC0, public domain | fine |
| CoinGecko, Himalayas, Jobicy | free with a visible, linked name | done on the page and in Settings, About |
| News feeds | headlines with a link to the site, loaded by each user | usual use of a feed; a site can ask to be removed |

Found and removed on the way: the source held ten posts by users of quranreflect.com and a list of coin prices as first content. Now the program ships with none; both are loaded from their sites.

**To do before the first release**

1. **Translations of the Quran.** QuranEnc.com allows republishing if the text is not changed, the source and the version are named, and the newest version is used. An older copy had lost footnotes and signs, so it is not in this repository. The workflow "Quran translations" takes the originals with footnotes and version. `npm run release` refuses to work without them. English and Tajik are offered with a version. Russian is not at the moment, so it is left out.

**Better ask first**

2. **quranreflect.com** (posts) and **api.qurancdn.com** (recitations) belong to the Quran Foundation. Its developer terms ask for a free registration. Without it, take the posts out or ask for permission.
3. **shuroiulamo.tj** and **nbt.tj** publish no terms for programs that were found. The program asks rarely and names them. A short letter would make it certain.

**The author.** If your contract at work has a rule about inventions, side work or code written on company equipment, read it before you publish. Publishing under a new name does not change who holds the rights.

**The name.** Nobody searched the trademark registers for "Ruznoma". Do that before you print it on anything.
