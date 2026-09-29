"""The loop. Heartbeat and setup steps from the desk, then (once Instagram is connected) jobs, sends, inbox."""

from __future__ import annotations

import logging
import time
from datetime import datetime, time as dtime, timedelta, timezone

from instagrapi import exceptions as ex

from . import agent, guards, local, update
from .config import MODEL_DRAFT, Config
from .db import DB, now_iso
from .desk_claude import claude_for
from .ig import IG, Paused
from .setup import Setup

log = logging.getLogger("uni.worker")

# Setup steps from the Engine page are picked up this often, so the desk never waits long.
SETUP_POLL_SECONDS = 4

# The account is Mad Monkey's main Instagram, which staff use too (Charlie, 28 Sep 2026). The engine only follows
# conversations with students it has messaged; the rest of the inbox (guests, partners, staff's own outreach) is
# never read into the desk or answered.
FOLLOWED_STAGES = ("sent", "replied", "interested", "applied", "onboarded", "active")
ANSWERED = "Someone already replied in Instagram, so this wasn't sent."
IN_TOUCH = "The account already has a conversation with them (staff may have messaged them), so this wasn't sent. Message them from Instagram if you want to."


def _parse_time(value: str) -> dtime:
    h, m = value.split(":")[:2]
    return dtime(int(h), int(m))


def _parse_ts(value: str | None) -> datetime | None:
    if not value:
        return None
    return datetime.fromisoformat(value.replace("Z", "+00:00"))


class Worker:
    def __init__(self, cfg: Config, updates: bool = False):
        self.cfg = cfg
        # The background service follows the desk's version (update.py); it checked once already at start.
        self.updates = updates
        self.last_update_check = time.time()
        self.db = DB(cfg.supabase_url, cfg.supabase_key, email="" if cfg.supabase_service_role else cfg.engine_email, password="" if cfg.supabase_service_role else cfg.engine_password)
        self.claude = claude_for(cfg, self.db)
        self.setup = Setup(cfg, self.db, self.use)
        self.ig: IG | None = None
        self.account: dict | None = None
        self.next_gap = self.pick_gap()
        self.last_sync = 0.0
        self.connected = False
        self.use(cfg)

    def use(self, cfg: Config) -> None:
        """(Re)load the Instagram side, at start and after a setup step: a new proxy or a new login."""
        self.cfg = cfg
        self.connected = False
        if cfg.ig_ready:
            self.ig = IG(cfg)
            self.account = self.db.ensure_account(cfg.ig_username)
        else:
            self.ig = None
            self.account = None

    # Account state -------------------------------------------------------

    def refresh_account(self) -> dict:
        assert self.account is not None
        self.account = self.db.account(self.cfg.ig_username) or self.account
        return self.account

    def pause(self, reason: str, cooldown_s: int | None) -> None:
        if self.account is None:
            return
        if cooldown_s:
            until = datetime.now(timezone.utc) + timedelta(seconds=cooldown_s)
            log.warning("cooldown %ss: %s", cooldown_s, reason)
            self.db.update_account(self.account["id"], status="cooldown", status_reason=reason, cooldown_until=until.isoformat())
        else:
            log.error("PAUSED, needs a human: %s", reason)
            self.db.update_account(self.account["id"], status="paused", status_reason=reason, cooldown_until=None)
        self.connected = False

    def lift_cooldown_if_due(self) -> None:
        acc = self.refresh_account()
        if acc["status"] == "cooldown":
            until = _parse_ts(acc.get("cooldown_until"))
            if until is None or until <= datetime.now(timezone.utc):
                self.db.update_account(acc["id"], status="active", status_reason=None, cooldown_until=None)
                log.info("cooldown over, account active")

    def ensure_connected(self) -> bool:
        if self.connected:
            return True
        if self.ig is None:
            return False
        try:
            self.ig.connect()
            self.connected = True
            return True
        except Paused as p:
            self.pause(p.reason, p.cooldown_s)
            return False

    def reset_daily_counter(self) -> None:
        acc = self.account
        today = guards.local_now(acc.get("timezone") or self.cfg.tz).date().isoformat()
        if acc.get("sent_today_date") != today:
            self.db.update_account(acc["id"], sent_today=0, sent_today_date=today)
            self.account["sent_today"] = 0
            self.account["sent_today_date"] = today

    # Jobs ---------------------------------------------------------------

    def run_jobs(self) -> None:
        job = self.db.claim_job()
        if not job:
            return
        log.info("job %s %s", job["kind"], job["id"])
        try:
            if job["kind"] in ("source", "sync") and self.ig is None:
                self.db.finish_job(job["id"], "failed", "Instagram isn't connected yet. Finish the setup on the Engine page first.")
                return
            if job["kind"] == "source":
                if not self.ensure_connected():
                    self.db.finish_job(job["id"], "failed", "Instagram account is paused. Fix that in the desk first.")
                    return
                summary = agent.run_sourcing(self.claude, self.ig, self.db, job)
            elif job["kind"] == "draft_openers":
                summary = self.draft_openers(int((job.get("params") or {}).get("limit") or 20))
            elif job["kind"] == "sync":
                if not self.ensure_connected():
                    self.db.finish_job(job["id"], "failed", "Instagram account is paused. Fix that in the desk first.")
                    return
                summary = self.sync_inbox()
            else:
                summary = f"Unknown job kind {job['kind']}"
            self.db.finish_job(job["id"], "done", summary)
        except Paused as p:
            self.pause(p.reason, p.cooldown_s)
            self.db.finish_job(job["id"], "failed", f"Instagram pushed back: {p.reason}")
        except Exception as e:  # noqa: BLE001
            log.exception("job failed")
            self.db.finish_job(job["id"], "failed", f"{type(e).__name__}: {e}")

    def fill_in(self, p: dict) -> dict:
        """A student added by hand arrives as just a handle: read their profile first, so the opener is about them."""
        if p.get("source") != "manual" or not p.get("ig_username") or p.get("ig_user_id") or self.ig is None or not self.ensure_connected():
            return p  # the look-up reads Instagram; a TikTok-only student is drafted from what's in the desk
        info = self.ig.profile(p["ig_username"])
        fields = {
            "ig_user_id": info["user_id"],
            **{k: info.get(k) for k in ("full_name", "bio", "followers", "following", "posts", "external_url") if info.get(k) is not None},
            "is_private": info["is_private"],
            "is_verified": info["is_verified"],
            "profile_pic_url": info["profile_pic_url"] or None,
        }
        self.db.upsert_prospect({"ig_username": p["ig_username"], **fields})
        return {**p, **fields}

    def draft_openers(self, limit: int) -> str:
        rows = self.db.prospects_needing_openers(limit)
        done, failed = 0, 0
        for p in rows:
            try:
                try:
                    p = self.fill_in(p)
                except (ex.UserNotFound, ex.ClientNotFoundError):
                    self.db.set_stage(p["id"], "unreachable")
                    raise ValueError(f"@{p['ig_username']} isn't on Instagram (check the handle)") from None
                body = agent.draft_opener(self.claude, self.db, p)
                self.db.queue_draft(p["id"], "opener", body, MODEL_DRAFT)
                self.db.set_stage(p["id"], "queued")
                done += 1
            except Paused:
                raise  # Instagram pushed back while looking someone up: stop, don't carry on to the next
            except Exception as e:  # noqa: BLE001
                failed += 1
                log.warning("opener for @%s failed: %s", p["ig_username"], e)
        return f"Drafted {done} openers for approval" + (f", {failed} could not be written." if failed else ".")

    # Send tick ----------------------------------------------------------

    def send_tick(self) -> None:
        acc = self.refresh_account()
        if acc["status"] != "active":
            return
        tz = acc.get("timezone") or self.cfg.tz
        now = guards.local_now(tz)
        if not guards.in_send_window(now, _parse_time(acc["send_window_start"]), _parse_time(acc["send_window_end"])):
            return
        self.reset_daily_counter()
        cap = guards.cap_for(int(acc.get("daily_cap") or 0))
        if cap is not None and int(acc.get("sent_today") or 0) >= cap:
            return
        last = _parse_ts(acc.get("last_sent_at"))
        if not guards.gap_elapsed(last, datetime.now(timezone.utc), self.next_gap):
            return
        # At most N outreach messages in any hour (Settings, 20 by default). Replies still go.
        hourly = guards.outreach_cap(self.db.setting("outreach_per_hour", guards.DEFAULT_OUTREACH_PER_HOUR))
        hour_ago = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
        outreach_full = hourly is not None and self.db.outreach_sent_since(hour_ago, guards.OUTREACH_KINDS) >= hourly
        item = self.db.next_approved(kinds=("reply",) if outreach_full else None)
        if not item:
            return
        if not self.ensure_connected():
            return

        prospect = item.get("prospects") or {}
        if prospect.get("opt_out"):
            self.db.mark_queue(item["id"], status="cancelled", error="opted out")
            return

        self.db.mark_queue(item["id"], status="sending")
        try:
            if item["kind"] == "reply" and item.get("ig_thread_id"):
                if self.ig.replied_since(item["ig_thread_id"], _parse_ts(item.get("created_at"))):
                    self.db.mark_queue(item["id"], status="cancelled", error=ANSWERED)
                    return
                sent = self.ig.reply(item["ig_thread_id"], item["body"])
            else:
                user_id = prospect.get("ig_user_id")
                if not user_id:
                    user_id = self.ig.profile(prospect["ig_username"])["user_id"]
                    self.db.upsert_prospect({"ig_username": prospect["ig_username"], "ig_user_id": user_id})
                if item["kind"] == "opener" and self.ig.in_touch(user_id):
                    self.db.mark_queue(item["id"], status="cancelled", error=IN_TOUCH)
                    return
                sent = self.ig.send_dm(user_id, item["body"])
        except Paused as p:
            self.db.mark_queue(item["id"], status="approved", error=f"held: {p.reason}")
            self.pause(p.reason, p.cooldown_s)
            return
        except Exception as e:  # noqa: BLE001
            self.db.mark_queue(item["id"], status="failed", error=f"{type(e).__name__}: {e}")
            return

        self.db.mark_queue(item["id"], status="sent", sent_at=now_iso(), ig_item_id=sent.get("item_id"), ig_thread_id=sent.get("thread_id") or item.get("ig_thread_id"))
        self.db.update_account(acc["id"], sent_today=int(acc.get("sent_today") or 0) + 1, last_sent_at=now_iso())
        if item["kind"] in ("opener", "followup") and prospect.get("id"):
            self.db.set_stage(prospect["id"], "sent")
        if sent.get("thread_id"):
            convo = self.db.upsert_conversation({
                "ig_thread_id": sent["thread_id"],
                "prospect_id": prospect.get("id"),
                "ig_user_id": prospect.get("ig_user_id"),
                "ig_username": prospect.get("ig_username"),
                "last_message_at": now_iso(),
                "last_direction": "out",
            })
            self.db.insert_message({"conversation_id": convo["id"], "ig_item_id": sent["item_id"], "direction": "out", "body": item["body"], "item_type": "text", "sent_at": now_iso()})
        self.next_gap = self.pick_gap()
        log.info("sent %s to @%s, next gap %.0fs", item["kind"], prospect.get("ig_username"), self.next_gap)

    def pick_gap(self) -> float:
        """Gap between sends from Settings. Zero means back to back."""
        lo = self.db.setting("send_gap_min_seconds", None)
        hi = self.db.setting("send_gap_max_seconds", None)
        return guards.send_gap_seconds(None if lo is None else float(lo), None if hi is None else float(hi))

    # Sync tick ----------------------------------------------------------

    def sync_inbox(self) -> str:
        threads = self.ig.inbox(20)
        me = self.ig.user_id
        new_in, drafted = 0, 0
        auto = bool(self.db.setting("auto_reply_safe", False))
        for t in threads:
            others = [u for u in t["users"] if u["user_id"] != me]
            if len(others) != 1:
                continue  # group threads are not ours
            other = others[0]
            prospect = self.db.prospect_by_user_id(other["user_id"]) or self.db.prospect_by_username(other["username"] or "")
            if not prospect or prospect.get("stage") not in FOLLOWED_STAGES:
                continue  # not a student the programme messaged: the rest of the inbox isn't the engine's
            msgs = sorted((m for m in t["messages"] if m.get("timestamp")), key=lambda m: m["timestamp"])
            if not msgs:
                continue
            latest = msgs[-1]
            convo = self.db.upsert_conversation({
                "ig_thread_id": t["thread_id"],
                "prospect_id": prospect["id"],
                "ig_user_id": other["user_id"],
                "ig_username": other.get("username"),
                "last_message_at": latest["timestamp"],
                "last_direction": "in" if latest["user_id"] != me else "out",
            })
            known = self.db.known_item_ids(convo["id"])
            fresh_inbound: list[dict] = []
            for m in msgs:
                if m["item_id"] in known:
                    continue
                direction = "in" if m["user_id"] != me else "out"
                row = self.db.insert_message({"conversation_id": convo["id"], "ig_item_id": m["item_id"], "direction": direction, "body": m.get("text"), "item_type": m.get("item_type"), "sent_at": m["timestamp"], "raw": m})
                if row and direction == "in":
                    fresh_inbound.append(row)
            if not fresh_inbound:
                continue
            new_in += len(fresh_inbound)
            if prospect["stage"] == "sent":
                self.db.set_stage(prospect["id"], "replied")
            history = self.db.conversation_messages(convo["id"])
            newest = fresh_inbound[-1]
            label = agent.triage(self.claude, newest.get("body") or f"[{newest.get('item_type')}]", history)
            intent = label["intent"]
            self.db.sb.table("messages").update({"intent": intent}).eq("id", newest["id"]).execute()
            updates = {"intent": intent, "unread": True, "needs_human": intent == "needs_human"}
            if intent == "not_interested":
                self.db.sb.table("prospects").update({"stage": "declined", "opt_out": True}).eq("id", prospect["id"]).execute()
            if intent == "interested":
                self.db.set_stage(prospect["id"], "interested")
            self.db.sb.table("conversations").update(updates).eq("id", convo["id"]).execute()
            # Staff answered already (from the Instagram app): no draft on top of theirs.
            answered = latest["user_id"] == me
            if intent in ("interested", "question", "other") and not answered and not self.db.pending_reply_exists(prospect["id"], t["thread_id"]):
                try:
                    body = agent.draft_reply(self.claude, self.db, history, prospect)
                    self.db.queue_reply(prospect["id"], t["thread_id"], body, MODEL_DRAFT, approved=auto and intent == "question")
                    drafted += 1
                except Exception as e:  # noqa: BLE001
                    log.warning("reply draft failed for %s: %s", t["thread_id"], e)
        return f"{new_in} new messages, {drafted} replies drafted."

    def sync_tick(self) -> None:
        if time.time() - self.last_sync < self.cfg.sync_minutes * 60:
            return
        self.last_sync = time.time()
        if self.refresh_account()["status"] != "active" or not self.ensure_connected():
            return
        try:
            log.info("sync: %s", self.sync_inbox())
        except Paused as p:
            self.pause(p.reason, p.cooldown_s)
        except Exception:  # noqa: BLE001
            log.exception("sync failed")

    # Loop ---------------------------------------------------------------

    def run_forever(self, once: bool = False) -> None:
        log.info("engine %s up (instagram: %s, dry run: %s)", local.version(), self.cfg.ig_username or "not connected yet", self.cfg.dry_run)
        self.setup.check_proxy_on_start()
        while True:
            try:
                self.setup.report()
                self.setup.tick()
                if self.account is not None:
                    self.db.heartbeat(self.account["id"])
                    self.lift_cooldown_if_due()
                    self.run_jobs()
                    self.send_tick()
                    self.sync_tick()
                else:
                    self.run_jobs()
            except Exception:  # noqa: BLE001
                log.exception("tick failed")
            if once:
                return
            if self.updates and time.time() - self.last_update_check >= update.CHECK_SECONDS:
                self.last_update_check = time.time()
                update.run("check")  # restarts the engine if the desk has a new version
            # Between ticks, keep an eye out for setup steps from the desk.
            slept = 0.0
            while slept < self.cfg.tick_seconds:
                time.sleep(SETUP_POLL_SECONDS)
                slept += SETUP_POLL_SECONDS
                try:
                    self.setup.tick()
                except Exception:  # noqa: BLE001
                    log.exception("setup step failed")
