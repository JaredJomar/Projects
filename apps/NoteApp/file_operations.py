"""File operations shared by the PyQt5 and PyQt6 editors."""


def confirm_changes(window, message_box):
    buttons = message_box.StandardButton
    choice = message_box.warning(
        window, "Unsaved changes", "Save changes before continuing?",
        buttons.Save | buttons.Discard | buttons.Cancel, buttons.Cancel,
    )
    return choice == buttons.Discard or (choice == buttons.Save and window.save_file())


def save_text(qt_core, path, text):
    data = text.encode("utf-8")
    output = qt_core.QSaveFile(path)
    if not output.open(qt_core.QIODevice.OpenModeFlag.WriteOnly):
        raise OSError(output.errorString())
    if output.write(data) != len(data):
        output.cancelWriting()
        raise OSError(output.errorString())
    if not output.commit():
        raise OSError(output.errorString())
