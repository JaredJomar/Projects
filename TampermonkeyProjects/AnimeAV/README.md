
---
# AnimeAV Auto Server Selector

Improve your AnimeAV viewing experience with automatic language and video-server selection.

## Features

### 🎦 Video Selection
- Automatically selects your preferred language
- Selects your preferred video server
- Remembers your choices across sessions
- Supports dynamically loaded playback options

### 🎬 Playback Automation
- Applies your saved choices when the page is ready
- Applies the exact saved language and server once per episode as options load
- Leaves the site's selection alone if the preferred option is missing
- Keeps manual server choices for the current episode
- Works with AnimeAV video pages

### ⚙️ Smart Settings
- F2 hotkey for quick access
- Separate language and server preferences
- Persistent settings
- Escape key and outside-click closing

## Keyboard Controls

| Key | Function |
|-----|----------|
| F2 | Open/close settings |
| Escape | Close settings |

## Settings

Access the settings panel with F2 to customize:
- Audio and subtitle language
- Preferred video server
- Automatic selection preferences

## Regression fixture

Serve this directory over HTTP and open `tests/episode.fixture.html` in a browser to run the episode transition checks.

## Version History

### v0.0.2
- Keep saved preferences across episode navigation without clicking old controls or retrying a selection
- Preserve manual choices and keep unavailable preferences visible in settings

### v0.0.1
- Initial AnimeAV release
- Added automatic language selection
- Added automatic video-server selection
- Added F2 settings panel

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=animeav1.com" alt="AnimeAV Icon">

**Current Version: 0.0.2**
</div>
