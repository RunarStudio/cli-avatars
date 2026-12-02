"""CLI: python -m dtk pack [--out DIR] [--os linux windows]: the portable DTK folders and their zips."""
from __future__ import annotations

import argparse
import io
import re
import shutil
import stat
import tarfile
import urllib.request
import zipfile
from pathlib import Path

DTK = Path(__file__).resolve().parents[1]
UV_VERSION = "0.12.18"
UV_ASSET = {"linux": ("uv-x86_64-unknown-linux-gnu.tar.gz", "uv"), "windows": ("uv-x86_64-pc-windows-msvc.zip", "uv.exe")}
LAUNCHERS = {"linux": ("DTK.sh",), "windows": ("DTK.cmd", "dtk.ps1")}
SKIP = shutil.ignore_patterns("__pycache__", "*.pyc", "tests", "library", "reference", ".gitignore")
GIT_REQ = re.compile(r"git\+(https://github\.com/[^@\s]+?)(?:\.git)?@([0-9a-f]{7,40})")


def requirements(src: Path) -> str:
    """process/requirements.txt for the pack: torch left to the launcher (CPU or CUDA build), GitHub deps as
    archives so no git is needed, the test-only soundfont player dropped."""
    out = []
    for line in src.read_text().splitlines():
        name = line.split("#")[0].strip()
        if not name or name.startswith(("torch==", "torchaudio==", "pyfluidsynth")):
            continue
        out.append(GIT_REQ.sub(lambda m: f"{m[1]}/archive/{m[2]}.zip", name))
    return "\n".join(out) + "\n"


def fetch_uv(target: str, cache: Path) -> bytes:
    """The uv binary for `target`, downloaded once from its GitHub release into `cache`."""
    asset, exe = UV_ASSET[target]
    archive = cache / f"uv-{UV_VERSION}-{asset}"
    if not archive.exists():
        cache.mkdir(parents=True, exist_ok=True)
        url = f"https://github.com/astral-sh/uv/releases/download/{UV_VERSION}/{asset}"
        with urllib.request.urlopen(url, timeout=120) as r:
            archive.write_bytes(r.read())
    data = archive.read_bytes()
    if asset.endswith(".zip"):
        with zipfile.ZipFile(io.BytesIO(data)) as z:
            return z.read(next(n for n in z.namelist() if n.endswith("/" + exe) or n == exe))
    with tarfile.open(fileobj=io.BytesIO(data)) as t:
        return t.extractfile(next(m for m in t.getmembers() if m.name.endswith("/" + exe))).read()


def build(target: str, out: Path) -> Path:
    """Writes `<out>/DTK-<target>/` and `<out>/DTK-<target>.zip`; returns the zip."""
    root = out / f"DTK-{target}"
    shutil.rmtree(root, ignore_errors=True)
    shutil.copytree(DTK, root / "dtk", ignore=SKIP)
    shutil.rmtree(root / "dtk" / "design")
    shutil.copytree(DTK / "design" / "vendor", root / "dtk" / "design" / "vendor")
    shutil.rmtree(root / "dtk" / "pack")
    (root / "requirements.txt").write_text(requirements(DTK / "process" / "requirements.txt"))
    shutil.copy(DTK / "README.md", root / "README.md")
    (root / "library").mkdir()
    (root / "bin").mkdir()
    exe = root / "bin" / UV_ASSET[target][1]
    exe.write_bytes(fetch_uv(target, out / ".cache"))
    for name in LAUNCHERS[target]:
        shutil.copy(Path(__file__).parent / "launchers" / name, root / name)
    for p in (exe, root / "DTK.sh"):
        if p.exists():
            p.chmod(p.stat().st_mode | stat.S_IXUSR | stat.S_IXGRP | stat.S_IXOTH)
    zpath = out / f"DTK-{target}.zip"
    with zipfile.ZipFile(zpath, "w", zipfile.ZIP_DEFLATED) as z:
        for p in sorted(root.rglob("*")):
            info = zipfile.ZipInfo.from_file(p, Path("DTK") / p.relative_to(root))
            if p.is_dir():
                z.writestr(info, b"")
            else:
                info.compress_type = zipfile.ZIP_DEFLATED
                z.writestr(info, p.read_bytes())
    return zpath


def main(argv=None) -> int:
    ap = argparse.ArgumentParser(prog="dtk pack", description="Build the portable DTK folders (no installer, no admin)")
    ap.add_argument("--out", default="dist", help="output folder (default ./dist)")
    ap.add_argument("--os", nargs="+", choices=sorted(UV_ASSET), default=sorted(UV_ASSET), dest="targets")
    a = ap.parse_args(argv)
    for target in a.targets:
        z = build(target, Path(a.out).resolve())
        print(f"{z} ({z.stat().st_size / 1e6:.1f} MB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
