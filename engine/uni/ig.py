"""Thin, guarded wrapper around instagrapi.

Every call to Instagram goes through `_call`, which paces reads, counts them
against the hourly budget, and turns Instagram's push-back into a `Paused`
exception the worker knows how to handle.
"""

from __future__ import annotations

import logging
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

from instagrapi import Client
from instagrapi import exceptions as ex

from . import guards
from .config import Config

log = logging.getLogger("uni.ig")


class Paused(Exception):
    """Instagram pushed back. `cooldown_s` set means resume after that; None means a human must look."""

    def __init__(self, reason: str, cooldown_s: int | None = None):
        super().__init__(reason)
        self.reason = reason
        self.cooldown_s = cooldown_s


# Cooldown then carry on.
COOLDOWN: list[tuple[type[Exception], int]] = [
    (ex.PleaseWaitFewMinutes, 30 * 60),
    (ex.RateLimitError, 60 * 60),
    (ex.ClientThrottledError, 60 * 60),
    (ex.ClientRequestTimeout, 5 * 60),
    (ex.ClientConnectionError, 5 * 60),
]

# Stop and wait for a person.
HARD_STOP: tuple[type[Exception], ...] = (
    ex.ChallengeRequired,
    ex.ChallengeError,
    ex.FeedbackRequired,
    ex.LoginRequired,
    ex.SentryBlock,
    ex.AccountSuspended,
    ex.ProxyAddressIsBlocked,
    ex.ReloginAttemptExceeded,
    ex.BadPassword,
    ex.ClientForbiddenError,
)


# An authenticator app's setup key: 16 or more letters and digits 2 to 7 (base32).
SETUP_KEY = re.compile(r"[A-Z2-7]{16,}")
_ERRORISH = re.compile(r"incorrect|isn.t (right|valid)|not valid|invalid|already|been used|expired|wrong|try again|doesn.t match|couldn.t", re.I)
_SENTENCE = re.compile(r"[A-Z][^\"{}\\<>\n]{10,200}?[.!?](?=\s|\"|$)")


def two_factor_code(typed: str) -> tuple[str, str | None]:
    """The code to give Instagram now, and an authenticator key to keep, from what was typed on the Engine page.

    A backup code (8 digits, each works once) or the authenticator app's current code goes as typed. The app's
    setup key makes the current code and is kept, so the engine can log itself back in later on its own.
    """
    s = re.sub(r"[\s=-]+", "", typed or "")
    if s and not s.isdigit() and SETUP_KEY.fullmatch(s.upper()):
        key = s.upper()
        return Client.totp_generate_code(key), key
    return s, None


def sessionid(value: str) -> str:
    """Pull the account's Instagram sessionid out of what was pasted: the value on its own, a whole cookie
    string it sits in (sessionid=...; ...), or a JSON blob with a sessionid field. Kept only in memory."""
    text = (value or "").strip().strip('"').strip("'")
    m = re.search(r'sessionid["\s:=]+([^";,\s}]+)', text, re.I)
    sid = m.group(1) if m else text
    sid = sid.strip().strip('"').strip("'")
    if not re.match(r"^\d{4,}", sid) or len(sid) < 30:
        raise ValueError("That doesn't look like a signed-in session. Copy the whole value again from a browser signed in to the account.")
    return sid


def instagram_said(data: Any) -> str | None:
    """Instagram's own words about a code it turned down ("This code has already been used", say), if it gave any."""
    strings: list[str] = []

    def collect(v: Any) -> None:
        if isinstance(v, str):
            strings.append(v)
        elif isinstance(v, dict):
            for child in v.values():
                collect(child)
        elif isinstance(v, list):
            for child in v:
                collect(child)

    collect(data)
    for text in strings:
        for m in _SENTENCE.finditer(text):
            sentence = m.group(0).strip()
            if _ERRORISH.search(sentence) and "code" in sentence.lower():
                return sentence[:200]
    return None


def _user_dict(u: Any) -> dict:
    return {
        "user_id": str(getattr(u, "pk", "")),
        "username": getattr(u, "username", None),
        "full_name": getattr(u, "full_name", None),
        "is_private": bool(getattr(u, "is_private", False)),
        "is_verified": bool(getattr(u, "is_verified", False)),
        "profile_pic_url": str(getattr(u, "profile_pic_url", "") or ""),
    }


def _profile_dict(u: Any) -> dict:
    d = _user_dict(u)
    d.update(
        {
            "bio": getattr(u, "biography", None),
            "followers": getattr(u, "follower_count", None),
            "following": getattr(u, "following_count", None),
            "posts": getattr(u, "media_count", None),
            "external_url": getattr(u, "external_url", None),
            "category": getattr(u, "category", None),
        }
    )
    return d


def _media_dict(m: Any) -> dict:
    user = getattr(m, "user", None)
    taken = getattr(m, "taken_at", None)
    return {
        "code": getattr(m, "code", None),
        "taken_at": taken.astimezone(timezone.utc).isoformat() if isinstance(taken, datetime) else None,
        "caption": (getattr(m, "caption_text", "") or "")[:500],
        "likes": getattr(m, "like_count", None),
        "comments": getattr(m, "comment_count", None),
        "user": _user_dict(user) if user else None,
    }


def _message_dict(msg: Any) -> dict:
    ts = getattr(msg, "timestamp", None)
    return {
        "item_id": str(getattr(msg, "id", "")),
        "user_id": str(getattr(msg, "user_id", "") or ""),
        "item_type": getattr(msg, "item_type", None),
        "text": getattr(msg, "text", None),
        # instagrapi gives the Mac's local time with no zone (Bali, on Ewan's Mac): store it as UTC.
        "timestamp": ts.astimezone(timezone.utc).isoformat() if isinstance(ts, datetime) else None,
    }


def _thread_dict(t: Any) -> dict:
    return {
        "thread_id": str(getattr(t, "id", "")),
        "users": [_user_dict(u) for u in (getattr(t, "users", None) or [])],
        "messages": [_message_dict(m) for m in (getattr(t, "messages", None) or [])],
        "pending": bool(getattr(t, "pending", False)),
    }


class IG:
    def __init__(self, cfg: Config):
        self.cfg = cfg
        self.cl = Client()
        self.cl.delay_range = [1, 3]
        if cfg.ig_proxy:
            self.cl.set_proxy(cfg.ig_proxy)
        self.session_path: Path = cfg.data_dir / "session.json"
        self.budget = guards.ReadBudget()
        self.user_id: str | None = None

    # Session ---------------------------------------------------------------

    def code_now(self) -> str:
        """A current two-factor code if the engine has the authenticator key, so it can log itself back in."""
        return Client.totp_generate_code(self.cfg.ig_totp_key) if self.cfg.ig_totp_key else ""

    def _relogin(self) -> None:
        """Log in for real: reuse the signed-in browser session if that's how it was connected, else the password."""
        if self.cfg.ig_session and not self.cfg.ig_password:
            self.cl.login_by_sessionid(sessionid(self.cfg.ig_session))
        else:
            self.cl.login(self.cfg.ig_username, self.cfg.ig_password, verification_code=self.code_now())

    def connect(self) -> None:
        """Reuse the saved session. Never logs in fresh on its own: that's the Engine page's Connect Instagram step."""
        if not self.session_path.exists():
            raise Paused("No Instagram session on this Mac yet. Connect Instagram on the Engine page in the desk.")
        self.cl.load_settings(self.session_path)
        try:
            if self.cfg.ig_password:
                self.cl.login(self.cfg.ig_username, self.cfg.ig_password, verification_code=self.code_now())
            self.cl.get_timeline_feed()  # validates the saved session; raises LoginRequired if it's stale
        except ex.LoginRequired:
            # Session expired. Keep the device uuids, log in again once the same way it was first connected.
            log.warning("session expired, re-logging in with the same device")
            old = self.cl.get_settings()
            self.cl.set_settings({})
            self.cl.set_uuids(old.get("uuids", {}))
            try:
                self._relogin()
                self.cl.get_timeline_feed()
            except Exception as e:  # noqa: BLE001
                raise self._translate(e) from e
        except Exception as e:  # noqa: BLE001
            raise self._translate(e) from e
        self.cl.dump_settings(self.session_path)
        self.user_id = str(self.cl.user_id)
        log.info("connected as %s (%s)", self.cfg.ig_username, self.user_id)

    def session_login(self, value: str, same_account: bool = False) -> str:
        """Connect by reusing a browser that's already signed in to the account: no password, no code.

        `value` is the account's Instagram sessionid, or a pasted cookie string it sits in. Reconnecting the
        same account keeps the saved device. Returns the username Instagram reports for the session.
        """
        sid = sessionid(value)
        if same_account and self.session_path.exists():
            self.cl.load_settings(self.session_path)
            self.cl.set_uuids(self.cl.get_settings().get("uuids", {}))
        self.cl.login_by_sessionid(sid)
        self.cl.get_timeline_feed()
        self.cl.dump_settings(self.session_path)
        self.user_id = str(self.cl.user_id)
        return str(self.cl.username or "").lower()

    def desk_login(self, username: str, password: str, ask_code: Callable[..., str], same_account: bool, code: str = "") -> str | None:
        """The first login, from the Engine page. Returns the authenticator key to keep, if that's what was typed.

        Two-factor: a code typed with the login (the account's backup code, say) goes in with it, in one attempt.
        Without one, or if Instagram turns it down, `ask_code` gets one from the desk: three codes in all. A code
        Instagram sends by email or text for a new device comes through the desk the same way. Reconnecting the
        same account keeps the saved device, so Instagram sees the same phone as before.
        """
        if same_account and self.session_path.exists():
            self.cl.load_settings(self.session_path)
        self.cl.challenge_code_handler = lambda _u, choice: ask_code("email" if getattr(choice, "name", "") == "EMAIL" else "text message")
        send, key = two_factor_code(code)
        tried = 0
        while True:
            try:
                self.cl.login(username, password, verification_code=send)
                break
            except ex.TwoFactorRequired:
                if not send:
                    typed = ask_code("two-factor")
                else:
                    tried += 1
                    if tried >= 3:
                        raise
                    typed = ask_code("two-factor", again=True, said=instagram_said(self.cl.last_json))
                send, key = two_factor_code(typed)
        self.cl.get_timeline_feed()
        self.cl.dump_settings(self.session_path)
        self.user_id = str(self.cl.user_id)
        return key

    def interactive_login(self, code_prompt: Callable[[str], str]) -> None:
        """One-time login used by login.py. Asks for the challenge code through `code_prompt`."""
        self.cl.challenge_code_handler = lambda username, choice: code_prompt(
            f"Instagram sent a code to your {choice}. Enter it: "
        )
        if self.session_path.exists():
            self.cl.load_settings(self.session_path)
        self.cl.login(self.cfg.ig_username, self.cfg.ig_password)
        self.cl.get_timeline_feed()
        self.cl.dump_settings(self.session_path)
        self.user_id = str(self.cl.user_id)

    # Guarded call ----------------------------------------------------------

    def _translate(self, e: Exception) -> Paused:
        for cls, cooldown in COOLDOWN:
            if isinstance(e, cls):
                return Paused(f"{type(e).__name__}: {e}", cooldown_s=cooldown)
        if isinstance(e, HARD_STOP):
            return Paused(f"{type(e).__name__}: {e}")
        return Paused(f"Unexpected Instagram error {type(e).__name__}: {e}", cooldown_s=15 * 60)

    def _call(self, fn: Callable, *args, soft: bool = False, **kwargs):
        """Paced and budgeted. Instagram's push-back becomes `Paused`; so does anything unexpected, unless `soft`,
        when it's left for the caller. Not-found answers are never push-back."""
        now = time.time()
        if not self.budget.allow(now):
            raise Paused("Hourly read budget used up", cooldown_s=20 * 60)
        time.sleep(guards.read_gap_seconds())
        self.budget.record(now)
        try:
            return fn(*args, **kwargs)
        except (ex.UserNotFound, ex.NotFoundError, ex.ClientNotFoundError, ex.PrivateAccount, ex.HashtagNotFound, ex.LocationNotFound, ex.DirectThreadNotFound):
            raise
        except Exception as e:  # noqa: BLE001
            if soft and not isinstance(e, HARD_STOP) and not any(isinstance(e, cls) for cls, _ in COOLDOWN):
                raise
            raise self._translate(e) from e

    # Reads -----------------------------------------------------------------

    def profile(self, username: str) -> dict:
        return _profile_dict(self._call(self.cl.user_info_by_username, username.lstrip("@")))

    def profile_by_id(self, user_id: str) -> dict:
        return _profile_dict(self._call(self.cl.user_info, str(user_id)))

    def recent_posts(self, user_id: str, amount: int = 6) -> list[dict]:
        return [_media_dict(m) for m in self._call(self.cl.user_medias, str(user_id), amount)]

    def hashtag_recent(self, tag: str, amount: int = 27) -> list[dict]:
        return [_media_dict(m) for m in self._call(self.cl.hashtag_medias_recent, tag.lstrip("#"), amount)]

    def hashtag_top(self, tag: str, amount: int = 9) -> list[dict]:
        return [_media_dict(m) for m in self._call(self.cl.hashtag_medias_top, tag.lstrip("#"), amount)]

    def places(self, query: str) -> list[dict]:
        found = self._call(self.cl.fbsearch_places, query)
        return [{"location_pk": getattr(p, "pk", None), "name": getattr(p, "name", None), "address": getattr(p, "address", None)} for p in found[:8]]

    def location_recent(self, location_pk: int, amount: int = 30) -> list[dict]:
        return [_media_dict(m) for m in self._call(self.cl.location_medias_recent, int(location_pk), amount)]

    def followers_of(self, username: str, amount: int = 100) -> list[dict]:
        user = self._call(self.cl.user_info_by_username, username.lstrip("@"))
        followers = self._call(self.cl.user_followers, str(user.pk), amount=amount)
        return [_user_dict(u) for u in followers.values()]

    def search_users(self, query: str) -> list[dict]:
        return [_user_dict(u) for u in self._call(self.cl.search_users, query)[:15]]

    # Direct ----------------------------------------------------------------

    def send_dm(self, user_id: str, text: str) -> dict:
        if self.cfg.dry_run:
            log.info("DRY RUN would send to %s: %s", user_id, text)
            return {"item_id": f"dry-{int(time.time())}", "thread_id": None}
        msg = self._call(self.cl.direct_send, text, user_ids=[int(user_id)])
        return {"item_id": str(msg.id), "thread_id": str(getattr(msg, "thread_id", "") or "")}

    def reply(self, thread_id: str, text: str) -> dict:
        if self.cfg.dry_run:
            log.info("DRY RUN would reply in %s: %s", thread_id, text)
            return {"item_id": f"dry-{int(time.time())}", "thread_id": thread_id}
        msg = self._call(self.cl.direct_answer, int(thread_id), text)
        return {"item_id": str(msg.id), "thread_id": str(thread_id)}

    def inbox(self, amount: int = 20) -> list[dict]:
        threads: list[dict] = []
        for box in ("primary", "general"):
            try:
                threads += [_thread_dict(t) for t in self._call(self.cl.direct_threads, amount, None, box, 20)]
            except Paused:
                raise
            except Exception as e:  # noqa: BLE001
                log.warning("inbox %s failed: %s", box, e)
        try:
            threads += [dict(_thread_dict(t), pending=True) for t in self._call(self.cl.direct_pending_inbox, amount)]
        except Paused:
            raise
        except Exception as e:  # noqa: BLE001
            log.warning("pending inbox failed: %s", e)
        return threads

    def thread(self, thread_id: str, amount: int = 40) -> dict:
        return _thread_dict(self._call(self.cl.direct_thread, int(thread_id), amount))

    # A shared account ------------------------------------------------------
    # Staff use the same account from the Instagram app, so before sending the engine checks it isn't
    # doubling up. If it can't tell, it carries on as it would have.

    def in_touch(self, user_id: str) -> bool:
        """Whether the account already has a conversation with them (staff messaged them, or they wrote in)."""
        try:
            found = self._call(self.cl.direct_thread_by_participants, [int(user_id)], soft=True)
            thread = found.get("thread") if isinstance(found.get("thread"), dict) else found
            thread_id = thread.get("thread_v2_id") or thread.get("thread_id")
            if not thread_id:
                return False
            items = thread.get("items")
            if items is None:
                items = self._call(self.cl.direct_thread, int(thread_id), 5, soft=True).messages
            return bool(items)
        except Paused:
            raise
        except Exception as e:  # noqa: BLE001
            log.info("no conversation found with %s (%s)", user_id, type(e).__name__)
            return False

    def replied_since(self, thread_id: str, since: datetime | None) -> bool:
        """Whether the account sent anything in the thread after `since`: someone answered from the app."""
        if since is None:
            return False
        try:
            messages = [_message_dict(m) for m in self._call(self.cl.direct_thread, int(thread_id), 5, soft=True).messages]
        except Paused:
            raise
        except Exception as e:  # noqa: BLE001
            log.info("couldn't read thread %s before replying (%s)", thread_id, type(e).__name__)
            return False
        me = str(self.cl.user_id)
        return any(m["user_id"] == me and m["timestamp"] and datetime.fromisoformat(m["timestamp"]) > since for m in messages)

    def mark_seen(self, thread_id: str) -> None:
        try:
            self._call(self.cl.direct_send_seen, int(thread_id))
        except Paused:
            raise
        except Exception:  # noqa: BLE001
            pass


def utcnow() -> datetime:
    return datetime.now(timezone.utc)
