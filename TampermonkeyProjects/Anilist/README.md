
---
# AniList Send to TV Time

Add a TV Time button to AniList anime pages and carry the title into a TV Time search.

## Features

### 🎯 AniList to TV Time
- Adds a TV Time button only to AniList anime detail pages, with or without a title slug or trailing slash
- Copies the anime title when the button is used
- Opens the TV Time media search in a new tab and passes the title in the search URL

### 🔍 Search Assistance
- Fills the TV Time search with the AniList title
- Retries when the search interface loads late
- Supports TV Time search pages reached through the title button

### 🔄 Dynamic Page Support
- Watches for AniList content changes before adding the button
- Updates the button during single-page app navigation, including back and forward
- Observes TV Time pages while waiting for the search field

## Version History

### v0.0.3
- Isolate search tabs from the opening page.

### v0.0.2
- Supports anime detail URLs without a slug or trailing slash and removes the button when navigating away from an anime detail page

### v0.0.1
- Adds a TV Time button to AniList and fills TV Time search with the selected title

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

## Local browser fixture

With Google Chrome installed and Playwright available to Node, run
`node --test TampermonkeyProjects/Anilist/tests/handoff.test.cjs` from the repository root.
The fixture serves both pages inside an offline browser context and does not use real accounts or the system clipboard.

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=anilist.co" alt="AniList Icon">

**Current Version: 0.0.3**
</div>
