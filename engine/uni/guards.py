"""Rules the engine checks before it touches Instagram.

Charlie's call, 25 Sep 2026: no warm-up ramp and no built-in daily cap. The desk
can set a cap, a sending window and a gap between sends; zero means no limit.
Charlie's call, 28 Sep 2026: no proxy, so outreach is held to 20 an hour by
default instead (Settings can change it). Replies to people who wrote back
don't count towards it.

Everything here is pure: no network, no database.
"""

from __future__ import annotations

import random
from collections import deque
from datetime import datetime, time, timedelta
from zoneinfo import ZoneInfo

# Seconds between two reads (profile, hashtag, inbox). Pacing, not a cap.
READ_GAP_MIN = 1.5
READ_GAP_MAX = 4.0

# Reads allowed in any rolling hour. Instagram throttles well before this.
READS_PER_HOUR = 300

# Outreach (first messages and follow-ups) allowed in any rolling hour, unless Settings says otherwise.
DEFAULT_OUTREACH_PER_HOUR = 20
OUTREACH_KINDS = ("opener", "followup")

# Default gap between two sends when the desk has not set one.
DEFAULT_GAP_MIN_S = 30
DEFAULT_GAP_MAX_S = 90

OPENER_MAX_CHARS = 300
REPLY_MAX_CHARS = 600


def local_now(tz: str) -> datetime:
    return datetime.now(ZoneInfo(tz))


def in_send_window(now: datetime, start: time, end: time) -> bool:
    """True when the local clock sits inside [start, end). A window of 00:00 to 00:00 means always."""
    if start == end:
        return True
    current = now.time().replace(second=0, microsecond=0)
    if start < end:
        return start <= current < end
    return current >= start or current < end  # overnight window


def next_window_open(now: datetime, start: time, end: time) -> datetime:
    today_open = now.replace(hour=start.hour, minute=start.minute, second=0, microsecond=0)
    if now.time() < start:
        return today_open
    return today_open + timedelta(days=1)


def cap_for(daily_cap: int | None) -> int | None:
    """The daily cap in force. None means no limit."""
    return daily_cap if daily_cap and daily_cap > 0 else None


def send_gap_seconds(min_s: float | None = None, max_s: float | None = None) -> float:
    lo = DEFAULT_GAP_MIN_S if min_s is None else max(0.0, float(min_s))
    hi = DEFAULT_GAP_MAX_S if max_s is None else max(lo, float(max_s))
    return random.uniform(lo, hi)


def read_gap_seconds() -> float:
    return random.uniform(READ_GAP_MIN, READ_GAP_MAX)


def gap_elapsed(last_sent_at: datetime | None, now: datetime, gap_seconds: float) -> bool:
    if last_sent_at is None or gap_seconds <= 0:
        return True
    return (now - last_sent_at).total_seconds() >= gap_seconds


class ReadBudget:
    """Rolling one-hour read counter."""

    def __init__(self, limit: int = READS_PER_HOUR):
        self.limit = limit
        self._stamps: deque[float] = deque()

    def allow(self, now_ts: float) -> bool:
        while self._stamps and now_ts - self._stamps[0] > 3600:
            self._stamps.popleft()
        return len(self._stamps) < self.limit

    def record(self, now_ts: float) -> None:
        self._stamps.append(now_ts)

    def used(self) -> int:
        return len(self._stamps)


def validate_opener(body: str) -> str | None:
    """Return a reason the opener must not go out, or None if it is fine."""
    text = body.strip()
    if not text:
        return "empty"
    if len(text) > OPENER_MAX_CHARS:
        return f"over {OPENER_MAX_CHARS} characters"
    lowered = text.lower()
    if "http://" in lowered or "https://" in lowered or "www." in lowered or ".com" in lowered:
        return "contains a link (first messages must not)"
    if "—" in text:
        return "contains an em dash"
    if text.count("!") > 1:
        return "more than one exclamation mark"
    return None


def validate_reply(body: str) -> str | None:
    text = body.strip()
    if not text:
        return "empty"
    if len(text) > REPLY_MAX_CHARS:
        return f"over {REPLY_MAX_CHARS} characters"
    if "—" in text:
        return "contains an em dash"
    return None


def outreach_cap(value: object) -> int | None:
    """Outreach allowed per rolling hour; None means no limit (0 in Settings)."""
    try:
        n = int(value)  # type: ignore[arg-type]
    except (TypeError, ValueError):
        n = DEFAULT_OUTREACH_PER_HOUR
    return n if n > 0 else None
