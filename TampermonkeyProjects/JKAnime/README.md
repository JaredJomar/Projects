
---
# JKAnime Auto Server Selector

Enhance your JKAnime experience with automatic server selection and player-prompt handling.

## Features

### 🎦 Server Selection
- Makes at most one automatic selection per episode in the current tab, even after a reload
- Gives your preferred server up to five seconds to appear, then tries the built-in Mega fallback if available
- Stops if neither server is available or you select a server manually
- Remembers your preference across sessions
- Supports dynamically loaded server controls

### 🎬 Player Automation
- Handles the player’s dismiss control once and leaves risk prompts for manual review
- Runs inside the JKAnime player iframe
- Prevents repeated clicks on handled buttons

### ⚙️ Smart Settings
- F2 hotkey for quick access
- Validated server preferences
- Persistent preferences
- Escape key and outside-click closing

## Keyboard Controls

| Key | Function |
|-----|----------|
| F2 | Open/close settings |
| Escape | Close settings |

## Settings

Press F2 to save your preferred video server. Saving does not reload the episode or restart its automatic selection. The preference is used for the next automatic selection, and Mega fallback never changes it. You can still use the site's server controls at any time.

## Version History

### v0.0.3
- Limit prompt handling to one visible player control for five seconds. Leave risk warnings and unrelated buttons alone.

### v0.0.2
- Bounded episode auto-selection, with Mega fallback and manual selection preserved
- Saving the preferred server no longer reloads the page

### v0.0.1
- Initial release
- Added automatic server selection
- Added player-prompt automation
- Added F2 settings panel

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=jkanime.net" alt="JKAnime Icon">

**Current Version: 0.0.3**
</div>
