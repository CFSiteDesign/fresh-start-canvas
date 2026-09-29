"""Claude agents: sourcing (tool loop), opener, triage and reply (single calls)."""

from __future__ import annotations

import json
import logging
from typing import Any, Callable

import anthropic

from . import guards, prompts
from .config import MODEL_DRAFT, MODEL_SOURCE, MODEL_TRIAGE
from .db import DB, dumps
from .ig import IG, Paused

log = logging.getLogger("uni.agent")

NO_THINKING = {"type": "disabled"}


def _text(resp: anthropic.types.Message) -> str:
    return "".join(b.text for b in resp.content if getattr(b, "type", "") == "text").strip()


def run_tool_loop(
    client: anthropic.Anthropic,
    *,
    model: str,
    system: str,
    user: str,
    tools: list[dict],
    dispatch: Callable[[str, dict], Any],
    max_turns: int,
    on_step: Callable[[str], None] | None = None,
) -> str:
    messages: list[dict] = [{"role": "user", "content": user}]
    for _ in range(max_turns):
        resp = client.messages.create(
            model=model,
            max_tokens=4000,
            system=system,
            tools=tools,
            messages=messages,
            thinking=NO_THINKING,
        )
        messages.append({"role": "assistant", "content": resp.content})
        if resp.stop_reason != "tool_use":
            return _text(resp)
        results = []
        for block in resp.content:
            if getattr(block, "type", "") != "tool_use":
                continue
            if on_step:
                on_step(f"{block.name} {dumps(block.input)[:160]}")
            try:
                out = dispatch(block.name, block.input)
            except Paused:
                raise
            except Exception as e:  # noqa: BLE001
                out = {"error": f"{type(e).__name__}: {e}"}
            results.append({"type": "tool_result", "tool_use_id": block.id, "content": dumps(out)[:20000]})
        messages.append({"role": "user", "content": results})
    return "Stopped at the step limit before finishing."


# Sourcing ------------------------------------------------------------------

SOURCING_TOOLS = [
    {"name": "hashtag_recent", "description": "Recent public posts for a hashtag (no #). Returns posts with the poster's handle and caption.", "input_schema": {"type": "object", "properties": {"tag": {"type": "string"}, "amount": {"type": "integer", "default": 27}}, "required": ["tag"]}},
    {"name": "places", "description": "Search Instagram places by name (a campus, a student bar). Returns location ids.", "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
    {"name": "location_recent", "description": "Recent public posts tagged at a location id.", "input_schema": {"type": "object", "properties": {"location_pk": {"type": "integer"}, "amount": {"type": "integer", "default": 30}}, "required": ["location_pk"]}},
    {"name": "followers_of", "description": "Followers of a public account (a society, a student union). Expensive: use amount 50 to 150.", "input_schema": {"type": "object", "properties": {"username": {"type": "string"}, "amount": {"type": "integer", "default": 100}}, "required": ["username"]}},
    {"name": "search_users", "description": "Search accounts by name or keyword, e.g. 'UQ snow club'.", "input_schema": {"type": "object", "properties": {"query": {"type": "string"}}, "required": ["query"]}},
    {"name": "profile", "description": "Full public profile for a handle: bio, counts, private flag.", "input_schema": {"type": "object", "properties": {"username": {"type": "string"}}, "required": ["username"]}},
    {"name": "recent_posts", "description": "A person's last few posts (captions) by user_id from profile.", "input_schema": {"type": "object", "properties": {"user_id": {"type": "string"}, "amount": {"type": "integer", "default": 6}}, "required": ["user_id"]}},
    {"name": "save_prospect", "description": "Save or update a prospect with your fit call.", "input_schema": {"type": "object", "properties": {
        "username": {"type": "string"}, "user_id": {"type": "string"}, "full_name": {"type": "string"}, "bio": {"type": "string"},
        "followers": {"type": "integer"}, "following": {"type": "integer"}, "posts": {"type": "integer"}, "is_private": {"type": "boolean"},
        "profile_pic_url": {"type": "string"}, "external_url": {"type": "string"},
        "fit": {"type": "string", "enum": ["strong", "good", "possible", "no"]},
        "fit_reason": {"type": "string", "description": "One line a human finds useful"},
        "signals": {"type": "object", "description": "society, role, year, travel, anything structured"},
        "source": {"type": "string"}, "source_detail": {"type": "string"},
    }, "required": ["username", "fit", "fit_reason", "source"]}},
    {"name": "already_known", "description": "Check whether handles are already in the CRM so you do not re-read them.", "input_schema": {"type": "object", "properties": {"usernames": {"type": "array", "items": {"type": "string"}}}, "required": ["usernames"]}},
]


def run_sourcing(client: anthropic.Anthropic, ig: IG, db: DB, job: dict) -> str:
    params = job.get("params") or {}
    university = db.university(params["university_id"]) if params.get("university_id") else None
    if not university:
        return "No university on this job."
    target = int(params.get("target") or 10)
    counts = db.university_counts(university["id"])
    ideal = db.setting("ideal_profile", "")
    saved: list[str] = []

    def dispatch(name: str, inp: dict) -> Any:
        if name == "hashtag_recent":
            return ig.hashtag_recent(inp["tag"], int(inp.get("amount") or 27))
        if name == "places":
            return ig.places(inp["query"])
        if name == "location_recent":
            return ig.location_recent(int(inp["location_pk"]), int(inp.get("amount") or 30))
        if name == "followers_of":
            return ig.followers_of(inp["username"], min(int(inp.get("amount") or 100), 150))
        if name == "search_users":
            return ig.search_users(inp["query"])
        if name == "profile":
            return ig.profile(inp["username"])
        if name == "recent_posts":
            return ig.recent_posts(str(inp["user_id"]), int(inp.get("amount") or 6))
        if name == "already_known":
            return {u: bool(db.prospect_by_username(u)) for u in inp.get("usernames", [])[:50]}
        if name == "save_prospect":
            row = {
                "ig_username": inp["username"],
                "ig_user_id": inp.get("user_id"),
                "full_name": inp.get("full_name"),
                "bio": inp.get("bio"),
                "followers": inp.get("followers"),
                "following": inp.get("following"),
                "posts": inp.get("posts"),
                "is_private": bool(inp.get("is_private", False)),
                "profile_pic_url": inp.get("profile_pic_url"),
                "external_url": inp.get("external_url"),
                "university_id": university["id"],
                "source": inp.get("source"),
                "source_detail": inp.get("source_detail"),
                "fit": inp["fit"],
                "fit_reason": inp["fit_reason"],
                "signals": inp.get("signals") or {},
                "stage": "qualified" if inp["fit"] in ("strong", "good") else "sourced",
            }
            db.upsert_prospect(row)
            if inp["fit"] in ("strong", "good"):
                saved.append(inp["username"])
            return {"saved": inp["username"], "good_so_far": len(saved), "target": target}
        return {"error": f"unknown tool {name}"}

    system = prompts.SOURCING_SYSTEM.format(ideal_profile=ideal)
    user = (
        f"University: {university['name']} ({university.get('city') or ''}, {university['country']}).\n"
        f"Seed accounts: {', '.join(university.get('ig_handles') or []) or 'none given'}.\n"
        f"Seed hashtags: {', '.join(university.get('hashtags') or []) or 'none given'}.\n"
        f"Campus location to search: {university.get('location_query') or 'none given'}.\n"
        f"Extra seeds for this run: {params.get('seeds') or 'none'}.\n"
        f"Already in the CRM for this uni: {counts['total']} prospects, {counts['good_or_strong']} good or strong.\n"
        f"Target for this run: {target} new strong or good prospects."
    )
    summary = run_tool_loop(
        client,
        model=MODEL_SOURCE,
        system=system,
        user=user,
        tools=SOURCING_TOOLS,
        dispatch=dispatch,
        max_turns=int(params.get("max_turns") or 120),
        on_step=lambda line: db.job_log(job["id"], line),
    )
    return f"Saved {len(saved)} strong or good prospects. {summary}"


# Opener --------------------------------------------------------------------

def where_to_message(prospect: dict) -> tuple[str, str, int | None]:
    """The platform, handle and follower count to write for: TikTok when that's the student's channel, else Instagram."""
    tiktok = prospect.get("platform") == "tiktok" or (not prospect.get("ig_username") and bool(prospect.get("tiktok_username")))
    if tiktok:
        return "TikTok", prospect.get("tiktok_username") or "", prospect.get("tiktok_followers")
    return "Instagram", prospect.get("ig_username") or "", prospect.get("followers")


def draft_opener(client: anthropic.Anthropic, db: DB, prospect: dict) -> str:
    uni = prospect.get("universities") or {}
    system = prompts.OPENER_SYSTEM.format(
        programme_brief=db.setting("programme_brief", ""),
        voice=prompts.VOICE,
        sender_name=db.setting("sender_name", "Kyle"),
    )
    platform, handle, followers = where_to_message(prospect)
    user = (
        f"Platform: {platform}\nHandle: @{handle}\nName: {prospect.get('full_name') or ''}\n"
        f"Followers on {platform}: {followers if followers is not None else 'unknown'}\n"
        f"University: {uni.get('name') or ''} {uni.get('city') or ''}\n"
        f"Bio: {prospect.get('bio') or ''}\nWhy they fit: {prospect.get('fit_reason') or ''}\n"
        f"Signals: {dumps(prospect.get('signals') or {})}\n"
    )
    for _ in range(3):
        resp = client.messages.create(model=MODEL_DRAFT, max_tokens=400, system=system, messages=[{"role": "user", "content": user}])
        body = _text(resp).strip().strip('"')
        problem = guards.validate_opener(body)
        if not problem:
            return body
        user += f"\n\nYour last draft was rejected: {problem}. Try again."
    raise ValueError(f"could not write a valid opener for @{handle}")


# Triage --------------------------------------------------------------------

def triage(client: anthropic.Anthropic, body: str, history: list[dict]) -> dict:
    convo = "\n".join(f"{'them' if m['direction'] == 'in' else 'us'}: {m.get('body') or '[' + str(m.get('item_type')) + ']'}" for m in history[-8:])
    resp = client.messages.create(
        model=MODEL_TRIAGE,
        max_tokens=200,
        system=prompts.TRIAGE_SYSTEM,
        messages=[{"role": "user", "content": f"Conversation so far:\n{convo}\n\nNewest inbound message:\n{body}"}],
        thinking=NO_THINKING,
    )
    text = _text(resp)
    try:
        start, end = text.index("{"), text.rindex("}") + 1
        data = json.loads(text[start:end])
        if data.get("intent") not in ("interested", "question", "not_interested", "other", "needs_human"):
            raise ValueError
        return data
    except Exception:  # noqa: BLE001
        return {"intent": "needs_human", "reason": "triage could not parse"}


# Reply ---------------------------------------------------------------------

def draft_reply(client: anthropic.Anthropic, db: DB, history: list[dict], prospect: dict | None) -> str:
    system = prompts.REPLY_SYSTEM.format(
        sender_name=db.setting("sender_name", "Kyle"),
        programme_brief=db.setting("programme_brief", ""),
        programme_faq=db.setting("programme_faq", ""),
        voice=prompts.VOICE,
    )
    convo = "\n".join(f"{'them' if m['direction'] == 'in' else 'us'}: {m.get('body') or '[' + str(m.get('item_type')) + ']'}" for m in history[-12:])
    who = f"@{prospect['ig_username']} ({prospect.get('full_name') or ''}), {prospect.get('fit_reason') or ''}" if prospect else "unknown person"
    user = f"Who: {who}\n\nConversation:\n{convo}\n\nWrite the next reply from us."
    for _ in range(2):
        resp = client.messages.create(model=MODEL_DRAFT, max_tokens=500, system=system, messages=[{"role": "user", "content": user}])
        body = _text(resp).strip().strip('"')
        problem = guards.validate_reply(body)
        if not problem:
            return body
        user += f"\n\nYour last draft was rejected: {problem}. Try again."
    raise ValueError("could not write a valid reply")
