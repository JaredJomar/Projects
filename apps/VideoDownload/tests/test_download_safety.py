import json
import os
import ssl
import tempfile
import unittest
from unittest.mock import MagicMock, patch

from src.download_thread import DownloadThread
from src.main_window import MainWindow
from src.helpers import find_executable


class DownloadSafetyTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.thread = DownloadThread('https://youtube.com/watch?v=test', self.folder.name,
                                     'ffmpeg', 'yt-dlp', 'video with audio', '1080')

    def test_playlist_request_verifies_tls_and_keeps_key_out_of_url(self):
        self.thread.youtube_api_key = "test-key"
        with patch("urllib.request.urlopen") as connect:
            connect.return_value.__enter__.return_value.read.return_value = b'{"items":[]}'
            self.assertEqual(self.thread.fetch_youtube_playlist_items("PL123"), [])
        request = connect.call_args.args[0]
        self.assertNotIn("test-key", request.full_url)
        self.assertIn("test-key", request.unredirected_hdrs.values())
        options = connect.call_args.kwargs
        self.assertTrue(options["context"].check_hostname)
        self.assertEqual(options["context"].verify_mode, ssl.CERT_REQUIRED)
        self.assertGreater(options["timeout"], 0)

    def test_tls_setup_failure_stops_request(self):
        with patch("ssl.create_default_context", side_effect=OSError("no trust store")), \
                patch("urllib.request.urlopen") as connect:
            with self.assertRaises(OSError):
                self.thread.fetch_youtube_playlist_items("PL123")
            connect.assert_not_called()

    def test_service_names_in_paths_do_not_select_youtube_options(self):
        self.thread.browser_cookies = "Firefox"
        for url in ("https://notyoutube.com/playlist?list=x", "https://example.org/youtube.com?list=x"):
            self.assertFalse(self.thread.is_youtube_playlist(url))
            command = self.thread.construct_command(url)
            self.assertNotIn("--cookies-from-browser", command)
            self.assertNotIn("--no-check-certificates", command)
        self.assertTrue(self.thread.is_youtube_playlist("https://m.youtube.com/watch?list=x"))

    def test_discovery_skips_relative_path_entries(self):
        with patch("os.get_exec_path", return_value=[".", "", "bin"]), \
                patch("src.helpers.shutil.which") as which:
            self.assertIsNone(find_executable("unknown-test-tool"))
            which.assert_not_called()

    def test_construct_command_preserves_unrelated_temporary_files(self):
        for extension in ('tmp', 'temp', 'part'):
            name = os.path.join(self.folder.name, f'other_application.{extension}')
            with open(name, 'w') as stream:
                stream.write('unrelated data')
        self.thread.construct_command(self.thread.urls[0])
        self.assertEqual(len(os.listdir(self.folder.name)), 3)

    def test_same_title_with_known_different_id_is_downloaded(self):
        stem = os.path.join(self.folder.name, '001 - Same_title_1920x1080')
        with open(stem + '.mp4', 'w'):
            pass
        with open(stem + '.info.json', 'w', encoding='utf-8') as stream:
            json.dump({'id': 'original', 'extractor_key': 'Youtube', 'title': 'Same title'}, stream)
        self.thread.execute_command = MagicMock()
        self.thread.process_media_items([{'id': 'different', 'title': 'Same title',
                                         'extractor_key': 'Youtube',
                                         'webpage_url': 'https://youtube.com/watch?v=different'}])
        self.thread.execute_command.assert_called_once()

    def test_same_id_in_metadata_is_skipped_without_archive(self):
        stem = os.path.join(self.folder.name, '001 - Old_title_1920x1080')
        with open(stem + '.mp4', 'w'):
            pass
        with open(stem + '.info.json', 'w', encoding='utf-8') as stream:
            json.dump({'id': 'original', 'extractor_key': 'Youtube'}, stream)
        self.thread.execute_command = MagicMock()
        self.thread.process_media_items([{'id': 'original', 'title': 'Renamed',
                                         'extractor_key': 'Youtube',
                                         'webpage_url': 'https://youtube.com/watch?v=original'}])
        self.thread.execute_command.assert_not_called()

    def test_range_error_retries_are_bounded(self):
        attempts = []
        def process(*args, **kwargs):
            attempts.append(args)
            if len(attempts) > 6:
                raise RuntimeError('Test safety limit reached')
            proc = MagicMock()
            proc.stdout = iter(['HTTP Error 416\n'])
            proc.returncode = 1
            proc.poll.return_value = 1
            return proc
        with patch('src.download_thread.subprocess.Popen', side_effect=process):
            self.thread.execute_command(self.thread.construct_command(self.thread.urls[0]),
                                        url=self.thread.urls[0])
        self.assertLessEqual(len(attempts), 4)
        self.assertFalse(self.thread.last_command_succeeded)

    def test_partial_failure_does_not_emit_success(self):
        self.thread.urls = ['https://youtube.com/watch?v=ok', 'https://youtube.com/watch?v=fail']
        self.thread.fetch_media_items = lambda url: [
            {'id': url[-2:], 'title': url, 'extractor_key': 'Youtube', 'webpage_url': url}]
        def execute(command, url):
            self.thread.last_command_succeeded = url.endswith('=ok')
        self.thread.execute_command = execute
        completed = []
        summaries = []
        self.thread.download_complete.connect(lambda: completed.append(True))
        self.thread.download_summary.connect(lambda *counts: summaries.append(counts))
        self.thread.run()
        self.assertEqual(completed, [])
        self.assertEqual(self.thread.failed_count, 1)
        self.assertEqual(self.thread.downloaded_count, 1)
        self.assertEqual(summaries, [(1, 0, 1)])

    def test_successful_batch_emits_completion_and_summary(self):
        self.thread.fetch_media_items = lambda url: [
            {'id': 'new', 'title': 'New', 'extractor_key': 'Youtube', 'webpage_url': url}]
        def execute(command, url):
            self.thread.last_command_succeeded = True
        self.thread.execute_command = execute
        completed, summaries = [], []
        self.thread.download_complete.connect(lambda: completed.append(True))
        self.thread.download_summary.connect(lambda *counts: summaries.append(counts))
        self.thread.run()
        self.assertEqual(completed, [True])
        self.assertEqual(summaries, [(1, 0, 0)])

    def test_failure_keeps_input_and_reenables_download_button(self):
        ui = MagicMock()
        ui.download_thread.failed_count = 1
        ui.download_thread.running = True
        MainWindow.on_download_thread_finished(ui)
        ui.url_input.clear.assert_not_called()
        ui.download_button.setEnabled.assert_called_with(True)

    def test_double_start_is_blocked(self):
        ui = MagicMock()
        ui.download_thread = None
        ui.url_input.text.return_value = 'https://youtube.com/watch?v=test'
        ui.download_folder_input.text.return_value = self.folder.name
        ui.settingsTab.ffmpeg_input.text.return_value = 'ffmpeg'
        ui.settingsTab.yt_dlp_input.text.return_value = 'yt-dlp'
        ui.title_input.text.return_value = ''
        ui.settingsTab.browser_combobox.currentText.return_value = 'None'
        ui.settingsTab.youtube_api_input.text.return_value = ''
        ui.download_type_combobox.currentText.return_value = 'video with audio'
        ui.resolution_combobox.currentText.return_value = '1080'
        with patch('src.main_window.os.path.exists', return_value=True), \
                patch('src.main_window.DownloadThread') as factory:
            factory.return_value.isRunning.return_value = True
            MainWindow.start_download(ui)
            MainWindow.start_download(ui)
        self.assertEqual(factory.call_count, 1)
        ui.download_button.setEnabled.assert_called_with(False)


if __name__ == '__main__':
    unittest.main()


class WindowsToolTests(unittest.TestCase):
    def test_install_and_upgrade_use_the_resolved_winget_executable(self):
        from src.settings_window import InstallationWorker

        worker = InstallationWorker("ffmpeg")
        winget = r"C:\Program Files\WindowsApps\winget.exe"
        tool = r"C:\Program Files\ffmpeg\ffmpeg.exe"
        for action in ("install", "upgrade"):
            with self.subTest(action=action), patch(
                "src.settings_window.find_executable", return_value=winget
            ), patch.object(worker, "_locate_after_winget",
                            side_effect=["" if action == "install" else tool, tool]), patch.object(
                worker, "_run_with_progress", return_value=(0, "")
            ) as run:
                worker._install_dependency(**worker.dependency_configs["ffmpeg"])
                self.assertEqual(run.call_args.args[0][:2], [winget, action])
                self.assertTrue(worker.success)

    def test_windows_subprocess_flags_are_not_used_on_other_platforms(self):
        from src import helpers

        with patch.object(helpers, "os") as platform, patch.object(helpers, "subprocess") as process:
            platform.name = "posix"
            self.assertEqual(helpers.get_subprocess_no_window_kwargs(), {})
            platform.name = "nt"
            process.CREATE_NO_WINDOW = 0x08000000
            process.STARTF_USESHOWWINDOW = 1
            process.STARTUPINFO.return_value.dwFlags = 0
            options = helpers.get_subprocess_no_window_kwargs()
            self.assertEqual(options["creationflags"], process.CREATE_NO_WINDOW)
            self.assertEqual(options["startupinfo"].dwFlags, process.STARTF_USESHOWWINDOW)
