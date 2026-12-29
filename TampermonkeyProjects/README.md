# Tampermonkey userscripts

Each entry links to its own README. The notes record a static maintenance pass: proposed browser checks are not claims that the live sites currently work or fail.

| Userscript | Result or next check |
| --- | --- |
| [AniList Send to TV Time](Anilist/README.md) | Verify both AniList title URL forms, including URLs without a slug, and the title handoff in a new tab. |
| [AnimeAV Auto Server Selector](AnimeAV/README.md) | Test episode navigation while keeping the preferred language and server. |
| [AnimeFLV Enhancements](AnimeFLV/README.md) | Verify the server observer and shortcuts after moving between title and episode routes. |
| [Apple TV Enhancements](AppleTV/README.md) | Verify the two polling callbacks are needed only during playback and measure their idle cost. |
| [ChatGPT Delete Chat Shortcut](ChatGPT/README.md) | Check that one Delete press emits one shortcut and preserves the site's confirmation. The handler ignores composition, editors, and open modal dialogs. |
| [Disney Plus Enhancements](DisneyPlus/readme.md) | Check whether the mutation observer and polling timers duplicate skip actions. |
| [Drive PDF Download Bypass](Drive/readme.md) | Reviewed metadata and syntax. No changes to download restrictions. |
| [Fast Search](FastSearch/README.md) | Fixed version formatting in the README. Verify activation separately in top-level pages and embedded frames. |
| [GitHub Nav Enhancements](Github/README.md) | Check that Turbo navigation inserts one button without retaining the previous toolbar. |
| [CleanGram](Instagrams/CleanGram/README.md) | Measure the periodic and mutation-triggered scans on a long feed. |
| [InstaHop](Instagrams/InstaHop/README.md) | Check the account switcher with missing and expired saved account state in a fixture. |
| [JKAnime Auto Server Selector](JKAnime/README.md) | Check that an unavailable server does not lead to repeated reloads. |
| [LookMovie Close Ads](LookMovie/Readme.md) | Preserve v0.6.4. Use a fixture containing both promotion types for regression coverage. |
| [Netflix Enhancements](Netflix/readme.md) | Verify skip observation stops doing unnecessary work outside the player. |
| [Auto Click I'm not a robot](NotARobot/readme.md) | Removed the broad checkbox fallback to avoid unrelated controls. |
| [Outlook Smart Email Filter Manager](Outlook/readme.md) | Verify filter retries cancel on mailbox navigation, without clicking the old mailbox's controls. |
| [Request on Overseerr](Overseerr/README.md) | Validate the Plex title handoff and documented Overseerr host settings with a local instance. |
| [Perplexity Delete Thread](Perplexity/DeleteThread/README.md) | Restrict confirmation and cancellation to the deletion dialog before testing with an expendable thread. The offline fixture also checks unrelated controls. |
| [Perplexity Large Chat](Perplexity/PerplexityLarge/README.md) | Check whether global width overrides affect non-chat views. |
| [Prime Video Enhancements](PrimeVideo/README.md) | Verify playback and settings keyboard shortcuts on supported Amazon routes. |
| [Serieslan Enhancements](Serieslan/README.md) | Verify shortcuts do not activate when typing in page controls. |
| [Media Tracker Sender](Simkl/README.md) | Check title and external destination selection on each configured host. |
| [Twitch Enhancements](Twitch/README.md) | Run the Playwright regression suite with npm test from the Twitch directory. |
| [HTML5 Video Player Speed Control](VideoPlayer/readme.md) | Fixed missing/storage-blocked videos, playback rate restoration and listener cleanup in v0.2.1. |
| [YourUpload Auto Downloader](YourUpload/README.md) | Corrected the README to describe linear retries. Verify the initial selector identifies only the intended button. |
| [YouTube AutoPlaylist](Youtube/AutoPlaylist/README.md) | Fixed request failures and stale previous-channel fallback in v0.0.2. |
| [ShhhYT](Youtube/ShhhYT/README.md) | Check that failed menu lookups do not leave an open menu or repeatedly process the same channel. |
| [YouTube Enhancements](Youtube/YouTube%20Enhancements/readme.md) | Run the Vitest suite and npm run test:browser for transitions between a watch page and Shorts. |
| [YouTube AdBlock Ban Bypass](Youtube/YouTubeAdBlockBanBypass/readme.md) | Reviewed metadata and syntax. No changes to restriction bypass. |
| [YouTube Playlist Dialog Enhancer](Youtube/YouTubePlaylistDialogEnhancer/README.md) | v0.0.5 removes positioning polling and fixes stale autofill, native row visibility, accent matching, and narrow-window sizing. |
| [YouTube Subscription Visibility Manager](Youtube/YouTubeSubscriptionVisibilityManager/README.md) | Test that failed batch operations clearly report partial progress before retrying writes. |

## Local checks

Run these commands from the repository root. The first checks each tracked userscript's syntax, metadata and README version, plus the two scripts' regression cases, without contacting the supported sites.

```sh
node --test TampermonkeyProjects/tests/*.test.mjs
npm --prefix "TampermonkeyProjects/Youtube/YouTube Enhancements/tests" ci
npm --prefix "TampermonkeyProjects/Youtube/YouTube Enhancements/tests" test
```

### Offline Chromium checks

Run from the repository root with Node.js 22.22.2 or newer on the 22.x line,
24.15.0 or newer on the 24.x line, or Node.js 26+. Install the test packages
and browser once. The tests intercept browser requests and serve local fixtures,
including the pinned React scripts used by FastSearch. They use fresh browser
contexts and require no site accounts.

```sh
cd TampermonkeyProjects/tests
npm ci
npx playwright install chromium --only-shell
npm test
```
