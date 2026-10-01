# UNI Advisors: build plan

> **Current state (1 Oct 2026): the engine is retired.** On 29 Sep 2026 a live login showed the main account is protected by Instagram's tap-to-approve new-device check, which no automated login can complete, so Charlie re-scoped UNI Advisors to prospecting plus a central list, with people sending by hand. Find students (`source-students`: web search, the campus Instagram location tag, Apify follower counts, 5,000+ followers, about 75% TikTok) and Write openers (`draft-openers`, Claude on the desk) replaced the engine's sourcing and drafting. The Queue is a to-send list (Copy, Open, Mark as sent). The Engine page, the Inbox, the sending settings, `engine/` and the engine-install, engine-pair and engine-claude functions are gone; their tables stay in the database. Everything below about the engine, guards, sending and the inbox is history.


Started 25 September 2026. Client: Mad Monkey Hostels. Built by TheoroX.

## The programme

Students at different universities rep Mad Monkey. Each advisor gets 6 free stays a month plus other perks and keeps 100% of the commission on what they bring in. The goal is brand spread, not profit. The client's pain is doing all the Instagram outreach by hand.

## What we are building

One desk that finds the right students, writes to them, holds the conversation and hands warm ones into onboarding. Two moving parts:

1. **Desk** (Lovable app, this repo). The CRM the client's team logs into. Prospects, send queue with approve buttons, inbox, universities coverage, advisors, settings, engine health.
2. **Engine** (`engine/`, Python). A worker that holds the Instagram session and does the actual Instagram work through instagrapi (the private mobile API, actively maintained, v3.0.14 as of Sep 2026). Claude API does the thinking inside the engine: sourcing decisions, opener drafts, reply triage and reply drafts.

They share one Supabase database (Lovable Cloud). The desk reads and writes with a logged-in user. The engine uses the service key.

## Why this shape

- The official Instagram API cannot start a conversation, so cold DMs have to go through the account itself. instagrapi is the most maintained way to do that and gives us reads (hashtags, locations, profiles, followers) and DMs (send, inbox, reply) in one client.
- We searched for something off the shelf first (25 Sep 2026). Cloud cold-DM tools exist (InstaOutreach, ColdmsPro, Coldabry, Apify bulk DM actors) but they are one-way senders with CSV uploads. None of them source, score, hold a conversation, or plug into a CRM. The Apify DM actors also want the account's session cookies handed to a third party. Owning the engine is the same call we made for TheoroX Outreach OS.
- The risk is the account, not the code. Instagram action-blocks or suspends accounts that behave like bots. Everything in the engine is built around staying under that line. See guards below.

## The account

Recommended: a **dedicated programme account** (for example @madmonkey.uni), warmed up properly, run from one fixed IP. Never the main brand account. If the dedicated account gets restricted, the brand loses nothing.

**Decided 28 Sep 2026 (Charlie):** the engine runs on Mad Monkey's **main** Instagram account, which staff already use for outreach. No proxy; outreach held to 20 an hour. The engine is built to share it: it only follows conversations it started, and checks before sending that staff haven't already answered or messaged the person (engine/README.md, "Sharing the account with staff").

Warm-up before any automated send: real profile, bio, link, 9+ posts, follow the target unis and societies, a week or two of normal manual use from the same phone or proxy.

## Guards (engine)

Charlie's call, 25 Sep 2026: **no warm-up ramp and no built-in daily cap.** The engine sends whatever is approved. Every limit below is optional and off unless the desk sets it.

| Guard | Rule |
| --- | --- |
| Daily cap | Off by default (0). Settings can set a ceiling. |
| Gap between sends | Random 30 to 90 seconds by default, editable in Settings down to 0. |
| Sending hours | Default 09:00 to 21:00 in the account's timezone, editable. Same start and end means all day. |
| Reads | 1.5 to 4 seconds apart, 300 an hour. Pacing so the engine does not trip Instagram's own throttle. |
| One touch | One opener per handle ever. One follow-up at most, only if no reply. Opt-out list honoured forever. |
| Content | Openers under 300 characters, no links in the first message, one specific detail, one question, first-name sign-off. |
| Push-back | ChallengeRequired, FeedbackRequired, LoginRequired, SentryBlock, AccountSuspended: engine pauses and records why. PleaseWaitFewMinutes and RateLimit: short cooldown then resume. |
| Session | Login once interactively (`login.py`), session and device saved to `engine/data/session.json`, reused on every run. |

## Data model (Supabase)

`universities`, `prospects`, `dm_queue`, `conversations`, `messages`, `jobs`, `ig_accounts`, `advisors`, `settings`. See `supabase/migrations/20260925000000_uni_advisors.sql`.

Prospect stages: sourced → qualified → queued → sent → replied → interested → applied → onboarded → active. Side exits: declined, unreachable, opted_out.

## Agents (Claude API, inside the engine)

| Agent | Model | Job |
| --- | --- | --- |
| Sourcing | claude-sonnet-5, thinking off | Given a university and seeds (hashtags, society accounts, location), reads posts and profiles through the engine's tools, scores fit in words with a reason, saves prospects. Stops when the uni has enough. |
| Opener | claude-opus-5-5 | Writes the first DM from the profile, the programme brief and the voice rules. Goes to `dm_queue` as a draft for approval. |
| Triage | claude-haiku-4-5, thinking off | Labels every inbound message: interested, question, not_interested, other, needs_human. |
| Reply | claude-opus-5-5 | Drafts the reply from the conversation and the programme FAQ. Draft until the team switches on auto-reply for safe intents. |

The ideal profile lives in `engine/uni/prompts.py` and in `settings.ideal_profile` so the client can tune it without a deploy.

## Build order

1. **Scaffold (done 25 Sep):** rename, plan, schema, engine with guards, instagrapi wrapper, agents, worker, login script.
2. **Database:** enable Lovable Cloud, apply the migration, generate types, seed the account row and settings.
3. **Desk UI:** Prospects (with fit words and the reason on hover), Queue (approve, edit, approve all once past week 1), Inbox (threads, drafts, send), Universities (coverage map), Settings (brief, FAQ, sender name, window, caps), Health (engine status, sent today, pauses).
4. **First real run:** dedicated account, proxy, `login.py`, one university, 10 approved openers, watch for a week.
5. **Then:** society email lane (reuse Outreach OS mailer), Creator Hub "Uni Advisor" tier for codes and commission, advisor performance.

## Concierge (25 Sep 2026)

Ewan's Concierge handover and v4.2 instructions live in `docs/concierge/`. The build view, what changes on the platform and the open decisions are in `docs/concierge/PLAN.md`. Short version: the desk recruits ambassadors, the Concierge equips them, and the ALL IN site's own data gives us live prices, departures and deep links without scraping.

## Decisions still open

- Which Instagram account sends (dedicated recommended).
- Where the engine runs long term: Charlie's Mac for the pilot, then a small always-on box or VPS with the same proxy.
- Which countries and universities first, and advisors per university (default 2).
- Who approves replies during the draft period.
