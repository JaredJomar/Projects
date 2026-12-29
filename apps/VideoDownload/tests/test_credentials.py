import unittest
from unittest.mock import Mock, patch

from src import credentials


class CredentialTests(unittest.TestCase):
    def setUp(self):
        vault = patch.object(credentials, "_vault")
        self.vault = vault.start().return_value
        self.addCleanup(vault.stop)
        self.settings = Mock()
        self.settings.value.return_value = "legacy-key"

    def test_migration_stores_before_removing_legacy_key(self):
        self.vault.set_password.side_effect = lambda *args: self.settings.remove.assert_not_called()
        self.assertEqual(credentials.load_api_key(self.settings), "legacy-key")
        self.vault.set_password.assert_called_once_with("VideoDownloadApp", "youtube_api_key", "legacy-key")
        self.settings.remove.assert_called_once_with("youtube_api_key")
        self.settings.setValue.assert_not_called()

    def test_unavailable_vault_preserves_legacy_key(self):
        self.vault.set_password.side_effect = RuntimeError("locked")
        with self.assertRaises(RuntimeError):
            credentials.load_api_key(self.settings)
        self.settings.remove.assert_not_called()
        self.settings.setValue.assert_not_called()

    def test_read_and_clear_key(self):
        self.settings.value.return_value = ""
        self.vault.get_password.return_value = "saved"
        self.assertEqual(credentials.load_api_key(self.settings), "saved")
        credentials.store_api_key(self.settings, "")
        self.vault.delete_password.assert_called_once_with("VideoDownloadApp", "youtube_api_key")
        self.settings.setValue.assert_not_called()
