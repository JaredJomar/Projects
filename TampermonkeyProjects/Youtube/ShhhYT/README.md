
---
# ShhhYT
---

Efficiently sets all YouTube channel notification settings to 'None/Ninguna' in bulk, with batch processing, smart auto-scroll, and a user-friendly control bar.

## Features

### 🤖 Smart Batch Processing
- Processes channel notification settings in batches
- Detects and skips already processed channels
- Handles dynamic/infinite scroll automatically
- Supports pause, resume, and manual start

### ⚡ UI & Automation
- Adds a floating status bar with Start and Pause/Resume buttons
- Real-time progress updates
- Visually marks processed channels (red button)
- No page reload required

### 🖥️ User Experience
- Works directly on YouTube's Subscriptions page
- Non-intrusive overlay
- Easy to control and monitor
- Designed for efficiency and safety

## Version History

### v0.0.2
- Closes notification menus after failed lookups and when paused.
- Reports completed and failed channels separately. Each channel gets at most two attempts per page load once its channel link is available. Pausing does not use up an attempt.
- Waits for Start before processing. Channels already set to None/Ninguna are marked complete without changing their setting.

### v0.0.1
- Initial release
- Batch processing of notification settings
- Pause/Resume and Start controls
- Auto-scroll and infinite scroll support
- Visual feedback for processed channels

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=youtube.com" alt="YouTube Icon">

**Current Version: 0.0.2**
</div>
