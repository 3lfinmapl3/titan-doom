# Legacy prototype (v0.4)

The original portrait prototype, kept for reference while v1.0 is rebuilt.
Nothing in here is used by the new build.

- `prototype/` – plain HTML5 canvas game (`data.js`, `art.js`, `game.js`, `ui.js`).
  Open `prototype/index.html` through any static server to play it.
  `prototype/test/harness.js` has the balance bot and simulation runner.
- `android/` – Gradle-free WebView wrapper and `build.ps1`, which packs
  `../prototype` into a debug APK with the Android SDK build-tools.

Tuning values in `prototype/data.js` (ships, supers, aliens, prices) are the
starting point for the v1.0 data files.
