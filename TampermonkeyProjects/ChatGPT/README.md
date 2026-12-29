
---
# ChatGPT Delete Chat Shortcut

Map the Delete key to ChatGPT's Ctrl+Shift+Delete chat deletion shortcut when you're not using an editing control.

## Features

### ⌨️ Delete Shortcut
- Sends one Ctrl+Shift+Delete event on the initial unmodified Delete keydown
- Ignores key release and auto-repeat when Delete is held
- Ignores Delete presses with modifier keys already held
- Leaves Delete behavior unchanged in text inputs and editing controls
- Leaves the confirmation step to ChatGPT

### 🔄 Page Navigation Support
- Reattaches the shortcut after ChatGPT single-page navigation
- Initializes the listener when the page is ready

## Keyboard Controls

| Key | Function |
| --- | --- |
| `Delete` | Trigger ChatGPT's Ctrl+Shift+Delete chat shortcut outside editing controls |

## Version History

### v0.0.3
- Leave Delete alone during text composition, editing inside shadow roots, and modal dialogs. Keep one listener across navigation.

### v0.0.2
- Fixes duplicate shortcut dispatches from a single Delete press

### v0.0.1
- Maps Delete to the ChatGPT chat deletion shortcut
- Reattaches the shortcut after in-app navigation

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=chatgpt.com" alt="ChatGPT Icon">

**Current Version: 0.0.3**
</div>
