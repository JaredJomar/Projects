
---
# InstaHop

A lightweight userscript for quick Instagram account switching with a single button.

## Features

### 🔄 Account Switching
- Switch between Instagram accounts instantly
- Visual indicator for current active account
- Seamless transition between profiles
- One-click access to multiple accounts

### ⚙️ Management Interface
- Add/remove accounts with intuitive UI
- Custom display names for each account
- Persistent storage across sessions
- Easy account configuration

### 🎨 Clean Design
- Matches Instagram's aesthetic
- Compact dropdown menu
- Non-intrusive button placement
- Responsive and mobile-friendly layout

## Configuration

The script uses a simple account configuration array:
```javascript
const defaultAccounts = [
    { username: "account1", displayName: "Personal" },
    { username: "account2", displayName: "Work" },
    { username: "account3", displayName: "Photography" }
    // Add more accounts as needed
];
```

## Version History

### v0.0.2
- Distinguish a removed account, an unavailable switch control, and an Instagram sign-in or verification prompt.
- Resume a switch at most once in the same tab without automatically filling the login form after a redirect.
- Ignore duplicate selections during a switch without changing saved accounts or options.

### v0.0.1
- Initial release
- Account switching functionality
- Account management interface
- Local storage integration
- Custom display names

## Technical Details
- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)
- **Dependencies**: Tampermonkey

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=instagram.com" alt="Instagram Icon">

**Current Version: 0.0.2**
</div>