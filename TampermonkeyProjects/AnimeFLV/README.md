
---
# AnimeFLV Enhancements

Enhance your AnimeFLV experience with automatic video provider selection and improved navigation features.

## Features

### 🎦 Provider Selection
- Automatically selects your preferred video provider
- Remembers settings across sessions
- Quick access provider menu
- Responsive and modern interface

### 📱 Navigation Controls
- Floating "Page Up" button
- Smooth scroll functionality
- Animated visual feedback
- Cross-browser compatibility

### ⚙️ Smart Settings
- F2 hotkey for quick access
- Clean and modern interface
- Persistent preferences
- Error-resilient system

## Keyboard Controls

| Key | Function |
|-----|----------|
| F2 | Open/close the provider menu on an episode page, outside editable fields |

On episode pages, the floating **Page Up** button scrolls to the top.

## Settings

Use F2 on an episode page to choose a default video provider.

## Regression test

Run `node --test TampermonkeyProjects/AnimeFLV/tests/episode-lifecycle.test.mjs` from the repository root.
Set `CHROMIUM_PATH` to your Chromium or Chrome executable if `chromium` is not on your PATH.

## Version History

### v0.2.3
- Drop the unused menu permission.

### v0.2.2
- Keep provider selection, F2, and the Page Up button tied to the active episode.
- Cancel pending selection when navigating or replacing providers, and ignore F2 in editable fields.

### v0.2.1
- Enhanced error handling system
- Improved initialization process
- Added responsive design elements
- Updated menu styling

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=animeflv.net" alt="AnimeFLV Icon">

**Current Version: 0.2.3**
</div>
