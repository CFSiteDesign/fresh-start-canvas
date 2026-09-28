"""Supabase helpers. The engine signs in as its own team login (from pairing), so RLS "team all" applies."""

from __future__ import annotations

import json
from datetime import datetime, timezone
from typing import Any

from supabase import Client, create_client


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class DB:
    def __init__(self, url: str, key: str, *, email: str = "", password: str = ""):
        self.sb: Client = create_client(url, key)
        if email and password:
            # Publishable key plus a team login: RLS "team all" gives full access.
            self.sb.auth.sign_in_with_password({"email": email, "password": password})

    def access_token(self) -> str:
        """The current session token (refreshed by the client as it nears expiry)."""
        session = self.sb.auth.get_session()
        if not session:
            raise RuntimeError("not signed in to the desk")
        return session.access_token

    # Settings ---------------------------------------------------------------

    def setting(self, key: str, default: Any = None) -> Any:
        rows = self.sb.table("settings").select("value").eq("key", key).limit(1).execute().data
        return rows[0]["value"] if rows else default

    # Account ----------------------------------------------------------------

    def account(self, username: str) -> dict | None:
        rows = self.sb.table("ig_accounts").select("*").eq("username", username).limit(1).execute().data
        return rows[0] if rows else None

    def ensure_account(self, username: str) -> dict:
        found = self.account(username)
        if found:
            return found
        # daily_cap 0 = no limit (Charlie, 25 Sep 2026). The desk can set one later.
        return self.sb.table("ig_accounts").insert({"username": username, "status": "paused", "daily_cap": 0, "status_reason": "Connected. Press Start sending when you're ready."}).execute().data[0]

    def update_account(self, account_id: str, **fields) -> None:
        self.sb.table("ig_accounts").update(fields).eq("id", account_id).execute()

    def heartbeat(self, account_id: str) -> None:
        self.update_account(account_id, last_seen_at=now_iso())

    # The engine itself (Engine page setup) -----------------------------------

    def engine_status(self, **fields) -> None:
        self.sb.table("engine_status").upsert({"id": 1, **fields}).execute()

    def next_setup_request(self) -> dict | None:
        rows = self.sb.table("engine_requests").select("*").eq("status", "pending").order("created_at").limit(1).execute().data
        return rows[0] if rows else None

    def setup_request(self, request_id: str) -> dict | None:
        rows = self.sb.table("engine_requests").select("*").eq("id", request_id).limit(1).execute().data
        return rows[0] if rows else None

    def update_setup_request(self, request_id: str, **fields) -> None:
        self.sb.table("engine_requests").update({**fields, "updated_at": now_iso()}).eq("id", request_id).execute()

    # Jobs -------------------------------------------------------------------

    def claim_job(self) -> dict | None:
        rows = (
            self.sb.table("jobs")
            .select("*")
            .eq("status", "queued")
            .order("created_at")
            .limit(1)
            .execute()
            .data
        )
        if not rows:
            return None
        job = rows[0]
        updated = (
            self.sb.table("jobs")
            .update({"status": "running", "started_at": now_iso()})
            .eq("id", job["id"])
            .eq("status", "queued")
            .execute()
            .data
        )
        return updated[0] if updated else None

    def job_log(self, job_id: str, line: str) -> None:
        row = self.sb.table("jobs").select("log").eq("id", job_id).limit(1).execute().data
        log = (row[0]["log"] if row else None) or []
        log.append({"t": now_iso(), "line": line[:500]})
        self.sb.table("jobs").update({"log": log[-200:]}).eq("id", job_id).execute()

    def finish_job(self, job_id: str, status: str, summary: str) -> None:
        self.sb.table("jobs").update({"status": status, "finished_at": now_iso(), "summary": summary[:2000]}).eq("id", job_id).execute()

    # Universities -----------------------------------------------------------

    def university(self, university_id: str) -> dict | None:
        rows = self.sb.table("universities").select("*").eq("id", university_id).limit(1).execute().data
        return rows[0] if rows else None

    def university_counts(self, university_id: str) -> dict:
        rows = self.sb.table("prospects").select("stage, fit").eq("university_id", university_id).execute().data
        counts: dict[str, int] = {}
        for r in rows:
            counts[r["stage"]] = counts.get(r["stage"], 0) + 1
        good = sum(1 for r in rows if r.get("fit") in ("strong", "good"))
        return {"total": len(rows), "good_or_strong": good, "by_stage": counts}

    # Prospects --------------------------------------------------------------

    def prospect_by_username(self, username: str) -> dict | None:
        rows = self.sb.table("prospects").select("*").eq("ig_username", username.lower()).limit(1).execute().data
        return rows[0] if rows else None

    def prospect_by_user_id(self, user_id: str) -> dict | None:
        rows = self.sb.table("prospects").select("*").eq("ig_user_id", str(user_id)).limit(1).execute().data
        return rows[0] if rows else None

    def upsert_prospect(self, data: dict) -> dict:
        data = dict(data)
        data["ig_username"] = data["ig_username"].lower().lstrip("@")
        existing = self.prospect_by_username(data["ig_username"])
        if existing:
            # Never move a prospect backwards or overwrite an opt-out.
            data.pop("stage", None)
            data.pop("opt_out", None)
            return self.sb.table("prospects").update(data).eq("id", existing["id"]).execute().data[0]
        return self.sb.table("prospects").insert(data).execute().data[0]

    def set_stage(self, prospect_id: str, stage: str) -> None:
        self.sb.table("prospects").update({"stage": stage}).eq("id", prospect_id).execute()

    def prospects_needing_openers(self, limit: int = 20) -> list[dict]:
        rows = (
            self.sb.table("prospects")
            .select("*, universities(name, short_name, city, country)")
            .eq("stage", "qualified")
            .eq("opt_out", False)
            .in_("fit", ["strong", "good"])
            .order("created_at")
            .limit(limit)
            .execute()
            .data
        )
        # Skip anyone who already has a queue row.
        out = []
        for r in rows:
            q = self.sb.table("dm_queue").select("id").eq("prospect_id", r["id"]).limit(1).execute().data
            if not q:
                out.append(r)
        return out

    # Queue ------------------------------------------------------------------

    def queue_draft(self, prospect_id: str, kind: str, body: str, model: str) -> dict:
        return self.sb.table("dm_queue").insert({"prospect_id": prospect_id, "kind": kind, "body": body, "status": "draft", "model": model}).execute().data[0]

    def next_approved(self, kinds: tuple[str, ...] | None = None) -> dict | None:
        q = self.sb.table("dm_queue").select("*, prospects(*)").eq("status", "approved").or_(f"scheduled_after.is.null,scheduled_after.lte.{now_iso()}")
        if kinds:
            q = q.in_("kind", list(kinds))
        rows = q.order("approved_at").limit(1).execute().data
        return rows[0] if rows else None

    def outreach_sent_since(self, since_iso: str, kinds: tuple[str, ...]) -> int:
        res = self.sb.table("dm_queue").select("id", count="exact").in_("kind", list(kinds)).eq("status", "sent").gte("sent_at", since_iso).limit(1).execute()
        return int(res.count or 0)

    def mark_queue(self, queue_id: str, **fields) -> None:
        self.sb.table("dm_queue").update(fields).eq("id", queue_id).execute()

    # Conversations ----------------------------------------------------------

    def conversation_by_thread(self, thread_id: str) -> dict | None:
        rows = self.sb.table("conversations").select("*").eq("ig_thread_id", str(thread_id)).limit(1).execute().data
        return rows[0] if rows else None

    def upsert_conversation(self, data: dict) -> dict:
        existing = self.conversation_by_thread(data["ig_thread_id"])
        if existing:
            return self.sb.table("conversations").update(data).eq("id", existing["id"]).execute().data[0]
        return self.sb.table("conversations").insert(data).execute().data[0]

    def known_item_ids(self, conversation_id: str) -> set[str]:
        rows = self.sb.table("messages").select("ig_item_id").eq("conversation_id", conversation_id).execute().data
        return {r["ig_item_id"] for r in rows}

    def insert_message(self, data: dict) -> dict | None:
        try:
            return self.sb.table("messages").insert(data).execute().data[0]
        except Exception as e:  # noqa: BLE001
            if "duplicate" in str(e).lower() or "23505" in str(e):
                return None
            raise

    def conversation_messages(self, conversation_id: str, limit: int = 30) -> list[dict]:
        return (
            self.sb.table("messages")
            .select("direction, body, sent_at, item_type")
            .eq("conversation_id", conversation_id)
            .order("sent_at", desc=True)
            .limit(limit)
            .execute()
            .data[::-1]
        )

    def pending_reply_exists(self, conversation_prospect_id: str | None, thread_id: str) -> bool:
        q = self.sb.table("dm_queue").select("id").eq("kind", "reply").eq("ig_thread_id", thread_id).in_("status", ["draft", "approved", "sending"]).limit(1).execute().data
        return bool(q)

    def queue_reply(self, prospect_id: str | None, thread_id: str, body: str, model: str, approved: bool) -> dict:
        row = {
            "prospect_id": prospect_id,
            "kind": "reply",
            "body": body,
            "status": "approved" if approved else "draft",
            "model": model,
            "ig_thread_id": thread_id,
        }
        if approved:
            row["approved_at"] = now_iso()
        return self.sb.table("dm_queue").insert(row).execute().data[0]


def dumps(obj: Any) -> str:
    return json.dumps(obj, default=str)
