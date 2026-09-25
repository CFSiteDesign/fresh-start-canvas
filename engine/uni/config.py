"""Environment and model configuration for the engine."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

ENGINE_DIR = Path(__file__).resolve().parents[1]
load_dotenv(ENGINE_DIR / ".env")

# Exact ids on purpose. Aliases have resolved to older models before.
MODEL_DRAFT = "claude-opus-5-5"
MODEL_SOURCE = "claude-sonnet-5"
MODEL_TRIAGE = "claude-haiku-4-5-20251001"


def _required(name: str) -> str:
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(f"{name} is not set. Copy engine/.env.example to engine/.env and fill it in.")
    return value


@dataclass(frozen=True)
class Config:
    ig_username: str
    ig_password: str
    ig_proxy: str | None
    supabase_url: str
    supabase_key: str
    supabase_service_role: bool
    engine_email: str
    engine_password: str
    anthropic_key: str
    tz: str
    tick_seconds: int
    sync_minutes: int
    dry_run: bool
    data_dir: Path

    @classmethod
    def load(cls, *, need_ig: bool = True) -> "Config":
        data_dir = ENGINE_DIR / "data"
        data_dir.mkdir(exist_ok=True)
        # Lovable Cloud does not expose the service role key, so the engine can
        # instead sign in as a team user with the publishable key. Either works.
        service_key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "").strip()
        publishable = os.environ.get("SUPABASE_PUBLISHABLE_KEY", "").strip()
        if not service_key and not publishable:
            raise SystemExit("Set SUPABASE_SERVICE_ROLE_KEY, or SUPABASE_PUBLISHABLE_KEY plus ENGINE_EMAIL and ENGINE_PASSWORD, in engine/.env.")
        if not service_key:
            _required("ENGINE_EMAIL")
            _required("ENGINE_PASSWORD")
        return cls(
            ig_username=_required("IG_USERNAME") if need_ig else os.environ.get("IG_USERNAME", ""),
            ig_password=_required("IG_PASSWORD") if need_ig else os.environ.get("IG_PASSWORD", ""),
            ig_proxy=os.environ.get("IG_PROXY", "").strip() or None,
            supabase_url=_required("SUPABASE_URL"),
            supabase_key=service_key or publishable,
            supabase_service_role=bool(service_key),
            engine_email=os.environ.get("ENGINE_EMAIL", "").strip(),
            engine_password=os.environ.get("ENGINE_PASSWORD", "").strip(),
            anthropic_key=_required("ANTHROPIC_API_KEY"),
            tz=os.environ.get("ENGINE_TZ", "Australia/Brisbane"),
            tick_seconds=int(os.environ.get("ENGINE_TICK_SECONDS", "30")),
            sync_minutes=int(os.environ.get("ENGINE_SYNC_MINUTES", "5")),
            dry_run=os.environ.get("DRY_RUN", "0") == "1",
            data_dir=data_dir,
        )
