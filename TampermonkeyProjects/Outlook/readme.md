
---
# Outlook Smart Email Filter Manager

Enhance your Outlook Web App experience with quick email filter management and additional quality-of-life improvements.

## Supported Outlook Sites

- Outlook on the web (`outlook.office.com`)
- Outlook.com (`outlook.live.com`)
- Microsoft 365 Outlook (`outlook.cloud.microsoft`)

## Features

### 📨 Filter Management
- Quick filter selection popup
- Instant filter application
- Persistent filter preferences
- Automatic application when the inbox loads or the selected folder changes
- Retry handling while Outlook loads its filter controls
- Light and dark theme support
- Modern popup with status feedback

### 🔄 Account Management
- Quick account switching with Alt+S
- Support for multiple Outlook accounts
- Seamless account transitions

### 🚫 Ad Management
- Automatic ad removal
- Continuous ad blocking
- Clean interface maintenance
- Removes matching ad elements as Outlook updates the page

### ⚡ Quick Access
- F2 hotkey for filter menu
- Left/Right arrows for email navigation
- Alt+S for account switching
- Clean popup interface

## Keyboard Controls

| Key | Function |
|-----|----------|
| F2 | Open/close filter menu |
| ← | Previous email |
| → | Next email |
| Alt+S | Switch account |
| ESC | Close filter menu |

## Available Filters

- Unread
- All
- Flagged
- To me
- Has files
- Mentions me

## Version History

### v0.0.7
- Remove hardcoded email addresses and `login_hint` from account switching.
- Ignore keyboard shortcuts inside editable fields, during IME composition, or with unexpected modifier keys.
- Ignore Arrow navigation inside open menus, dialogs, listboxes, and comboboxes.
- Ignore repeated `F2` and `Alt+S` keydown events.
- Guard `localStorage` access and validate stored filter values against `FILTER_OPTIONS`.

### v0.0.6
- Reapply the saved filter when the selected folder changes, even if the URL stays the same.
- Apply the saved filter in the final folder after rapid navigation without pressing F2.
- Cancel pending filter attempts when changing folders, leaving the mailbox, or selecting a different filter.

### v0.0.5
- Keep only the latest filter attempt and cancel pending work when changing mailboxes or replacing the filter popup.
- Apply filters only when Outlook explicitly links the filter menu to its button. If Outlook exposes no link, the script leaves the menu untouched.
- After navigation during a menu opening, wait for the outgoing menu to clear. If Outlook never exposes that menu, reload the mailbox to resume script filtering.

### v0.0.4
- Includes filter selection, keyboard navigation, account switching, and ad cleanup

### v0.0.3
- Added account switching functionality
- Implemented automatic ad removal
- Enhanced route handling
- Improved account detection

### v0.0.2
- Added email navigation with arrow keys
- Improved filter detection
- Fixed route handling
- Better error handling

### v0.0.1
- Initial release with filter popup
- Added keyboard shortcuts
- Implemented persistent settings
- Created modern interface

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)
- **Version**: 0.0.7

### Local regression test

Run `node TampermonkeyProjects/Outlook/tests/serve-fixture.mjs` from the repository root and open the printed loopback URL in Chromium. The fixture runs against a simulated mailbox under Trusted Types and reports PASS or FAIL on the page. It does not connect to Outlook.

With Playwright and its Chromium installed, run `node --test TampermonkeyProjects/Outlook/tests/mailbox.test.mjs` to assert the same results. Set `PLAYWRIGHT_MODULE` to the module path if using a global installation.
---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=office.com" alt="Outlook Icon">

**Current Version: 0.0.7**
</div>
