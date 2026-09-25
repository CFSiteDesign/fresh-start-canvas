"""Rules that keep the account under Instagram's radar.

Everything here is pure: no network, no database. The worker asks these
questions before it touches Instagram.
"""

from __future__ import annotations

import random
from collections import deque
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

# Automated sends per day by warm-up week. Week 5 onwards stays at the last value.
RAMP = [10, 20, 30, 40]

# Seconds between two sends.
SEND_GAP_MIN = 4 * 60
SEND_GAP_MAX = 12 * 60

# Seconds between two reads (profile, hashtag, inbox).
READ_GAP_MIN = 2.0
READ_GAP_MAX = 6.0

# Reads allowed in any rolling hour.
READS_PER_HOUR = 150

# Follow-up rules.
OPENER_MAX_CHARS = 300
REPLY_MAX_CHARS = 600


def local_now(tz: str) -> datetime:
    return datetime.now(ZoneInfo(tz))


def in_send_window(now: datetime, start: time, end: time) -> bool:
    """True when the local clock sits inside [start, end)."""
    current = now.time().replace(second=0, microsecond=0)
    return start <= current < end


def next_window_open(now: datetime, start: time, end: time) -> datetime:
    """When the window next opens, in the same timezone as `now`."""
    today_open = now.replace(hour=start.hour, minute=start.minute, second=0, microsecond=0)
    if now.time() < start:
        return today_open
    return today_open + timedelta(days=1)


def ramp_cap(warmup_started: date | None, today: date, daily_cap: int) -> int:
    """Daily cap for today, the warm-up ramp capped by the account's own limit."""
    if warmup_started is None:
        week = 1
    else:
        day = (today - warmup_started).days + 1
        week = max(1, (day - 1) // 7 + 1)
    ramp = RAMP[min(week, len(RAMP)) - 1]
    return max(0, min(ramp, daily_cap))


def warmup_info(warmup_started: date | None, today: date, daily_cap: int) -> dict:
    cap = ramp_cap(warmup_started, today, daily_cap)
    if warmup_started is None:
        return {"day": 0, "week": 1, "cap": cap}
    day = (today - warmup_started).days + 1
    return {"day": day, "week": max(1, (day - 1) // 7 + 1), "cap": cap}


def send_gap_seconds() -> float:
    return random.uniform(SEND_GAP_MIN, SEND_GAP_MAX)


def read_gap_seconds() -> float:
    return random.uniform(READ_GAP_MIN, READ_GAP_MAX)


def gap_elapsed(last_sent_at: datetime | None, now: datetime, gap_seconds: float) -> bool:
    if last_sent_at is None:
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
