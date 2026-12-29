"""Run in separate processes with NOTEAPP_QT=5 and NOTEAPP_QT=6."""

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
QT6 = os.environ.get("NOTEAPP_QT", "6") == "6"
if QT6:
    import NoteApp_PyQt6 as editor
else:
    import NoteApp_PyQt5 as editor

buttons = editor.QMessageBox.StandardButton


class FileTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = editor.QApplication.instance() or editor.QApplication([])
        cls.config = tempfile.TemporaryDirectory()
        cls.addClassCleanup(cls.config.cleanup)
        settings = editor.QtCore.QSettings
        settings.setDefaultFormat(settings.Format.IniFormat)
        settings.setPath(settings.Format.IniFormat, settings.Scope.UserScope, cls.config.name)

    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "notes.txt"
        self.window = editor.NoteApp()
        self.addCleanup(self.window.deleteLater)
        self.widget = self.window.text_editor
        self.document = self.widget if QT6 else self.widget.document()
        self.error = self.enterContext(patch.object(editor.QMessageBox, "critical"))
        self.prompt = self.enterContext(patch.object(editor.QMessageBox, "warning", return_value=buttons.Cancel))
        self.open = self.enterContext(patch.object(editor.QFileDialog, "getOpenFileName", return_value=(str(self.path), "")))
        self.save = self.enterContext(patch.object(editor.QFileDialog, "getSaveFileName", return_value=(str(self.path), "")))

    def text(self):
        return self.widget.text() if QT6 else self.widget.toPlainText()

    def edit(self):
        if QT6:
            self.widget.insert("draft")
        else:
            self.widget.insertPlainText("draft")
        self.assertTrue(self.document.isModified())

    def test_plain_text_round_trip(self):
        original = "<b>café</b>\n"
        self.path.write_bytes(original.encode())
        self.window.open_file()
        self.assertEqual(self.text(), original)
        self.assertFalse(self.document.isModified())
        self.assertTrue(self.window.save_file())
        self.assertEqual(self.path.read_bytes(), original.encode())

    def test_cancel_and_cancelled_save_prevent_replacement(self):
        self.edit()
        self.path.write_text("other")
        self.window.open_file()
        self.assertEqual(self.text(), "draft")
        self.prompt.return_value = buttons.Save
        self.save.return_value = ("", "")
        self.assertFalse(self.window.close())
        if QT6:
            self.window.new_file()
        self.assertEqual(self.text(), "draft")
        self.assertTrue(self.document.isModified())

    def test_partial_write_keeps_original_and_draft(self):
        class ShortWrite(editor.QtCore.QSaveFile):
            def write(self, data):
                return super().write(data[:1])

        self.path.write_bytes(b"original")
        self.edit()
        with patch.object(editor.QtCore, "QSaveFile", ShortWrite):
            self.assertFalse(self.window.save_file_as())
        self.error.assert_called_once()
        self.assertEqual(self.path.read_bytes(), b"original")
        self.assertEqual(self.text(), "draft")
        self.assertTrue(self.document.isModified())

    def test_failed_save_blocks_close(self):
        self.edit()
        self.prompt.return_value = buttons.Save
        self.save.return_value = (str(self.path.parent), "")
        self.assertFalse(self.window.close())
        self.error.assert_called_once()
        self.assertTrue(self.document.isModified())

    def test_failed_open_and_save_as_preserve_target(self):
        self.edit()
        self.assertTrue(self.window.save_file_as())
        bad = self.path.with_name("invalid.txt")
        bad.write_bytes(b"\xff")
        self.open.return_value = (str(bad), "")
        self.window.open_file()
        self.error.assert_called_once()
        self.assertEqual(self.text(), "draft")
        self.save.return_value = (str(self.path.parent), "")
        self.assertFalse(self.window.save_file_as())
        if QT6:
            self.assertEqual(self.window.current_file, str(self.path))
            self.assertTrue(self.window.save_file())
        self.assertEqual(bad.read_bytes(), b"\xff")

    def test_discard_opens_new_document_cleanly(self):
        self.edit()
        self.prompt.return_value = buttons.Discard
        self.path.write_text("other")
        self.window.open_file()
        self.assertEqual(self.text(), "other")
        self.assertFalse(self.document.isModified())
