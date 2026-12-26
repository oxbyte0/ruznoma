# Releasing

## Once

```
npm run release:setup
git commit -am "Set up updates" && git push
```

This creates the key that signs updates in `~/.ruznoma-update-key`, stores it as the repository secret `UPDATE_KEY`, and writes the public half to `package.json`. Keep a copy of the key file: installed programs trust only this key. A fork empties `update.key` in `package.json` and runs the same command.

Without a key a release is still published, but installed programs do not update themselves.

## Each release

```
git pull
npm run release -- minor      # or patch, major, 1.2.3
```

The command runs the tests, raises the version, updates `CHANGELOG.md` and pushes a tag. GitHub then builds the packages, starts each one on its own system, and publishes them with checksums, a list of components and a proof of origin. If a package does not start, nothing is published.

A line in the changelog with the word "urgent" makes installed programs take the version at once instead of within two days. To withdraw a release, delete it on GitHub and publish a higher version.

The workflow "Release" can also be started by hand in Actions. It builds and tries the packages, and publishes the version in `package.json` if "publish" is ticked.

## Quran translations

The workflow "Quran translations" loads the current texts from QuranEnc.com. Its terms require unchanged text with the source and version named.
