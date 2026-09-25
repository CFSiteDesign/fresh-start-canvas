# UNI Advisors engine

The Python worker that runs the programme's Instagram account. It is the only thing that talks to Instagram. The desk never does.

## What it does, on a loop

1. **Heartbeat.** Updates `ig_accounts.last_seen_at`, lifts cooldowns that have expired.
2. **Jobs.** Picks up `jobs` rows the desk queued: `source` (find students for a university), `draft_openers` (write first DMs for qualified prospects), `sync` (pull the inbox now).
3. **Send tick.** If the account is active, inside its hours, under the daily cap if one is set, and past the gap between sends, sends the next approved row in `dm_queue`. No warm-up ramp.
4. **Sync tick.** Every few minutes pulls primary, general and pending inboxes, stores new messages, triages inbound ones with Claude and drafts replies.

If Instagram pushes back (challenge, feedback required, login required) the engine pauses the account with the reason and stops touching Instagram until someone resumes it in the desk.

## Setup

```sh
cd engine
/opt/homebrew/bin/python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env     # fill it in yourself, never paste credentials into chat
.venv/bin/python login.py
.venv/bin/python run.py
```

`login.py` is interactive: it logs in once, handles the SMS or email code if Instagram asks, and saves the session and device to `data/session.json`. Every later run reuses that session. Run it on the machine and IP the engine will live on.

## Layout

```
uni/config.py    env and model ids
uni/ig.py        instagrapi wrapper, pacing, hard stops
uni/guards.py    send window, warm-up ramp, gaps
uni/db.py        Supabase helpers
uni/prompts.py   system prompts and voice rules
uni/agent.py     Claude tool loop: sourcing, opener, triage, reply
uni/worker.py    the loop
login.py         one-time interactive login
run.py           entry point
```

`DRY_RUN=1` runs everything except the actual `direct_send`, and logs what it would have sent.
