
---
# YouTube Channel AutoPlaylist Generator

Generate custom playlists from any YouTube channel with automatic categorization of videos and Shorts, plus flexible sorting options.

## Features

### 🤖 Smart Video Organization
- Automatically fetches all videos from a YouTube channel
- Separates content into Videos and Shorts based on duration
- Supports channels with large video collections
- Real-time progress tracking during fetches

### 🎮 Playlist Management
- Create three distinct playlists: All, Videos, and Shorts
- Sort videos by newest or oldest first
- Click any video to watch directly
- View video counts for each category

### ⚙️ Configuration
- Store YouTube Data API key securely
- Resolve the channel from the current YouTube page
- Easy-to-use menu commands
- Dark theme support

### 🛡️ Privacy & Security
- API key stored in Tampermonkey settings
- No data shared with third parties
- Local video categorization
- Safe and secure authentication

## Version History

### v0.0.3
- Render API errors as text and request API data without browser cookies.

### v0.0.2
- Reports malformed API responses and network timeouts without leaving the loading chip visible.
- Uses the current URL for channel selection and resolves @handles exactly, even when page metadata still describes the last channel.
- Retries a lookup on a later visit if the previous lookup failed.
- Discards results from earlier visits so that a delayed response cannot overwrite the current channel controls.

### v0.0.1
- Initial release
- YouTube Data API v3 integration
- Video/Shorts categorization
- Customizable sorting options
- Progress tracking for large channels
- Dark theme support

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)
- **API**: YouTube Data API v3
- **Dependencies**: None (Plain JavaScript)

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=youtube.com" alt="YouTube Icon">

**Current Version: 0.0.3**
</div>
