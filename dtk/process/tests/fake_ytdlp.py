"""Offline stand-ins for yt-dlp and the Spotify page fetch: made-up video ids and tracks, no network.

Video ids starting with "private" or "gone" fail like YouTube does; a search for a track titled "Sin resultado"
finds nothing. `<library>/.downloads` lists the downloaded video ids."""
from __future__ import annotations

import re
import urllib.error
from pathlib import Path

PICK = "pickedVid01"
TRACKS = {"1" * 22: ("Tema de prueba", "Grupo Falso"), "2" * 22: ("Sin resultado", "Nadie")}
PAGE = """<html><head><title>{t} - Song by {a} | Spotify</title><meta property="og:title" content="{t}"/>
<meta property="og:description" content="{a} · Disco · Song · 2001"/><meta name="music:musician_description" content="{a}"/></head></html>"""


class DownloadError(Exception):
    pass


class FakeYDL:
    """`with FakeYDL(opts) as y: y.extract_info(url_or_search, download=True)`, writing a few bytes per video."""
    searches: list[str] = []

    def __init__(self, opts):
        self.opts = opts

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False

    def extract_info(self, target, download=True):
        if target.startswith("ytsearch1:"):
            FakeYDL.searches.append(target)
            return {"entries": [] if "Sin resultado" in target else [self._video(PICK, "Vídeo elegido")]}
        vid = re.search(r"v=([\w-]{11})", target)[1]
        if vid.startswith("private"):
            raise DownloadError(f"ERROR: [youtube] {vid}: Private video. Sign in if you've been granted access to this video")
        if vid.startswith("gone"):
            raise DownloadError(f"ERROR: [youtube] {vid}: Video unavailable. This video has been removed by the uploader")
        return self._video(vid, f"Vídeo {vid}")

    def _video(self, vid, title):
        path = Path(self.opts["outtmpl"].replace("%(ext)s", "webm"))
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(f"audio of {vid}".encode())
        with open(path.parents[2] / ".downloads", "a") as f:  # <library>/.incoming/<job>/audio
            f.write(vid + "\n")
        for hook in self.opts.get("progress_hooks", ()):
            hook({"status": "downloading", "downloaded_bytes": 50, "total_bytes": 100})
            hook({"status": "finished", "downloaded_bytes": 100, "total_bytes": 100})
        return {"id": vid, "title": title, "webpage_url": f"https://www.youtube.com/watch?v={vid}",
                "requested_downloads": [{"filepath": str(path)}]}


def fake_get(url: str) -> str:
    """The Spotify track page for a made-up track id; 404 for any other."""
    tid = url.rstrip("/").rsplit("/", 1)[-1]
    if tid not in TRACKS:
        raise urllib.error.HTTPError(url, 404, "Not Found", {}, None)
    t, a = TRACKS[tid]
    return PAGE.format(t=t, a=a)
