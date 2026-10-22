# Uni trip payments through ALL IN (plan, 21 Oct 2026)

**Status: built 21 Oct 2026, not yet deployed.**
- ALL IN side: `uni-trip-pay`, `_shared/uni-trip.ts`, the `stripe-webhook` branch and migration `20261021090000_uni_trip_payments.sql`.
- UNI Advisors side: `rail.ts`, `trip-payment-relay`, `trip`, `trip-charge` and `trip-admin` on the rail, desk refunds that send money back, and migration `20261021100000_trip_refunds_via_allin.sql`.
- Deploy steps: `GO-LIVE.md`.

## The ask

From the WhatsApp with Ewan on 21 Oct:

- Charlie's offer: "add it faster in All In without Dhany, and then it'll just link to the all in site for payment."
- Ewan said yes, with one rule: the uni trip "will and has to be separate from other all in trips".

## Where things stand

- **The uni trip is built in UNI Advisors (the concierge)** and pushed (`a138917`).
  - Student pages: `/trip/<uni>`, `/checkout` and `/booked`.
  - Ewan's desk: Uni trips, Bookings, Ladders, Commission.
  - Money rules: £50 deposit; weekly, monthly or full plans ending 30 days before departure; mates ladder; $50 commission to the uni's ambassador.
- **Students can browse and start a booking, but can't pay.** The payment calls return "Payments aren't switched on yet" because they were waiting for a new Stripe account from Dhany.
- **The ALL IN site already takes real money** on Mad Monkey's live Stripe account. It already has two of the pieces this needs:
  - **A key shared with UNI Advisors.** Ambassador codes use it: `uni_advisors_api_key` on ALL IN, and `allin_ambassador_code` in UNI Advisors' `integration_keys`.
  - **A precedent for a separate product on the same Stripe account.** The trip builder uses its own `metadata.kind`, its own table and its own admin view, and never touches ALL IN bookings.

## The plan in one line

ALL IN's Stripe takes the money. The uni trip stays exactly where it is.

### What the student sees

1. They open Ewan's trip page, pick weekly, monthly or full, and tap Pay.
2. They pay £50 (or the full price) on Stripe's payment screen, under Mad Monkey's existing account.
3. They land back on their boarding pass.
4. Later instalments come off the card they saved, automatically.

### How it works behind the scenes

UNI Advisors keeps:
- the pages and bookings
- the payment schedule
- the ladder
- commission
- the desk

ALL IN does three jobs on request, guarded by the shared key:
- open a payment
- charge a saved card
- refund

ALL IN tells UNI Advisors when a payment clears.

### Why this and not the alternatives

- **As normal ALL IN trips:** ALL IN can only do USD, a $99 deposit and the balance 7 days out. That loses the "£10 a week" hook, the ladder and the per-uni caps. The bookings would also land in ALL IN's emails, Klaviyo, leaderboard and creator commission, which breaks Ewan's rule.
- **Moving the whole trip onto the ALL IN site:** this gives a madmonkeyhostels.com address, but it's a multi-day port and it splits the trip from the giveaway's student records (share codes, first touch). We can revisit it later.

## Keeping it separate from ALL IN (Ewan's rule)

- **No ALL IN trips or departures rows.** Uni trips never appear on ALL IN pages, the sitemap or cross-sells.
- **Uni payments never create ALL IN `bookings` rows.** So they get none of:
  - ALL IN booking or ops emails
  - Klaviyo "ALL IN - Bookers"
  - squad credit
  - the staff leaderboard
  - creator commission
  - the Loyalty feed
  - confirm-at-5
  - the T-7 balance job
- **Stripe tags every payment** `kind: uni_trip`, with the uni and booking in the metadata and a "Mad Monkey x <Uni> trip" description, so finance can filter it out.
- **ALL IN keeps its own log** (`uni_trip_payments`) for audit only. Ewan's desk stays the place to see bookings.

## Build

### Step 1: ALL IN (the money rail)

**1. Migration: `uni_trip_payments` table.** It holds:
- Stripe session id, payment intent id and customer id
- UNI booking id and payment ids
- uni slug and kind
- amount in pence, GBP
- status
- `relayed_at` and `relay_error`

**2. New function `uni-trip-pay`.** Its rules:
- `verify_jwt` off.
- `x-api-secret` is checked against `uni_advisors_api_key` with a constant-time compare.

It does three things:
- **`checkout`:** creates a GBP Checkout Session.
  - Customer tagged `source: uni_trip`.
  - Saves the card (`setup_future_usage: off_session`) unless the plan is full.
  - Success and cancel URLs go only to the concierge's own address (allowlist).
  - Covers the deposit, the full price, and "pay what's due" for late instalments.
- **`charge`:** an off-session PaymentIntent for one instalment.
  - Refuses any customer not tagged `uni_trip`, so the key can't charge ALL IN or hostel customers.
  - Refuses amounts above the trip price.
  - Uses an idempotency key sent by UNI Advisors.
- **`refund`:** a full or partial refund of a uni payment. The desk Refund button does this, so nobody needs Stripe dashboard access.

**3. `stripe-webhook`.** A new branch runs before the existing `trip_id` check:
- If `kind` starts with `uni_trip`, it records the payment, then relays it to UNI Advisors.
- If the relay fails, it answers 500 so Stripe retries. Both ends are idempotent.
- It touches nothing else in ALL IN.

**4. No ALL IN page changes**, so no Publish there. The functions deploy through the Lovable agent.

### Step 2: UNI Advisors (swap Stripe for the rail)

1. `_shared/student/stripe.ts` becomes a small client for `uni-trip-pay`. It uses the key already in `integration_keys`, so there are no new secrets.
2. In `trip`, `pay` and `pay_due` call the rail's `checkout`.
3. `trip-stripe-webhook` becomes `trip-payment-relay`. It accepts only ALL IN, checked with the same key, and runs the existing `confirmDeposit` and mark-paid logic.
4. `trip-charge` keeps its schedule and its 3 tries, and charges through the rail.
5. Refund on the desk now actually refunds the money, through the rail. Today it only records it.
6. Fixes while I'm in there:
   - Flag an over-cap booking to the desk when two deposits race for the last spot. Today it oversells silently.
   - Stop the booked page handing out the student's private token to anyone with the booking id.
7. Update the tests: a fake rail in the memory store, plus the existing 23 tests.

`STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` are no longer needed in UNI Advisors. Dhany isn't needed for any of this.

### Step 3: Go live

1. **ALL IN Lovable prompt:** apply the migration, deploy `uni-trip-pay`, redeploy `stripe-webhook`.
2. **UNI Advisors Lovable prompt:**
   - Apply the giveaway and uni trip migrations.
   - Deploy `trip`, `trip-admin`, `trip-payment-relay`, `trip-charge`, `giveaway` and `giveaway-admin`.
   - Schedule `trip-charge` daily at 09:00 UTC. Its cron secret goes in through Lovable's secure form only.
3. Check the booking site key is set in desk Settings. Ambassador codes already use it.
4. Ewan enters the real trips on the desk (dates, prices, caps, ambassador) and switches them live.
5. Charlie presses Publish on UNI Advisors.
6. **One real £50 deposit by a person**, then a refund from the desk, to prove the loop end to end. Stripe is live, so Claude never makes a payment.
7. Update the concierge's instructions: they still say uni trips are "TBC, tease only". Once live, it should send the `/trip/<uni>` link.

## Calls for Charlie

1. **Student address.**
   - Launch on the concierge's address (`all-in-concierge.lovable.app/trip/exeter`), recommended because it's fast.
   - Or wait for a Mad Monkey address, which needs DNS from whoever runs madmonkeyhostels.com.
2. **Money rules.** Keep exactly as built (GBP, £50 deposit, weekly/monthly/full, ladder, $50 commission)? Recommended: yes.
3. **Finance heads-up (not a blocker).** Uni money lands in the main Mad Monkey Stripe account in GBP. Stripe converts it at payout for about 1 to 2%. Worth a one-line message to Dhany so it's no surprise in the accounts.
4. **Ewan's hook.** "Less than £10 a week" has quietly stopped showing. Today's figures:
   - Exeter: about £10.50 a week for 30 weeks.
   - Loughborough: about £11.13 a week for 31 weeks.

   The exact weekly price still shows. Ewan may want a new line or a lower price.
