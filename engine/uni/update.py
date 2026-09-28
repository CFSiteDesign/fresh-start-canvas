"""Keeps the engine on the version the desk serves, so a change to the engine reaches this Mac by itself.

At start and every few minutes the engine asks the desk which version is current (engine-install?version).
If it's a different one, it downloads it with its own desk login, unpacks it next to itself, checks that it
starts (run.py --check), swaps it in and restarts in place. Its data (the key, the Instagram session, the
logins) stays where it is, in data/. The version it replaced is kept in .previous/.

Only the installed background service does this: not a hand-run engine (no bin/uv), not --once, and not
with UNI_ENGINE_NO_UPDATE=1. Engines installed before 28 Sep 2026 can't; the Engine page says so.
"""

from __future__ import annotations

import base64
import hashlib
import io
import logging
import os
import shutil
import subprocess
import sys
import tarfile
from pathlib import Path

import requests

from . import local

log = logging.getLogger("uni.update")

CHECK_SECONDS = 5 * 60
ROOT = local.ENGINE_DIR
STAGE = ROOT / ".update"
PREVIOUS = ROOT / ".previous"
UV = ROOT / "bin" / "uv"
# Never touched by an update, whatever a download says.
KEEP = {"data", ".venv", "bin", "python", "cache", ".update", ".previous", ".env"}


class Failed(Exception):
    pass


def enabled() -> bool:
    return UV.exists() and os.environ.get("UNI_ENGINE_NO_UPDATE") != "1"


def latest(desk: dict[str, str]) -> str | None:
    """The version the desk serves now, or None if it can't be reached."""
    try:
        r = requests.get(f"{desk['url']}/functions/v1/engine-install", params={"version": ""}, timeout=15)
        r.raise_for_status()
        return str(r.json().get("version") or "").strip() or None
    except (requests.RequestException, ValueError) as e:
        log.info("couldn't check for an update (%s)", type(e).__name__)
        return None


def download(desk: dict[str, str]) -> tuple[str, bytes]:
    store = local.load()
    r = requests.post(
        f"{desk['url']}/auth/v1/token",
        params={"grant_type": "password"},
        headers={"apikey": desk["key"]},
        json={"email": store.get("email"), "password": store.get("password")},
        timeout=30,
    )
    if r.status_code != 200:
        raise Failed(f"the desk didn't accept the engine's login ({r.status_code})")
    token = r.json()["access_token"]
    r = requests.get(f"{desk['url']}/functions/v1/engine-install", params={"bundle": ""}, headers={"Authorization": f"Bearer {token}", "apikey": desk["key"]}, timeout=120)
    if r.status_code != 200:
        raise Failed(f"the desk didn't hand over the new version ({r.status_code})")
    body = r.json()
    tgz = base64.b64decode(body["bundle"])
    if hashlib.sha256(tgz).hexdigest() != body.get("sha256"):
        raise Failed("the download didn't match its checksum")
    return str(body["version"]), tgz


def unpack(tgz: bytes) -> list[str]:
    """Into .update/, refusing anything that would land outside it. Returns the top-level names."""
    shutil.rmtree(STAGE, ignore_errors=True)
    STAGE.mkdir()
    with tarfile.open(fileobj=io.BytesIO(tgz), mode="r:gz") as tar:
        names = sorted({Path(m.name).parts[0] for m in tar.getmembers() if Path(m.name).parts and Path(m.name).parts[0] not in (".", "..")})
        if not names or KEEP & set(names) or "run.py" not in names or "version.txt" not in names:
            raise Failed("the download isn't an engine")
        tar.extractall(STAGE, filter="data")
    return names


def install_requirements() -> None:
    """Only when they changed; the installer's own uv, into the same Python."""
    new = (STAGE / "requirements.txt").read_bytes()
    old = (ROOT / "requirements.txt").read_bytes() if (ROOT / "requirements.txt").exists() else b""
    if new == old:
        return
    env = {**os.environ, "UV_PYTHON_PREFERENCE": "only-managed", "UV_CACHE_DIR": str(ROOT / "cache")}
    try:
        r = subprocess.run([str(UV), "pip", "install", "--quiet", "--python", sys.executable, "-r", str(STAGE / "requirements.txt")], env=env, capture_output=True, text=True, timeout=600)
    finally:
        shutil.rmtree(ROOT / "cache", ignore_errors=True)
    if r.returncode != 0:
        raise Failed(f"couldn't install its parts: {(r.stderr or r.stdout).strip()[-300:]}")


def check() -> None:
    env = {**os.environ, "UNI_ENGINE_NO_UPDATE": "1", "PYTHONDONTWRITEBYTECODE": "1"}
    r = subprocess.run([sys.executable, str(STAGE / "run.py"), "--check"], cwd=STAGE, env=env, capture_output=True, text=True, timeout=180)
    if r.returncode != 0:
        raise Failed(f"it didn't start: {(r.stderr or r.stdout).strip()[-300:]}")


def swap(names: list[str]) -> None:
    """Old files to .previous/, new ones in; version.txt last, so a swap cut short is tried again."""
    shutil.rmtree(PREVIOUS, ignore_errors=True)
    PREVIOUS.mkdir()
    for name in [n for n in names if n != "version.txt"] + ["version.txt"]:
        if (ROOT / name).exists():
            os.replace(ROOT / name, PREVIOUS / name)
        os.replace(STAGE / name, ROOT / name)


def restart() -> None:
    log.info("restarting on the new version")
    logging.shutdown()
    os.execv(sys.executable, [sys.executable, str(ROOT / "run.py"), *sys.argv[1:]])


def run(why: str) -> None:
    """If the desk serves a different version, switch to it and restart. Otherwise (or if anything fails) carry on."""
    if not enabled() or not local.paired():
        return
    desk = local.desk()
    current = local.version()
    want = latest(desk) if desk["url"] else None
    if not want or want == current:
        return
    log.info("updating the engine from %s to %s (%s)", current, want, why)
    try:
        got, tgz = download(desk)
        if got == current:
            return
        names = unpack(tgz)
        if (STAGE / "version.txt").read_text().strip() != got:
            raise Failed("the download's version doesn't match")
        install_requirements()
        check()
        swap(names)
    except Exception as e:  # noqa: BLE001
        log.warning("update to %s failed, staying on %s: %s", want, current, e)
        return
    finally:
        shutil.rmtree(STAGE, ignore_errors=True)
    restart()
