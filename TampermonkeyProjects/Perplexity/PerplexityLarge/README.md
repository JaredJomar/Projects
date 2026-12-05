
---
# Perplexity Large Chat

Expand the chat width in Perplexity for an enhanced reading experience with full-width text layout.

## Features

### 🎯 Chat Expansion
- Removes maximum width restrictions on chat container
- Uses the available chat column width for text content
- Enhanced readability for long conversations
- Responsive design adjustments

### 📱 Responsive Layout
- Automatic padding adjustments for different screen sizes
- Optimized for desktop viewing experience
- Maintains proper spacing and margins
- Cross-browser compatibility

### ⚡ Performance Features
- Lightweight CSS injection
- No performance impact on page loading
- Instant application on page load
- Memory-efficient implementation

## Version History

### v0.2
- Keeps the chat thread wide without overriding the shared `.max-w-full` utility on panels or attachments.

### v0.1
- Initial release
- Basic chat width expansion
- Responsive design implementation
- Cross-browser compatibility

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)
- **Implementation**: CSS injection via UserScript
- **Target**: Chat containers and message areas

## Layout check

Run `node --test TampermonkeyProjects/Perplexity/PerplexityLarge/tests/layout.test.mjs` from the repository root. Open `tests/layout.fixture.html` in a browser to verify the rendered widths before and after the userscript loads.

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=perplexity.ai" alt="Perplexity Icon">

**Current Version: 0.2**
</div>
