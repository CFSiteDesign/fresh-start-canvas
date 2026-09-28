"""Setup steps from the Engine page: test and keep the proxy, log in to Instagram.

The desk writes an engine_requests row with the details sealed to this engine's key (keys.py). The engine
opens it, does the step, wipes the sealed details and reports back in plain words. If Instagram asks for a
code, the row goes to needs_code, the desk shows a box, and the code comes back sealed the same way.
"""

from __future__ import annotations

import logging
import time
from dataclasses import replace
from typing import Callable

import requests
from instagrapi import exceptions as ex

from . import keys, local
from .config import Config
from .db import DB, now_iso
from .ig import IG, instagram_said
from .ig import sessionid as ig_session_id

log = logging.getLogger("uni.setup")

CODE_WAIT_SECONDS = 10 * 60


class Failed(Exception):
    """A setup step that didn't work, with the message for the desk (and what went wrong, for looking into it)."""

    def __init__(self, message: str, result: dict | None = None):
        super().__init__(message)
        self.result = result


def where(proxy: str) -> dict:
    """The address and place the internet sees through this proxy."""
    proxies = {"http": proxy, "https": proxy}
    try:
        r = requests.get("http://ip-api.com/json/?fields=status,country,city,query", proxies=proxies, timeout=25)
        j = r.json()
        if j.get("status") == "success":
            place = ", ".join(p for p in (j.get("city"), j.get("country")) if p)
            return {"ip": j.get("query"), "place": place}
    except (requests.RequestException, ValueError):
        pass
    try:
        r = requests.get("https://ipinfo.io/json", proxies=proxies, timeout=25)
        j = r.json()
        place = ", ".join(p for p in (j.get("city"), j.get("country")) if p)
        return {"ip": j.get("ip"), "place": place}
    except (requests.RequestException, ValueError) as e:
        raise Failed(f"Couldn't get through the proxy. Check the address and that the proxy is paid up. ({type(e).__name__})") from e


def session_failure(e: Exception) -> str:
    if isinstance(e, (ex.LoginRequired, ex.ChallengeRequired, ex.ChallengeError)):
        return "That signed-in session didn't work. It may have been signed out. Open the account in a browser that's signed in right now and copy the value again."
    if isinstance(e, (ex.ClientConnectionError, ex.ClientRequestTimeout, requests.RequestException)):
        return "Couldn't reach Instagram. Check this Mac's internet connection, then try again."
    return f"That signed-in session didn't work ({type(e).__name__}). Copy the value again from a browser that's signed in to the account."


def login_failure(e: Exception, proxy: bool = False) -> str:
    if isinstance(e, ex.BadPassword):
        return "Instagram says that password isn't right."
    if isinstance(e, ex.TwoFactorRequired):
        return "Instagram didn't accept the two-factor code. Each backup code works once, so use one that hasn't been used, then press Connect again."
    if isinstance(e, ex.ProxyAddressIsBlocked):
        return "Instagram has blocked this proxy's address. Change the proxy on the Engine page, then connect again."
    if isinstance(e, (ex.ChallengeRequired, ex.ChallengeError, ex.SelectContactPointRecoveryForm, ex.RecaptchaChallengeForm)):
        return "Instagram wants to check it's really you. Open Instagram on a phone that's logged in to this account, tap This was me, then press Connect again."
    if isinstance(e, (ex.PleaseWaitFewMinutes, ex.RateLimitError, ex.ClientThrottledError)):
        return "Instagram asked for a pause. Wait 30 minutes, then press Connect again."
    if isinstance(e, ex.AccountSuspended):
        return "Instagram says this account is suspended."
    if isinstance(e, (ex.ClientConnectionError, ex.ClientRequestTimeout, requests.RequestException)):
        if proxy:
            return "Couldn't reach Instagram through the proxy. Check the proxy, then press Connect again."
        return "Couldn't reach Instagram. Check this Mac's internet connection, then press Connect again."
    return f"Instagram didn't accept the login ({type(e).__name__}). Press Connect to try again."


class Setup:
    def __init__(self, cfg: Config, db: DB, on_change: Callable[[Config], None]):
        self.cfg = cfg
        self.db = db
        self.on_change = on_change

    # Reporting ------------------------------------------------------------

    def report(self) -> None:
        """Tell the desk who this engine is and how far it's set up. Every tick doubles as its heartbeat."""
        self.db.engine_status(
            last_seen_at=now_iso(),
            machine=local.load().get("machine") or local.machine_name(),
            version=local.version(),
            public_key=keys.public_key_b64(),
            proxy_label=local.proxy_label(self.cfg.ig_proxy),
            ig_username=self.cfg.ig_username or None,
        )

    def check_proxy_on_start(self) -> None:
        """Re-test the saved proxy when the engine starts, so the desk shows where it is now."""
        if not self.cfg.ig_proxy:
            return
        try:
            seen = where(self.cfg.ig_proxy)
            self.db.engine_status(proxy_ip=seen["ip"], proxy_place=seen["place"], proxy_checked_at=now_iso())
        except Failed as e:
            log.warning("proxy check on start failed: %s", e)

    # Requests -------------------------------------------------------------

    def tick(self) -> None:
        req = self.db.next_setup_request()
        if not req:
            return
        rid = req["id"]
        self.db.update_setup_request(rid, status="working")
        try:
            details = keys.open_sealed(req["payload"] or "")
        except Exception:  # noqa: BLE001
            self.db.update_setup_request(rid, status="failed", payload=None, message="This engine couldn't read that. Reload the Engine page and try again.")
            return
        # The sealed details are only needed now: wipe them from the desk straight away.
        self.db.update_setup_request(rid, payload=None)
        try:
            if req["kind"] == "proxy":
                self.proxy(rid, details)
            elif req["kind"] == "ig_login":
                self.ig_login(rid, details)
            else:
                raise Failed("Unknown setup step.")
        except Failed as e:
            self.db.update_setup_request(rid, status="failed", code=None, message=str(e), **({"result": e.result} if e.result is not None else {}))
        except Exception as e:  # noqa: BLE001
            log.exception("setup step failed")
            self.db.update_setup_request(rid, status="failed", code=None, message=f"Something went wrong on the engine ({type(e).__name__}). Try again.")

    def proxy(self, rid: str, details: dict) -> None:
        try:
            proxy = local.normalise_proxy(str(details.get("proxy") or ""))
        except ValueError as e:
            raise Failed(str(e)) from e
        seen = where(proxy)
        local.save(proxy=proxy)
        self.cfg = replace(self.cfg, ig_proxy=proxy)
        self.db.engine_status(proxy_label=local.proxy_label(proxy), proxy_ip=seen["ip"], proxy_place=seen["place"], proxy_checked_at=now_iso())
        self.db.update_setup_request(rid, status="done", result=seen, message=f"Working: {seen['ip']}" + (f", {seen['place']}" if seen["place"] else ""))
        self.on_change(self.cfg)

    def ig_login(self, rid: str, details: dict) -> None:
        username = str(details.get("username") or "").strip().lstrip("@").lower()
        password = str(details.get("password") or "")
        session = str(details.get("session") or "").strip()
        code = str(details.get("code") or "").strip()
        if session:
            return self.ig_session_login(rid, username, session)
        if not username or not password:
            raise Failed("Type the Instagram username and password.")
        asked: dict = {}

        def ask_code(how: str, again: bool = False, said: str | None = None) -> str:
            asked.clear()
            asked.update({"via": how, **({"again": True} if again else {}), **({"said": said} if said else {})})
            self.db.update_setup_request(rid, status="needs_code", result=dict(asked))
            deadline = time.time() + CODE_WAIT_SECONDS
            while time.time() < deadline:
                time.sleep(3)
                row = self.db.setup_request(rid) or {}
                if row.get("code"):
                    try:
                        typed = str(keys.open_sealed(row["code"]).get("code") or "").strip().replace(" ", "")
                    finally:
                        self.db.update_setup_request(rid, status="working", code=None)
                    if typed:
                        return typed
                if row.get("status") == "failed":
                    raise Failed("Cancelled.")
            raise Failed("No code came through in 10 minutes. Press Connect to try again.")

        same = username == self.cfg.ig_username
        trial = replace(self.cfg, ig_username=username, ig_password=password)
        ig = IG(trial)
        try:
            key = ig.desk_login(username, password, ask_code, same_account=same, code=code)
        except Failed:
            raise
        except Exception as e:  # noqa: BLE001
            log.warning("instagram login failed: %s: %s", type(e).__name__, e)
            message = login_failure(e, proxy=bool(self.cfg.ig_proxy))
            said = instagram_said(ig.cl.last_json) if isinstance(e, ex.TwoFactorRequired) else None
            if said:
                message += f" Instagram said: \u201c{said}\u201d"
            raise Failed(message, result={**asked, "detail": f"{type(e).__name__}: {e}"[:400]}) from e

        # Keep an authenticator key (the engine logs itself back in with it); a new account drops the old one.
        key = key or (self.cfg.ig_totp_key if same else None)
        local.save(ig_username=username, ig_password=password, ig_totp_key=key)
        self.cfg = replace(trial, ig_totp_key=key)
        account = self.db.ensure_account(username)
        # A reconnect after Instagram pushed back: clear the old reason, but leave it paused for a person to start.
        if account.get("status") == "paused" and account.get("status_reason") and not account["status_reason"].startswith("Connected"):
            self.db.update_account(account["id"], status_reason="Reconnected. Press Start sending when you're ready.", cooldown_until=None)
        self.db.engine_status(ig_username=username, ig_connected_at=now_iso())
        self.db.update_setup_request(rid, status="done", result={"username": username}, message=f"Connected as @{username}")
        self.on_change(self.cfg)

    def ig_session_login(self, rid: str, username: str, session: str) -> None:
        """Connect by reusing a browser that's already signed in to the account: no password, no code."""
        try:
            sid = ig_session_id(session)
        except ValueError as e:
            raise Failed(str(e)) from e
        same = bool(username) and username == self.cfg.ig_username
        trial = replace(self.cfg, ig_session=sid, ig_password="", ig_username=username or self.cfg.ig_username)
        ig = IG(trial)
        try:
            who = ig.session_login(sid, same_account=same)
        except Exception as e:  # noqa: BLE001
            log.warning("instagram session login failed: %s: %s", type(e).__name__, e)
            raise Failed(session_failure(e), result={"detail": f"{type(e).__name__}: {e}"[:400]}) from e
        username = who or username
        if not username:
            raise Failed("Connected, but couldn't read which account it is. Try again.")
        # A session replaces a password login for this account: drop the old password and authenticator key.
        local.save(ig_username=username, ig_session=sid, ig_password=None, ig_totp_key=None)
        self.cfg = replace(trial, ig_username=username)
        account = self.db.ensure_account(username)
        if account.get("status") == "paused" and account.get("status_reason") and not account["status_reason"].startswith("Connected"):
            self.db.update_account(account["id"], status_reason="Reconnected. Press Start sending when you're ready.", cooldown_until=None)
        self.db.engine_status(ig_username=username, ig_connected_at=now_iso())
        self.db.update_setup_request(rid, status="done", result={"username": username}, message=f"Connected as @{username}")
        self.on_change(self.cfg)
