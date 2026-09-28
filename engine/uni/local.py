"""What the engine keeps on its own Mac, in data/ (readable by this Mac's user only).

engine.json   its desk login (from pairing), the proxy, the Instagram login (and authenticator key, if given), the Mac's name
engine_key.pem, session.json   its key pair and Instagram session (keys.py, ig.py)

desk.json and version.txt sit next to run.py: the installer ships them (scripts/pack-engine.mjs).
"""

from __future__ import annotations

import json
import os
import subprocess
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

ENGINE_DIR = Path(__file__).resolve().parents[1]
DATA = ENGINE_DIR / "data"
STORE = DATA / "engine.json"


def data_dir() -> Path:
    DATA.mkdir(mode=0o700, exist_ok=True)
    return DATA


def load() -> dict[str, Any]:
    try:
        return json.loads(STORE.read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        return {}


def save(**fields: Any) -> dict[str, Any]:
    """Merge fields in (None removes one) and write atomically, owner-only."""
    data = load()
    for k, v in fields.items():
        if v is None:
            data.pop(k, None)
        else:
            data[k] = v
    data_dir()
    tmp = STORE.with_suffix(".tmp")
    fd = os.open(tmp, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    with os.fdopen(fd, "w") as f:
        json.dump(data, f, indent=2)
    os.replace(tmp, STORE)
    return data


def paired() -> bool:
    d = load()
    return bool(d.get("email") and d.get("password"))


def desk() -> dict[str, str]:
    """The desk's address and publishable key. Shipped in desk.json; SUPABASE_URL / SUPABASE_PUBLISHABLE_KEY override."""
    try:
        shipped = json.loads((ENGINE_DIR / "desk.json").read_text())
    except (FileNotFoundError, json.JSONDecodeError):
        shipped = {}
    return {
        "url": (os.environ.get("SUPABASE_URL") or shipped.get("url") or "").rstrip("/"),
        "key": os.environ.get("SUPABASE_PUBLISHABLE_KEY") or shipped.get("key") or "",
    }


def version() -> str:
    try:
        return (ENGINE_DIR / "version.txt").read_text().strip()
    except FileNotFoundError:
        return "dev"


def machine_name() -> str:
    """The Mac's own name, as in System Settings (e.g. "Ewan's MacBook Pro")."""
    try:
        name = subprocess.run(["scutil", "--get", "ComputerName"], capture_output=True, text=True, timeout=5).stdout.strip()
        if name:
            return name[:80]
    except (OSError, subprocess.SubprocessError):
        pass
    import socket

    return socket.gethostname()[:80]


def normalise_proxy(text: str) -> str:
    """Accept the shapes proxy providers hand out and return scheme://user:pass@host:port.

    http://user:pass@host:port   user:pass@host:port   host:port:user:pass   host:port   socks5://...
    """
    s = text.strip()
    if not s:
        raise ValueError("Paste the proxy address first.")
    if "://" in s:
        scheme, rest = s.split("://", 1)
        scheme = scheme.lower()
    else:
        scheme, rest = "http", s
    if scheme not in ("http", "https", "socks5", "socks5h"):
        raise ValueError("The proxy should start with http:// or socks5://.")
    if "@" not in rest:
        parts = rest.split(":")
        if len(parts) == 4:
            host, port, user, pw = parts
            rest = f"{user}:{pw}@{host}:{port}"
        elif len(parts) != 2:
            raise ValueError("That doesn't look like a proxy address. It should look like http://user:pass@host:port.")
    url = f"{scheme}://{rest}"
    parsed = urlsplit(url)
    if not parsed.hostname or not parsed.port:
        raise ValueError("The proxy address needs a host and a port, like host:port.")
    return url


def proxy_label(proxy: str | None) -> str | None:
    """host:port only, never the login. Safe to show in the desk."""
    if not proxy:
        return None
    parsed = urlsplit(proxy)
    return f"{parsed.hostname}:{parsed.port}" if parsed.hostname else None
