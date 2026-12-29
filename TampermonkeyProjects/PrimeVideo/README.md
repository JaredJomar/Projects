
---
# Prime Video Enhancements

Enhance your Prime Video experience with automatic intro skipping, ad management, and smart fullscreen features.

## Features

### ⏭️ Auto Skip
- Automatic recap skipping
- Smart intro detection
- Ad skip automation
- Seamless viewing experience

### 🎬 Playback Control
- Auto fullscreen mode
- Smart screen management
- ESC key functionality
- Consistent settings

### ⚙️ Smart Settings
- F2 hotkey for quick access
- Easy toggle controls
- Persistent preferences
- Netflix-style interface

## Keyboard Controls

| Key | Function |
|-----|----------|
| F2 | Open settings during playback, or close the open settings dialog |
| ESC | Close the settings dialog, or exit player fullscreen |

Shortcuts ignore editable fields and unrelated page controls. The Tampermonkey menu can still open settings without a player.

## Settings

Access the settings panel (F2) to customize:
- Recap/intro skip behavior
- Ad skip preferences
- Fullscreen options
- Playback settings

## Shortcut Fixture

With Playwright and its Chromium browser installed, run `node --test TampermonkeyProjects/PrimeVideo/tests/shortcuts.test.mjs` from the repository root. The test intercepts Amazon URLs locally and doesn't require an account. Set `CHROMIUM_PATH` to use a local Chrome or Chromium executable.

## Version History

### v0.2.7
- Remove the unused jQuery dependency.

### v0.2.6
- Restored F2 when Prime Video focuses the web player or its playback controls.

### v0.2.5
- Limited F2 and Escape to playback and settings, so they no longer interfere with browsing or editing.

### v0.2.4
- Added support for Prime Video's localized Spanish intro-skip button
- Added Spanish recap button selectors for `Omitir resumen`, `Saltar resumen`, and `Resumen`

### v0.2.3
- Updated recap skipping to detect Prime Video's new Skip Recap button markup

### v0.2.2
- Updated settings UI to Netflix style
- Enhanced toggle switch design
- Improved user experience
- Refined interface elements

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=amazon.com" alt="Prime Video Icon">

**Current Version: 0.2.7**
</div>
