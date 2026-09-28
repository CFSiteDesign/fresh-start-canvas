# UNI Advisors engine

The Python worker that runs the programme's Instagram account. It is the only thing that talks to Instagram. The desk never does.

## Setting it up

Everything happens on the **Engine page** in the desk, in three steps:

1. **Install on the Mac.** The page gives a one-line Terminal command with a one-time code (valid 30 minutes). It puts the engine and its own copy of Python in `~/Library/Application Support/UNI Advisors Engine`, links it to the desk, and starts it as a background service (it starts with the Mac, restarts if it stops, and keeps a plugged-in Mac awake).
2. **Instagram.** Type the account's username and password in the desk. If the account has two-factor on, add one of its backup codes in the two-factor box (each works once): the engine uses it in the same login. If Instagram turns it down or sends a code of its own, a box appears in the desk for it, with Instagram's reason if it gave one. Pasting the authenticator app's setup key there instead lets the engine make its own codes and log itself back in when Instagram asks.

   If Instagram won't accept the code (some accounts, especially ones already used from the app, keep rejecting it), use **Connect a signed-in browser instead** on the same step. On a computer that's already signed in to the account, copy the value of the browser's `sessionid` cookie and paste it in. The engine reuses that session (`instagrapi`'s `login_by_sessionid`), so there's no password or code, and it logs itself back in with it if the session lapses. The value is sealed to the engine like everything else; only the sessionid is kept (`uni/ig.py` `sessionid()`), and the person on the other computer stays signed in.
3. **Start sending.**

A proxy is optional (Charlie's call, 28 Sep 2026: none for now, outreach is held to 20 an hour instead). If one is added under the steps, the engine tests it and shows the address and place Instagram will see.

The Instagram login and any proxy are encrypted in the browser to the engine's own key (`uni/keys.py`, `src/lib/seal.ts`), so only the engine can read them. Claude runs through the desk's `engine-claude` function, so there's no API key on the Mac.

It keeps itself up to date (see Changing the engine). To move it to another Mac, get a new command on the Engine page and run it there. Pairing again retires the old install.

To remove it from a Mac:

```sh
launchctl bootout gui/$(id -u)/com.madmonkey.uni-engine
rm -f ~/Library/LaunchAgents/com.madmonkey.uni-engine.plist
rm -rf ~/Library/Application\ Support/UNI\ Advisors\ Engine
```

Logs: `~/Library/Application Support/UNI Advisors Engine/data/engine.log`.

## Sharing the account with staff

The account is Mad Monkey's main Instagram, which staff also use for outreach from the app (Charlie's call, 28 Sep 2026). The desk's student list is the only list the engine can message: every queued message belongs to a prospect (`dm_queue.prospect_id` is required), and students get into the list only through Find students or Add a student on the Prospects page (`source = 'manual'`; the engine reads their profile before writing the opener). So the engine:

- only follows conversations with students it has messaged (prospects at `sent` or later). Everything else in the inbox, including message requests, is never read into the desk, triaged or answered. It never adds anyone to the list from the inbox.
- never drafts a reply when the last message in the conversation is already from the account (someone answered in the app).
- checks the conversation just before sending an approved reply, and cancels it if someone has replied since it was drafted.
- checks before a first message, and cancels it if the account already has a conversation with that person (staff may have messaged them).
- never marks messages as seen, so staff still see new messages as unread.

The hourly outreach limit counts only what the engine sends, not what staff send from the app.

## What it does, on a loop

1. **Heartbeat and setup.** Reports itself to `engine_status`, picks up setup steps from `engine_requests` (every few seconds), and updates `ig_accounts.last_seen_at`. At start and every five minutes it checks the desk for a newer version of itself.
2. **Jobs.** Picks up `jobs` rows the desk queued: `source` (find students for a university), `draft_openers` (write first DMs for qualified prospects), `sync` (pull the inbox now).
3. **Send tick.** If the account is active, inside its hours, under the daily cap if one is set, and past the gap between sends, sends the next approved row in `dm_queue`. Outreach (first messages and follow-ups) is held to `outreach_per_hour` in any rolling hour, 20 unless Settings says otherwise; replies to people who wrote back still go. No warm-up ramp.
4. **Sync tick.** Every few minutes pulls primary, general and pending inboxes, stores new messages, triages inbound ones with Claude and drafts replies.

If Instagram pushes back (challenge, feedback required, login required) the engine pauses the account with the reason and stops touching Instagram until someone resumes it in the desk.

## Changing the engine

After any change in `engine/`, run `node scripts/pack-engine.mjs` (it rebuilds `supabase/functions/engine-install/bundle.ts`) and deploy the `engine-install` function. Installed engines pick it up by themselves within about five minutes (`uni/update.py`): they ask `engine-install?version`, download the new version with their own desk login, check it starts (`run.py --check`), swap it in and restart. Their data stays put, and the version they replaced is kept in `.previous/`. A version that fails the check is never switched to.

Engines installed before 28 Sep 2026 (2026-09-26.30e3073c, 2026-09-28.0e09e560) can't update themselves. The Engine page spots them and asks for the install command once more.

## Running it by hand (developers)

```sh
cd engine
/opt/homebrew/bin/python3.12 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env     # fill it in yourself, never paste credentials into chat
.venv/bin/python login.py
.venv/bin/python run.py
```

`DRY_RUN=1` runs everything except the actual send, and logs what it would have sent.

## Layout

```
uni/config.py       settings: data/engine.json from the desk, or .env by hand
uni/local.py        what the engine keeps on its Mac, proxy formats
uni/keys.py         the engine's key pair; opens what the desk sealed for it
uni/pairing.py      run.py pair CODE, the installer's last step
uni/update.py       keeps the engine on the version the desk serves
uni/setup.py        the Engine page's proxy and Instagram steps
uni/desk_claude.py  Claude through the desk's engine-claude function
uni/ig.py           instagrapi wrapper, pacing, hard stops
uni/guards.py       send window, caps, gaps
uni/db.py           Supabase helpers
uni/prompts.py      system prompts and voice rules
uni/agent.py        Claude tool loop: sourcing, opener, triage, reply
uni/worker.py       the loop
run.py              entry point (run, pair, --once, --check)
login.py            one-time interactive login, hand-run engines only
```
