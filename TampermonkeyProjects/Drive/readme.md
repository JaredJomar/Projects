
---
# Drive PDF Download Bypass

A Tampermonkey userscript for PDF exports from Google Drive previews. Use it only for PDFs you are authorized to export.
It automatically scrolls through the pages, captures visible images, and generates a downloadable PDF.

For an authorized download, right-click the PDF in your Drive file list and choose **Download** when available. If downloading is restricted, ask the owner for download permission or an authorized copy. [Google Drive download help](https://support.google.com/drive/answer/2423534)

## Features

### 📄 PDF Generation
- Auto-scrolls the page to capture images
- Generates high-quality PDF from captures
- Real-time progress updates
- Stop button for manual control

### ⚙️ Smart Controls
- Customizable scroll delay
- Quality control for output
- Automatic image rescaling
- Cross-browser compatibility

### 🔧 Technical Features
- Blob URL image capture
- Canvas-based image processing
- Memory-efficient operation
- Asynchronous processing

## Version History

### v0.1.2
- Pin jsPDF to 4.2.1.

### v0.1.1
- Empty exports and PDF generation errors now show a dismissible message with Drive's supported download options.

### v0.1.0
- Initial release with core functionality
- Automatic page scrolling and capture
- Progress UI with stop button
- PDF generation and download
- Quality control and image rescaling

## Technical Details

- **Author**: JJJ
- **License**: [MIT](https://choosealicense.com/licenses/mit/)
- **Dependencies**: jsPDF

To check the error messages locally, open `tests/feedback.html` in Chromium. It exercises the actual userscript in a synthetic preview without connecting to Drive or downloading a PDF.

---

<div align="center">
<img src="https://www.google.com/s2/favicons?sz=64&domain=google.com" alt="Drive Icon" width="64">

**Current Version: 0.1.2**
</div>
