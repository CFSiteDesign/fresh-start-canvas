# Concierge: how it folds into UNI Advisors

Written 25 September 2026 after reading Ewan's handover and the v4.2 instructions (both in this folder). This is the build view. The two source documents stay as Ewan wrote them.

## The one-line version

The desk we already built **recruits** ambassadors. Ewan's Concierge **equips** them. Same people, same programme, same client. It becomes one platform with two doors: the team desk (Ewan) and an ambassador portal (each ambassador, their own login and ID).

## What the current build already gives us

- A logged-in desk on Supabase with an assistant pattern (Claude API tool loop, plans confirmed by a person) that the Concierge reuses.
- `advisors` table: these are Ewan's ambassadors. Unique ID, uni and Creator Hub code are already columns.
- `settings` as an editable fact store, so "externalise the facts" is a page, not a new system.
- The ALL IN site is ours (`mm-squad-trips`). `trips`, `departures` and `pricing_calendar` are readable with the public key and `trips-get` is a public function. Prices and departure dates come from there live. No scraping.
- Deep links already exist. The checkout page reads `trip`, `date`, `spots`, `advisor`, `aa` (advisor ref), `squad`, `code`, `first`, `last`, `email`, `phone` and UTM params: `madmonkeyhostels.com/all-in-trips/checkout?trip=<slug>&date=YYYY-MM-DD&spots=N&aa=<ref>`. Ewan's "Vietnam, 30 Dec" idea is a lookup plus a URL.
- Attribution already exists for trips: creator codes are discount codes with `is_creator`, and bookings through them push commission to the Revenue Hub. Ambassadors can be creators with `allin_eligible`.

## What changes on the platform

| Area | Change |
| --- | --- |
| **Concierge brain** | New edge function `concierge`, same loop as the assistant. Two modes exactly as v4.2 (Direct: MATCH + DRAFT REPLY; Ambassador: QUICK READ + DRAFT REPLY + HANDOFF card + SEND THIS TO EWAN). Tools: `trips_live` (ALL IN data), `facts` (Ewan's editable facts), `build_booking_link`, `save_lead`, `escalate`. |
| **Never lie, in code** | The model can only quote a price or date that a tool returned in that conversation. A validator checks every draft for `$` amounts and dates against the tool outputs and blocks anything that did not come from them. Trips marked tease-only in facts return no price at all, so there is nothing to leak. |
| **Facts page** | `/facts` in the desk for Ewan: per-trip overrides (tease-only, best-for, highlights, what people call it), inclusions, policies, Squad Leader deal, hostels list, common questions. Prices and dates are never typed here. Versioned with who changed what. |
| **Ambassador portal** | `/portal`: login per ambassador, role `ambassador`, RLS so they only see their own rows. Concierge in Ambassador mode, their leads, their deep-link builder, their uni's numbers. Students never log in. |
| **Leads CRM** | `leads` table filled by the HANDOFF card: ambassador, uni, name, contact with a consent flag, interest, dates, group size, budget, notes, status. Ewan's `/leads` page with filters by ambassador and uni. Escalations (SEND THIS TO EWAN) land in the same place as a different kind. |
| **Transcripts and activity** | `concierge_threads` and `concierge_messages` per ambassador. `/ambassadors/:id` for Ewan: volume, recency, open any concluded chat. Consent line at capture, retention period, delete on request, export. |
| **Deep-link builder** | "Vietnam, 30 Dec, 2 people" resolves the trip, picks the next bookable departure on or after the date with spots, and returns the checkout URL with the ambassador's ref. Copy button; AirDrop is just sharing the URL. Stays: link to the property page, deep-linking with dates to be checked against the hostel booking engine. |
| **Direct mode in the desk** | `/concierge` page for Ewan: paste a traveller message, get MATCH and DRAFT REPLY. Later the Instagram inbox reply agent uses the same brain and the same facts. |
| **Programme text** | Replace the seed brief and FAQ in Settings with Ewan's real offer. UK universities and seeds. Account timezone Europe/London. |

## What stands out, and needs a decision

1. **The offer in the desk is wrong.** The seed text says 6 free stays a month and 100% commission. Ewan's documents say commission on everything booked through their code, tiered, free travel on their uni's trip after filling spots, and "6 months of free travel" as an ambassador-only perk. The desk must not send a single DM until the brief matches what Ewan will honour.
2. **UK, not Australia.** Pilot of about 5 UK unis growing to 20. Exeter is his example. Changes the seeds, the timezone, the sending hours, and the data protection regime (UK GDPR).
3. **Ambassadors or advisors.** Ewan says ambassadors throughout. The programme name is UNI Advisors. Pick one word for the people.
4. **One code or two.** Creator codes carry commission; `aa` refs carry advisor link tracking. Simplest: an ambassador's creator code is their ID, and the deep link carries both.
5. **Stays are the gap.** ALL IN data is ours; hostel stays run on the main site's booking engine. Live stay prices are not available to us today; a property link is.
6. **WhatsApp.** The outreach sequences and the warm-lead backlog want WhatsApp. That needs the WhatsApp Business API through Meta or stays manual. Email we have.
7. **Where the data lives.** Check the Lovable Cloud region for this project before UK student data goes in.

## Build order

1. Facts page, `trips_live`, `concierge` function, Direct mode page. Ewan has a hosted Concierge with live prices in days, no pasting.
2. Ambassador portal with logins and IDs, leads, transcripts, Ewan's ambassador view.
3. Deep-link builder in the portal and the desk.
4. Outreach sequences and the backlog reactivation.

## Needed from Ewan

- The exact ambassador offer, split into public and ambassador-only.
- The UK uni list and the pilot ambassadors, with their codes if they have them.
- Kyle's sign-off on logging transcripts, and a retention period.
- The outreach template set and the commission rates document.
- Whether the hostel booking engine accepts dates in a link (Charlie can test once pointed at a live booking URL).
