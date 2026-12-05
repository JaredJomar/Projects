# Twitch Enhancements tests

Run from `TampermonkeyProjects/Twitch` with Node.js 22 or newer:

```sh
npm ci
npx playwright install --only-shell chromium
npm test
```

The tests execute the unmodified userscript in Chromium against a local HTML
fixture. All page requests are intercepted, so no Twitch connection or login
is used. The fixture provides the Tampermonkey menu and settings storage, not
the settings dialog or its behavior.
