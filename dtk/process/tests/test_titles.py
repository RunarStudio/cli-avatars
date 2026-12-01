"""Song titles: `dtk process` keeps the MP3's ID3 title and artist, and never overwrites a title set by the user."""
from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

from dtk.process import process
from dtk.process.stages import tags


def tagged_mp3(path: Path, **meta) -> Path:
    """0.2 s of silence as an MP3 with the given ID3 tags."""
    cmd = ["ffmpeg", "-v", "error", "-y", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", "0.2"]
    for k, v in meta.items():
        cmd += ["-metadata", f"{k}={v}"]
    subprocess.run(cmd + ["-c:a", "libmp3lame", str(path)], check=True)
    return path


@unittest.skipUnless(shutil.which("ffmpeg") and shutil.which("ffprobe"), "needs ffmpeg and ffprobe")
class TitleTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.dir = Path(self.tmp.name)

    def tearDown(self):
        self.tmp.cleanup()

    def meta(self, mp3):
        return json.loads((process(mp3, self.dir / "lib", stage_list=(), log=lambda *_: None) / "meta.json").read_text())

    def test_id3_title_and_artist(self):
        mp3 = tagged_mp3(self.dir / "a.mp3", title="Canción de prueba", artist="Banda Inventada")
        self.assertEqual(tags(mp3), {"title": "Canción de prueba", "artist": "Banda Inventada"})
        meta = self.meta(mp3)
        self.assertEqual((meta["title"], meta["artist"]), ("Canción de prueba", "Banda Inventada"))

    def test_no_tags_no_title(self):
        mp3 = tagged_mp3(self.dir / "b.mp3")
        self.assertEqual(tags(mp3), {})
        self.assertNotIn("title", self.meta(mp3))

    def test_not_audio_no_title(self):
        mp3 = self.dir / "c.mp3"
        mp3.write_bytes(b"not really audio")
        self.assertEqual(tags(mp3), {})

    def test_user_title_survives_a_rerun(self):
        mp3 = tagged_mp3(self.dir / "d.mp3", title="Del fichero")
        song = process(mp3, self.dir / "lib", stage_list=(), log=lambda *_: None)
        meta = json.loads((song / "meta.json").read_text())
        (song / "meta.json").write_text(json.dumps(dict(meta, title="Mi nombre")))
        self.assertEqual(self.meta(mp3)["title"], "Mi nombre")


if __name__ == "__main__":
    unittest.main()
