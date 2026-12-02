import json
import os
import tempfile
import unittest
from unittest.mock import patch

from src.download_thread import DownloadThread


class DownloadNumberingTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.addCleanup(self.folder.cleanup)
        self.thread = DownloadThread(
            'https://www.youtube.com/watch?v=new', self.folder.name,
            'ffmpeg', 'yt-dlp', 'video with audio', '1080')
        self.commands = []

        def execute(command, **kwargs):
            self.commands.append(command)
            self.thread.last_command_succeeded = True

        self.thread.execute_command = execute

    def existing(self, name):
        with open(os.path.join(self.folder.name, name), 'w'):
            pass

    def test_api_playlist_skips_restricted_accented_title(self):
        self.existing('007 - Cancion_-_Que_tal_1920x1080.mp4')
        self.thread.fetch_youtube_playlist_items = lambda _: [
            {'videoId': 'old', 'title': 'Canción: ¿Qué tal?'},
            {'videoId': 'new', 'title': 'Nuevo'},
        ]
        self.thread.process_youtube_playlist('https://youtube.com/playlist?list=PLtest')
        self.assertEqual(len(self.commands), 1)
        self.assertIn('008 - ', self.commands[0][self.commands[0].index('-o') + 1])

    def test_original_title_number_and_dotted_suffix_are_preserved(self):
        self.existing('007 - 01_-_Example.com_1920x1080.mp4')
        self.thread.fetch_youtube_playlist_items = lambda _: [
            {'videoId': 'old', 'title': '01 - Example.com'},
        ]
        self.thread.process_youtube_playlist('https://youtube.com/playlist?list=PLtest')
        self.assertEqual(self.commands, [])

    def test_single_link_continues_folder_numbering(self):
        self.existing('007 - Old_1080p.mp4')
        with patch('src.download_thread.subprocess.check_output', return_value=json.dumps(
                {'id': 'new', 'title': 'Nuevo', 'extractor_key': 'Youtube',
                 'webpage_url': 'https://youtube.com/watch?v=new'})):
            self.thread.run()
        self.assertEqual(len(self.commands), 1)
        self.assertIn('008 - ', self.commands[0][self.commands[0].index('-o') + 1])

    def test_archive_skips_video_even_when_title_changes(self):
        with open(self.thread.archive_path, 'w', encoding='utf-8') as archive:
            archive.write('youtube old\n')
        self.thread.fetch_youtube_playlist_items = lambda _: [
            {'videoId': 'old', 'title': 'Renamed'},
            {'videoId': 'new', 'title': 'New'},
        ]
        self.thread.process_youtube_playlist('https://youtube.com/playlist?list=PLtest')
        self.assertEqual(len(self.commands), 1)
        self.assertIn('https://www.youtube.com/watch?v=new', self.commands[0])
        self.assertEqual(self.commands[0][self.commands[0].index('--download-archive') + 1],
                         self.thread.archive_path)

    def test_missing_earlier_item_is_downloaded_when_last_item_exists(self):
        self.existing('007 - Last_1080p.mp4')
        self.thread.fetch_youtube_playlist_items = lambda _: [
            {'videoId': 'missing', 'title': 'Missing'},
            {'videoId': 'last', 'title': 'Last'},
        ]
        self.thread.process_youtube_playlist('https://youtube.com/playlist?list=PLtest')
        self.assertEqual(len(self.commands), 1)
        self.assertIn('https://www.youtube.com/watch?v=missing', self.commands[0])

    def test_batch_and_repeated_id_share_sequence(self):
        self.existing('009 - Old_1080p.mp4')
        self.thread.urls = ['https://youtube.com/watch?v=a', 'https://youtube.com/watch?v=b']
        data = [json.dumps({'id': v, 'title': v, 'extractor_key': 'Youtube',
                            'webpage_url': f'https://youtube.com/watch?v={v}'}) for v in ['a', 'b']]
        with patch('src.download_thread.subprocess.check_output', side_effect=data):
            self.thread.run()
        self.thread.process_media_items([{'id': 'a', 'title': 'Renamed', 'ie_key': 'Youtube',
                                         'url': 'https://youtube.com/watch?v=a'}])
        self.assertEqual(len(self.commands), 2)
        for command, number in zip(self.commands, ['010', '011']):
            self.assertIn(f'{number} - ', command[command.index('-o') + 1])

    def test_cookie_retry_preserves_numbered_template(self):
        original = ['yt-dlp', '-o', '008 - %(title)s.%(ext)s', '--no-playlist']
        retry = self.thread._preserve_output_template(original, ['yt-dlp', '-o', 'other'])
        self.assertEqual(retry[retry.index('-o') + 1], original[2])
        self.assertIn('--no-playlist', retry)

    def test_playlist_without_api_skips_legacy_file(self):
        self.thread.urls = ['https://youtube.com/playlist?list=PLtest']
        self.existing('007 - Old_1080p.mp4')
        data = {'entries': [
            {'id': 'old', 'title': 'Old', 'url': 'https://youtube.com/watch?v=old'},
            {'id': 'new', 'title': 'New', 'url': 'https://youtube.com/watch?v=new'},
        ]}
        with patch('src.download_thread.subprocess.check_output', return_value=json.dumps(data)):
            self.thread.run()
        self.assertEqual(len(self.commands), 1)
        self.assertIn('008 - ', self.commands[0][self.commands[0].index('-o') + 1])


if __name__ == '__main__':
    unittest.main()
