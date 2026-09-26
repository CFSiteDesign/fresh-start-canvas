"""Claude through the desk's engine-claude function, on the desk's own API key.

It quacks like anthropic.Anthropic for what the agent uses (client.messages.create), and signs each call
with the engine's current desk session. A hand-run engine with ANTHROPIC_API_KEY in .env calls Anthropic
directly instead.
"""

from __future__ import annotations

import anthropic

from .config import Config
from .db import DB


class DeskClaude:
    def __init__(self, db: DB, url: str, publishable_key: str):
        self._db = db
        self._client = anthropic.Anthropic(
            api_key="via-desk",
            base_url=f"{url}/functions/v1/engine-claude",
            default_headers={"apikey": publishable_key},
            max_retries=2,
            timeout=180,
        )

    @property
    def messages(self):
        return self._client.with_options(auth_token=self._db.access_token()).messages


def claude_for(cfg: Config, db: DB):
    if cfg.anthropic_key:
        return anthropic.Anthropic(api_key=cfg.anthropic_key)
    return DeskClaude(db, cfg.supabase_url, cfg.supabase_key)
