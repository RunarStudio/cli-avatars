"""Song links: a YouTube video's audio via yt-dlp; a Spotify track's title and artist from its public page, matched to
a YouTube video. Messages for the user are in Spanish."""
from __future__ import annotations

import html
import re
import time
import urllib.error
import urllib.request
from pathlib import Path
from urllib.parse import parse_qs, urlparse

YT_ID = re.compile(r"[A-Za-z0-9_-]{11}")
SPOTIFY_ID = re.compile(r"[A-Za-z0-9]{22}")
YT_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "music.youtube.com"}
UNSUPPORTED = "Ese enlace no vale: pega el de un vídeo o una canción de YouTube o Spotify."
NO_LISTS = "De momento solo canciones sueltas: las listas y los álbumes todavía no se pueden importar."


class LinkError(Exception):
    """A link DTK cannot import; the message says why, in Spanish."""


def is_link(src) -> bool:
    """True when `src` reads as a web link rather than a file path."""
    s = str(src).strip().lower()
    return s.startswith(("http://", "https://", "spotify:", "www.", "youtube.com", "youtu.be", "open.spotify.com",
                         "m.youtube.com", "music.youtube.com"))


def link_key(url: str) -> str:
    """`youtube:<video id>` or `spotify:track:<id>`, the same for every form of one link; LinkError otherwise."""
    url = url.strip()
    m = re.fullmatch(r"spotify:(\w+):(\w+)", url)
    if m:
        return _spotify(m[1], m[2])
    u = urlparse(url if "://" in url else "https://" + url)
    host, parts = u.hostname or "", [p for p in u.path.split("/") if p]
    if host == "youtu.be" and parts and YT_ID.fullmatch(parts[0]):
        return f"youtube:{parts[0]}"
    if host in YT_HOSTS:
        vid = parse_qs(u.query).get("v", [""])[0] if parts == ["watch"] else parts[1] if len(parts) == 2 and parts[0] in ("shorts", "embed", "live") else ""
        if YT_ID.fullmatch(vid):
            return f"youtube:{vid}"
        if parts == ["playlist"]:
            raise LinkError(NO_LISTS)
    if host == "open.spotify.com":
        parts = parts[1:] if parts and parts[0].startswith("intl-") else parts
        if len(parts) == 2:
            return _spotify(*parts)
    raise LinkError(UNSUPPORTED)


def _spotify(kind: str, sid: str) -> str:
    if kind in ("album", "playlist", "artist", "show", "episode"):
        raise LinkError(NO_LISTS if kind in ("album", "playlist") else
                        "De Spotify solo se pueden importar canciones sueltas: álbumes, listas, artistas y podcasts todavía no.")
    if kind != "track" or not SPOTIFY_ID.fullmatch(sid):
        raise LinkError(UNSUPPORTED)
    return f"spotify:track:{sid}"


def _get(url: str) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "en"})
    with urllib.request.urlopen(req, timeout=20) as r:
        return r.read(2 << 20).decode("utf-8", "replace")


def spotify_track(track_id: str, get=_get) -> dict:
    """The track's title and artist from its public page (no login, no API key)."""
    try:
        page = get(f"https://open.spotify.com/track/{track_id}")
    except urllib.error.HTTPError as e:
        raise LinkError("Esa canción de Spotify no existe o no es pública.") from e
    except OSError as e:
        raise LinkError("No se pudo abrir el enlace de Spotify: ¿hay conexión a internet?") from e

    def meta(name):
        m = re.search(rf'<meta (?:property|name)="{name}" content="([^"]*)"', page)
        return html.unescape(m[1]).strip() if m else ""
    title = meta("og:title")
    artist = meta("music:musician_description") or meta("og:description").split(" · ")[0]
    if not title or not artist:
        raise LinkError("No encontré el título y el artista en la página de Spotify; pega el enlace de YouTube de la canción.")
    return {"title": title, "artist": artist}


def _explain(err: str) -> str:
    low = err.lower()
    if "private" in low:
        return "Este vídeo es privado: DTK no puede descargarlo. Prueba con otro enlace."
    if "confirm your age" in low or "age-restricted" in low or "inappropriate" in low:
        return "Este vídeo pide iniciar sesión (restricción de edad): DTK no puede descargarlo. Prueba con otro enlace."
    if "unavailable" in low or "not available" in low or "removed" in low or "blocked" in low:
        return "Este vídeo no está disponible (borrado o bloqueado en tu país). Prueba con otro enlace."
    if "getaddrinfo" in low or "timed out" in low or "network" in low or "connection" in low:
        return "No se pudo conectar con YouTube: ¿hay conexión a internet?"
    return "No se pudo descargar el audio de este enlace. Prueba con otro."


def _download(target: str, dest: Path, log, ydl) -> dict:
    """yt-dlp's best audio-only format as `<dest>/audio.<ext>`, no conversion (so no ffmpeg needed); its info dict."""
    if ydl is None:
        from yt_dlp import YoutubeDL as ydl
    seen = [-1]

    def hook(d):
        total = d.get("total_bytes") or d.get("total_bytes_estimate")
        if d.get("status") == "downloading" and total:
            pct = int(100 * d.get("downloaded_bytes", 0) / total) // 10 * 10
            if pct != seen[0]:
                seen[0] = pct
                log(f"download: {pct}%")
    opts = {"format": "bestaudio/best", "outtmpl": str(dest / "audio.%(ext)s"), "noplaylist": True, "quiet": True,
            "no_warnings": True, "noprogress": True, "progress_hooks": [hook], "max_filesize": 300 << 20}
    try:
        with ydl(opts) as y:
            info = y.extract_info(target, download=True)
    except Exception as e:  # yt-dlp raises DownloadError and friends for any failed link
        raise LinkError(_explain(str(e))) from e
    if "entries" in info:
        entries = [e for e in info["entries"] if e]
        if not entries:
            raise LinkError("No encontré esta canción en YouTube; pega el enlace de YouTube de la canción.")
        info = entries[0]
    return info


def fetch_link(url: str, dest: Path, log=print, ydl=None, get=_get) -> tuple[Path, dict]:
    """Downloads the link's audio into `dest`; returns the file and the meta to keep (title, artist, links, link)."""
    key, t0 = link_key(url), time.perf_counter()
    dest.mkdir(parents=True, exist_ok=True)
    if key.startswith("spotify:"):
        track = spotify_track(key.rsplit(":", 1)[1], get)
        log(f"title: {track['artist']} - {track['title']}")
        info = _download(f'ytsearch1:"{track["artist"]} {track["title"]}"', dest, log, ydl)
        log(f"picked: {info['webpage_url']} {info.get('title', '')}")
    else:
        info = _download(f"https://www.youtube.com/watch?v={key.split(':')[1]}", dest, log, ydl)
        track = {"title": info.get("track") or info.get("title") or key, "artist": info.get("artist") or info.get("creator")}
        log(f"title: {track['title']}")
    log(f"download: {time.perf_counter() - t0:.2f} s")
    audio = Path(info["requested_downloads"][0]["filepath"])
    links = sorted({key, f"youtube:{info['id']}"})
    meta = {k: v for k, v in track.items() if v}
    meta.update(links=links, link={"url": url.strip(), "video": info["webpage_url"], "video_title": info.get("title", "")})
    return audio, meta
