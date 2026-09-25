# Mad Monkey Concierge — System Handover

**From:** Ewan McIntyre (Global Trip Manager, Mad Monkey)
**To:** Charlie
**Purpose:** Take the Concierge from my working prototype to a professional, live tool.
**Date:** September 2026

**Read alongside:** `mad-monkey-concierge-instructions-v4_1.md` — that file **is** the system (the full prompt, the trip facts, the two modes, the rules). This doc is the wrapper: the why, the current state, what to build, and what's still to do.

---

## TL;DR for Charlie

The Concierge is a trained AI assistant that helps sell Mad Monkey's ALL IN group trips, stays and tours. It drafts on-brand replies to travellers and gives our uni ambassadors a consistent "brain" so every ambassador sells like the best one.

It already works — the attached **v4** file is the live prompt. But it's held together manually: I paste the whole thing into a Claude Project's instructions, and every fact (prices, routes) is baked into that prompt. I'd like you to put your professional touch on it and get it live in a form the ambassador team can actually use.

Everything you need is in v4 + this doc. Anything marked **[EWAN TO DO]** is on me.

---

## 1. The vision

The Concierge is the **"bible"** for how Mad Monkey trips get sold conversationally. Two jobs:

1. **Scale me.** I can't personally reply to every traveller, DM and lead. It drafts fast, on-brand.
2. **Arm the ambassadors.** We're launching a UK university ambassador programme (pilot: ~5 unis → scaling to ~20). Most ambassadors aren't salespeople; the Concierge makes them consistent.

Plan: launch with the first ambassador group, improve step by step, then expand.

## 2. Who uses it

- **Me (Ewan)** — Direct mode: I paste a traveller's DM/email, it gives me an internal read + a draft reply.
- **Ambassadors** — Ambassador mode: they relay a student's question, it gives them a read, a draft to send as themselves, and a lead card / escalation to me. **Students never use it directly.**

## 3. How it works today (current state)

- Lives as a **Claude Project**. To make it live, the entire v4 text is **pasted into the Project's custom instructions** (uploading it as knowledge doesn't work — it has to be in the instructions box).
- **Two modes** with fixed output formats:
  - *Direct:* `MATCH (for me)` + `DRAFT REPLY (send to them)`
  - *Ambassador:* `QUICK READ` + `DRAFT REPLY` + `HANDOFF TO EWAN` lead card + `SEND THIS TO EWAN` escalation
- **All trip facts are hard-coded** in "Section 1 — The Facts" inside the prompt. Updating a price = editing that section and re-pasting the whole thing.
- Strong guardrails already written in: never invent prices/dates/policies, "TBC means hand off", one-trip-one-CTA, ambassador-only info never shown to students, #ad disclosure, minimal personal-data capture.

**This is a solid v1 brain. The job now is packaging, maintainability and distribution — not rewriting the logic.**

## 4. The core build problems to solve

1. **Get it off manual paste.** Ambassadors won't paste a 3,000-word prompt into a Project. They need something they just open and use (a hosted chat tool with the v4 system prompt baked in, or a shared Project with managed access — your call on fastest-to-live vs. best long-term).
2. **Externalise the facts.** Move "Section 1 — The Facts" out of the prompt into an **editable data source** (a simple config/sheet/DB) the tool reads at runtime, so I can change a price or add a trip without touching the prompt. This is the single biggest maintainability win.
3. **Capture the leads properly.** The `HANDOFF TO EWAN` cards are currently copy-paste text. Route them into a simple CRM / shared sheet, tagged by ambassador + uni, so warm leads don't get lost.
4. **Per-ambassador access & onboarding** so each ambassador can use it for their campus, and so we can attribute leads to them.
5. **Ambassador identity + activity visibility.** Give every ambassador a **unique ID**, and log every Concierge conversation against it. Ewan needs an admin view to (a) see who's active — volume and recency per ambassador — and (b) open and read the **full transcript of any concluded chat**. This is how Ewan manages the team, spots the top performers and the inactive ones, and sees what students are really asking. (Storing conversations = student personal data, so build consent/GDPR handling in from day one.)
6. **Live data — pull prices and departure dates from the websites.** The single source of truth for all trip prices and departure dates is the Mad Monkey sites: **https://madmonkeyhostels.com** and **https://madmonkeyhostels.com/all-in-trips**. The tool should pull these live (via API if the booking platform exposes one, otherwise by reading the pages) so it never quotes a stale or wrong date/price and the facts don't drift.
7. **Booking deep-links (Ewan's request — please scope feasibility).** Ambassadors want to enter what a traveller wants — e.g. "Vietnam trip leaving 30 Dec" or a stay on set dates — and have the Concierge output a ready-made booking link that pre-holds exactly that, to copy/AirDrop straight to the traveller. Feasible if the site supports deep-linking via URL parameters, or via its booking API. First job: inspect the site / ask the web provider what's supported.
8. **Preserve every guardrail** from v4's hard-rules sections in whatever you build — these are compliance-critical (anti-invention, TBC handling, disclosure, personal data). Note the **strengthened honesty by-law** (now v4's cardinal rule): the Concierge must never state anything not in its facts or on the websites — no guessing, rounding, or reassuring to close a deal; anything unconfirmed routes to Ewan.

## 5. Where it fits (roadmap)

- **The funnel (my bigger idea, Kyle-approved):** an interactive configurator where a traveller picks dates/vibe/interests → it outputs a tailored route → hands to me/the team to close. The Concierge is the closing brain at the end of that funnel.
- **Warm-lead backlog:** we have data on past leads who registered interest but never booked — a reactivation flow is a strong early use case.
- **Route bookings through me** so they're attributed correctly.

## 6. Assets & open questions

**[EWAN TO DO] — I'll handle these:**
- [ ] Thailand 11-day, Laos 9-day and the uni trips stay **tease-only until confirmed** — the Concierge teases the route/vibe, never quotes a price, and offers a Mad Monkey stay in the meantime (already built into v4.2)
- [ ] Hand over the **outreach template set** (Gap Collective email + WhatsApp sequences) to bake into Direct mode
- [ ] Brand assets (logo, colours) + any Kyle sign-off needed
- [ ] *(Resolved)* Source of truth for prices + departure dates = the two Mad Monkey websites — now a Charlie integration task, not a data gap

**Open questions for Charlie & me to decide together:**
- **Deployment surface:** hosted chat tool vs. shared Claude Project vs. something else — what's fastest to live and easiest to maintain?
- **Where does lead/traveller data live?** We'll hold UK student data — need to be clean on privacy/GDPR from day one.
- **Booking + attribution:** how does a booking actually get placed and credited to me? Does the tool need to touch a booking system, or just hand off a lead?
- **Budget/scope** for v1 vs later.

---

## 7. Still to do — prioritised

### P0 — get a clean, usable version live for the ambassador pilot
- [ ] **[Ewan]** Paste current v4 into the Concierge Project so there's a working version today
- [ ] **[Ewan]** Keep Thailand/Laos + uni trips as **tease-only** until confirmed (no prices quoted, offer a stay instead)
- [ ] **[Charlie]** Recommend + agree the deployment surface
- [ ] **[Charlie]** Externalise "Section 1 — The Facts" into an editable data source, and pull live prices + departure dates from the two Mad Monkey websites
- [ ] **[Charlie]** Bake in the v4 system prompt + preserve all guardrails
- [ ] **[Both]** Test with the first ambassador group; iterate

### P1 — make it genuinely useful
- [ ] **[Charlie]** Lead capture: route HANDOFF cards into a CRM/sheet, tagged by ambassador + uni
- [ ] **[Charlie]** Per-ambassador access & onboarding; assign each ambassador a **unique ID**
- [ ] **[Charlie]** Log every conversation against the ambassador's ID (design this in from the start so no data is lost)
- [ ] **[Charlie]** Ewan admin dashboard: activity per ambassador (volume + recency) with the ability to open and read full concluded-chat transcripts — with consent/GDPR handling
- [ ] **[Charlie]** Bake the outreach sequences (email + WhatsApp) into Direct mode
- [ ] **[Both]** Warm-lead backlog reactivation flow

### P2 — the bigger vision
- [ ] **[Charlie]** Booking deep-link builder: enter trip/stay + dates → output a pre-filled, shareable/AirDrop-able booking link (scope feasibility against the booking site/API first)
- [ ] Connect to the "configurator" funnel (traveller builds a route → Concierge closes → routes to Ewan)
- [ ] Conversion analytics — which trips, which ambassadors convert
- [ ] Booking + attribution integration
- [ ] Scale from the pilot to ~20 unis (and a wider sales team)

---

*Living handover — we update it as decisions get locked. The full system spec is the attached v4 file; this doc is the map around it. — Ewan, for Charlie.*
