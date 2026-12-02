# brotatodlc-web

Web port of Brotato Primal Dread. Open `index.html` to play; it loads the bundled game from `brotato-primal-dread.html`.

The Save Data panel exports and imports version 1 JSON save files, including files exported by the previous web build (Abyssal Terrors).

## Test save export

The browser test starts the actual game locally in headless Chromium with software WebGL, adds a temporary file to the game's browser filesystem, clicks **Export Save**, and checks the downloaded JSON. It uses an isolated browser context and does not change your normal browser save data.

Requirements: Node.js 20 or newer and Python 3.

```sh
npm ci
npm run test:install
npm test
```

`npm run test:install` installs Chromium and its Linux dependencies. Run these commands in each new Codespace before testing.

The same browser test runs on pushes and pull requests in GitHub Actions.
