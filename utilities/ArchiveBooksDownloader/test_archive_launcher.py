import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import archive_launcher as launcher


class LauncherTests(unittest.TestCase):
    def test_viewer_link_is_canonicalized(self):
        self.assertEqual(
            launcher.book_url("https://www.archive.org/details/Book_1.2/page/4?q=a&b=c"),
            "https://archive.org/details/Book_1.2",
        )

    def test_invalid_links_are_rejected(self):
        for value in ("http://archive.org/details/a", "https://archive.org@example.org/details/a",
                      "https://archive.org/details/..", 'https://archive.org/details/a" & echo'):
            with self.subTest(value=value):
                with self.assertRaises(ValueError):
                    launcher.book_url(value)

    def test_password_echo_fallback_is_blocked(self):
        import warnings

        with patch.object(launcher, "DOWNLOADER", Path(__file__)), patch(
            "builtins.input", side_effect=["https://archive.org/details/book", "user@example.org"]
        ), patch.object(launcher, "getpass", side_effect=lambda _: warnings.warn(
            "Password may be echoed", launcher.GetPassWarning
        )), patch.object(launcher.runpy, "run_path") as run:
            with self.assertRaisesRegex(SystemExit, "hide password"):
                launcher.main()
            run.assert_not_called()

    def test_credentials_stay_literal_and_argv_is_restored_on_exit(self):
        original = sys.argv
        with tempfile.TemporaryDirectory() as directory:
            script = Path(directory) / "downloader.py"
            script.write_text(
                "import sys\n"
                "assert __name__ == '__main__'\n"
                "assert sys.argv[1:] == ['--email=user@example.org', '--password=-a & b!', "
                "'--resolution=3', '--url=https://archive.org/details/book']\n"
                "sys.exit(7)\n"
            )
            with patch.object(launcher, "DOWNLOADER", script), patch(
                "builtins.input", side_effect=["https://archive.org/details/book", "user@example.org"]
            ), patch.object(launcher, "getpass", return_value="-a & b!"):
                with self.assertRaises(SystemExit) as result:
                    launcher.main()
            self.assertEqual(result.exception.code, 7)
            self.assertIs(sys.argv, original)
