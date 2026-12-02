"""Stand-in for `dtk process` that runs the real CLI and pipeline with yt-dlp, Spotify and the models faked: a link
is "downloaded" by fake_ytdlp, every stage writes the fixture song; `<library>/.runs` counts the runs."""
from __future__ import annotations

import os
import shutil
import sys
import tempfile
import time
from functools import partial
from pathlib import Path

from dtk.process import Stage
from dtk.process import __main__ as cli
from dtk.process.fetch import fetch_link
from dtk.process.pipeline import STAGES, process
from dtk.process.tests.fake_ytdlp import FakeYDL, fake_get

from .fixture import make_song

DELAY = float(os.environ.get("DTK_FAKE_DELAY", "0.05"))


def _run(name):
    def run(audio, song):
        time.sleep(DELAY)
        if name == "separate":
            with tempfile.TemporaryDirectory() as tmp:
                made = make_song(Path(tmp))
                for p in made.rglob("*"):
                    if p.is_file() and p.name != "meta.json":
                        (song / p.relative_to(made)).parent.mkdir(exist_ok=True)
                        shutil.copy(p, song / p.relative_to(made))
        return {}
    return run


FAKE_STAGES = tuple(Stage(st.name, st.outputs, _run(st.name), st.version, st.inputs) for st in STAGES)


def main(argv) -> int:
    library = Path(argv[argv.index("--library") + 1])
    with open(library / ".runs", "a") as f:
        f.write(argv[0] + "\n")
    cli.process = partial(process, stage_list=FAKE_STAGES, fetch=partial(fetch_link, ydl=FakeYDL, get=fake_get))
    return cli.main(argv)


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
