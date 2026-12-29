# NoteApp

A modern, feature-rich text editor built with PyQt6, supporting multiple programming languages and advanced editing features. 🚀

## Features

### 📝 Advanced Editing
- ✨ Syntax highlighting for multiple languages (Python, SQL, Java, C++, JavaScript, Markdown)
- 📊 Line numbers with dark theme support
- 📂 Code folding for better organization
- 🎯 Smart brace matching
- ⚡ Auto-indentation for clean code
- 📏 Indentation guides
- 💡 Intelligent auto-completion
- 🔍 Current line highlighting

### 📁 File Operations
- 📄 New file creation
- 📂 Open existing files
- 💾 Save files
- 📋 Save As functionality
- Prompts before replacing unsaved edits and saves through a temporary file

### 👁️ View Features
- 🔍 Zoom In/Out capabilities
- 🎯 Reset Zoom option
- 📊 Status bar with:
  - Line/column position
  - File type detection
  - UTF-8 encoding indicator

### ✏️ Edit Operations
- ↩️ Undo/Redo support
- ✂️ Cut/Copy/Paste functionality
- 📋 Select All capability
- 🔍 Advanced Find Text

### ⌨️ Keyboard Shortcuts
| Shortcut | Function |
|----------|----------|
| Ctrl+N | New file |
| Ctrl+O | Open file |
| Ctrl+S | Save |
| Ctrl+Shift+S | Save As |
| Ctrl+Z | Undo |
| Ctrl+Y | Redo |
| Ctrl+X | Cut |
| Ctrl+C | Copy |
| Ctrl+V | Paste |
| Ctrl+A | Select All |
| Ctrl+F | Find Text |
| Ctrl++ | Zoom In |
| Ctrl+- | Zoom Out |
| Ctrl+0 | Reset Zoom |

## 🛠️ Technical Details

### Requirements
- 🐍 Python 3
- 🎨 PyQt6 >= 6.4.0
- 📝 QScintilla >= 2.14.0
- 🎯 pygments >= 2.15.1

### Installation
1. Clone the repository:
   ```bash
   git clone https://github.com/JaredJomar/Projects.git
   ```
2. Install dependencies:
   ```bash
   cd Projects/apps/NoteApp
   pip install -r requirements.txt
   ```
3. Run the application:
   ```bash
   python NoteApp_PyQt6.py
   ```

### 🔄 Legacy Version
A PyQt5 version is available in `NoteApp_PyQt5.py`, but it lacks the advanced features of the PyQt6 version.

Both versions use `file_operations.py` in the same directory and read and write UTF-8 text.

### File operation tests

Run each Qt version in its own process from this directory with Python 3.11 or later.

```bash
NOTEAPP_QT=5 python -m unittest test_file_operations
NOTEAPP_QT=6 python -m unittest test_file_operations
```

## 📜 License

[MIT](https://choosealicense.com/licenses/mit/)

---

<div align="center">
<img src="https://www.python.org/static/favicon.ico" alt="Python Icon">

**Current Version: v0.0.1**
</div>