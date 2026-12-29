
---
# Fast Search

Enhance your browsing experience with quick search shortcuts across multiple platforms using a modern React-based interface.

## Features

### 🔍 Quick Search
- Search across multiple platforms instantly
- Type shortcut only to visit site homepage
- Smart auto-suggestions
- React-based modern interface
- Keyboard-driven navigation

### ⌨️ Shortcuts System
- Platform-specific shortcuts
- Multi-platform gaming search
- Social media quick access
- Entertainment platforms

### ⚡ Smart Access
- Insert key for instant activation
- ESC to close interface
- Tailwind-inspired design
- Cross-browser compatibility

## Keyboard Controls

| Key | Function |
|-----|----------|
| Insert | Open search in the top-level page when focus is outside an editable field |
| ESC | Close interface |

Fast Search does not intercept Insert inside embedded frames.

## Search Shortcuts

| Category | Shortcut | Platform |
|----------|----------|-----------|
| **Search** | `a` | Amazon |
| | `g` | Google |
| | `b` | Bing |
| | `d` | DuckDuckGo |
| | `gs` | Google Scholar |
| | `gi` | Google Images |
| | `ar` | Internet Archive |
| | `way` | Wayback Machine |
| | `w` | Wikipedia |
| | `p` | Perplexity |
| **Coding** | `gh` | GitHub |
| | `so` | Stack Overflow |
| | `gf` | Greasy Fork |
| **Social** | `r` | Reddit |
| | `li` | LinkedIn |
| | `t` | Twitch |
| | `x` | Twitter |
| | `f` | Facebook |
| | `i` | Instagram |
| | `pi` | Pinterest |
| | `tu` | Tumblr |
| | `q` | Quora |
| | `sc` | SoundCloud |
| | `y` | YouTube |
| | `tk` | TikTok |
| | `fi` | Find That Meme |
| | `sp` | Spotify |
| **Gaming** | `steam` | Steam |
| | `epic` | Epic Games |
| | `gog` | GOG |
| | `ubi` | Ubisoft |
| | `g2` | G2A |
| | `cd` | CDKeys |
| | `ori` | Origin |
| | `bat` | Battle.net |
| **Entertainment** | `c` | Cuevana |
| | `lm` | LookMovie (Movies) |
| | `ls` | LookMovie (Shows) |

## Version History

### v0.1.8
- Pin both React dependencies to 17.0.2. Clear the old selection cache and stop saving selected text on right-click.

### v0.1.7
- Run Fast Search only in the top-level page so embedded frames cannot open their own search panels.

### v0.1.6
- Added Spotify search integration
- Added help button (❔)
- Performance & Structure Improvements
    - Code organization: Separate functions for better maintainability
    - React optimization: Added memoization with `React.memo()`
    - Optimized component rendering
- Feature Enhancements
    - Added keyboard navigation (arrow keys)
    - Added selection search capability
    - Added context menu integration
    - Implemented autofill with search engines
- UI Improvements
    - Optimized memory management

### v0.1.5
- Added React-based search interface with Tailwind-inspired styling
- Implemented smart homepage navigation and auto-suggestions
- Added toggle switch for opening in current tab or new window
- Improved UI accessibility and quick closure with ESC key
- Type shortcut without query to visit main site
- Improved URL parsing and handling
- Bug fixes and performance improvements

## Browser regression test

Serve this directory over HTTP and open `tests/frames.html` in a browser. The fixture runs the real script and React UI in the page and two embedded frames (same-origin and sandboxed). All eight checks should report `PASS`.

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://th.bing.com/th/id/OUG.FC606EBD21BF6D1E0D5ABF01EACD594E?rs=1&pid=ImgDetMain" alt="Search Icon" width="64">

**Current Version: 0.1.8**
</div>
