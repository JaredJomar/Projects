
---
# YourUpload Auto Downloader

Automate your YourUpload.com download experience with smart button detection and click automation.

## Features

### 🔄 Auto Download System
- Automatic first-stage and final download button activation
- Automatic retries with a linearly increasing delay (up to 5 attempts)
- On `/watch/<id>`, clicks only a single enabled green link to the same site's `/download` route
- On `/download`, clicks only a single enabled link or button with the `download` ID
- Cancels pending clicks when navigation changes the original URL
- Leaves clicks manual if the browser does not provide the Navigation API
- Real-time console logging feedback

## Technical Details

| Component | Implementation |
|---------|----------|
| Button Detection | Route-specific selectors that skip missing or ambiguous controls |
| Retry Logic | 5 attempts with a delay of 500 ms × attempt number between tries |
| Author | JJJ |
| License | MIT |

**Current Version: 0.0.2**

## Local regression fixture

Serve this directory over localhost and open `YourUpload.fixture.html` in a browser
with the Navigation API. The fixture cancels all click defaults and does not
visit YourUpload or download any files.

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=yourupload.com" alt="YourUpload Icon">
</div>
