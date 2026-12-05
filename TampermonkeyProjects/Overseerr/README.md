
---
# Request on Overseerr

Adds a button to Plex that opens an Overseerr search for the selected movie or TV show.

## Features

### 🎬 Overseerr Integration
- Adds a square Overseerr request button next to Plex action buttons
- Uses the official Overseerr icon for visual consistency
- Opens Overseerr search with the selected title in the URL
- Works on Plex web and local Plex server pages

### ⚡ Quick Search
- Auto-copies the title to clipboard for convenience
- Tooltip on hover for clear action

## Configure the destination

On a supported Plex page, open the Tampermonkey menu and choose **Configure Overseerr URL**. Enter an absolute `http://` or `https://` base URL, such as `https://media.example.com/overseerr`, without credentials, a query, or a fragment. The next button click uses the saved URL. Leave the field blank to restore `http://localhost:5055`.

The button opens the configured server's `/search?query=…` URL. The script's separate search-field autofill still runs only on pages covered by its existing Tampermonkey matches. The script does not submit a media request.

## Version History

### v0.0.2
- Added a saved Overseerr destination with HTTP(S) validation and a localhost default.

### v0.0.1
- Initial release
- Button styled to match other action buttons
- Icon and tooltip support
- Auto-fill search on Overseerr

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://user-images.githubusercontent.com/1066576/125193232-b41d8900-e28e-11eb-801b-3b643f672536.png" alt="Overseerr Icon" width="64">

**Current Version: 0.0.2**
</div>
