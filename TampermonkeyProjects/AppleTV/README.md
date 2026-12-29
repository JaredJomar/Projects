
---
# Apple TV Enhancements

Automate common Apple TV playback actions, including skipping segments, starting the next episode, and entering fullscreen.

## Features

### 🎬 Playback Automation
- Automatically skips recaps and intros when available
- Starts the next episode when the next-episode control appears
- Can automatically enter fullscreen
- Checks for playback actions only while video is playing

### ⚙️ Playback Settings
- Toggle recap skipping, intro skipping, next episode, and fullscreen separately
- Open or close the settings dialog with F2
- Save preferences through the settings dialog or Tampermonkey menu
- Settings are enabled by default

## Keyboard Controls

| Key | Function |
| --- | --- |
| `F2` | Open or close settings |
| `Escape` | Exit fullscreen |

## Settings

The settings dialog lets you enable or disable recap skipping, intro skipping, next-episode playback, and automatic fullscreen. Each option is enabled by default.

## Version History

### v0.0.3
- Remove the unused jQuery dependency.

### v0.0.2
- Stops playback checks when video is not playing and cancels pending next-episode clicks when the player is removed

### v0.0.1
- Adds playback skipping, next-episode playback, fullscreen, and configurable settings

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=tv.apple.com" alt="Apple TV Icon">

**Current Version: 0.0.3**
</div>
