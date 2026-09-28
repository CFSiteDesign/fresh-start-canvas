"""Engine configuration.

Normally everything comes from the desk: the installer pairs the engine (its own team login) and the Engine
page sends the proxy and the Instagram login, all kept in data/engine.json (local.py). Claude runs through
the desk's engine-claude function, so there's no API key on the Mac.

The older way still works for a hand-run engine: engine/.env with the keys from .env.example.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

from . import local

ENGINE_DIR = local.ENGINE_DIR
load_dotenv(ENGINE_DIR / ".env")

# Exact ids on purpose. Aliases have resolved to older models before.
MODEL_DRAFT = "claude-opus-5-5"
MODEL_SOURCE = "claude-sonnet-5"
MODEL_TRIAGE = "claude-haiku-4-5-20251001"


def _env(name: str) -> str:
    return os.environ.get(name, "").strip()


@dataclass(frozen=True)
class Config:
    ig_username: str
    ig_password: str
    # The authenticator app's setup key, if that's the two-factor code typed on the Engine page: the engine
    # makes its own codes with it when Instagram asks it to log in again.
    ig_totp_key: str | None
    # A signed-in browser session for the account (its Instagram sessionid), if that's how it was connected
    # instead of a password. Reused to log in, so no password or code is needed.
    ig_session: str | None
    ig_proxy: str | None
    supabase_url: str
    supabase_key: str
    supabase_service_role: bool
    engine_email: str
    engine_password: str
    # Empty: Claude goes through the desk (engine-claude). Set in .env to call Anthropic directly.
    anthropic_key: str
    tz: str
    tick_seconds: int
    sync_minutes: int
    dry_run: bool
    data_dir: Path

    @property
    def ig_ready(self) -> bool:
        # Connected either with a password or by reusing a signed-in browser session.
        return bool(self.ig_username and (self.ig_password or self.ig_session))

    @classmethod
    def load(cls) -> "Config":
        store = local.load()
        desk = local.desk()
        service_key = _env("SUPABASE_SERVICE_ROLE_KEY")
        email = store.get("email") or _env("ENGINE_EMAIL")
        password = store.get("password") or _env("ENGINE_PASSWORD")
        if not service_key and not (email and password):
            raise SystemExit("This engine isn't connected to the desk yet. Get the install command on the Engine page and run it.")
        url = desk["url"] or _env("SUPABASE_URL")
        key = service_key or desk["key"] or _env("SUPABASE_PUBLISHABLE_KEY")
        if not url or not key:
            raise SystemExit("The desk's address is missing. Run the install command from the Engine page again.")
        return cls(
            ig_username=store.get("ig_username") or _env("IG_USERNAME"),
            ig_password=store.get("ig_password") or _env("IG_PASSWORD"),
            ig_totp_key=store.get("ig_totp_key") or _env("IG_TOTP_KEY") or None,
            ig_session=store.get("ig_session") or _env("IG_SESSION") or None,
            ig_proxy=store.get("proxy") or _env("IG_PROXY") or None,
            supabase_url=url,
            supabase_key=key,
            supabase_service_role=bool(service_key),
            engine_email=email,
            engine_password=password,
            anthropic_key=_env("ANTHROPIC_API_KEY"),
            tz=_env("ENGINE_TZ") or "Europe/London",
            tick_seconds=int(_env("ENGINE_TICK_SECONDS") or "30"),
            sync_minutes=int(_env("ENGINE_SYNC_MINUTES") or "5"),
            dry_run=_env("DRY_RUN") == "1",
            data_dir=local.data_dir(),
        )
