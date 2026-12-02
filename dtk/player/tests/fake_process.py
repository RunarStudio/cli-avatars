"""Stand-in for `dtk process` in tests: writes the fixture song under the MP3's sha256 and logs its stages like the
real one. A file name with "fail" exits 1 after the first stage; `<library>/.runs` counts the runs."""
from __future__ import annotations

import os
import shutil
import sys
import tempfile
import time
from pathlib import Path

from dtk.process.library import sha256_of

from .fixture import make_song

DELAY = float(os.environ.get("DTK_FAKE_DELAY", "0.05"))


def main(argv) -> int:
    mp3, library = Path(argv[0]), Path(argv[argv.index("--library") + 1])
    with open(library / ".runs", "a") as f:
        f.write(mp3.name + "\n")
    time.sleep(DELAY)
    print("separate: 0.1 s", flush=True)
    if "fail" in mp3.name:
        print("RuntimeError: separate blew up", file=sys.stderr)
        return 1
    with tempfile.TemporaryDirectory() as tmp:
        song = make_song(Path(tmp))
        (song / "meta.json").write_text('{"source": "%s", "stages": {}}' % mp3.name)
        dest = library / sha256_of(mp3)
        shutil.rmtree(dest, ignore_errors=True)
        shutil.copytree(song, dest)
    for stage in ("transcribe", "beats", "score", "lyrics"):
        time.sleep(DELAY)
        print(f"{stage}: 0.1 s", flush=True)
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
