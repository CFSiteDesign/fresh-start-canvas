# Taking bookings: the go-live checklist

The trips (Exeter, Loughborough), the giveaways, the payment tracker and "pay extra" are built and live.
Students can look, enter the giveaway and start a booking. **They can pay once step 1 is done.**

## 1. Payments (through the ALL IN site's Stripe)

Since 21 Oct 2026 the uni trip takes its money on the ALL IN booking site's Stripe, Mad Monkey's live account. There's no second Stripe account, no Stripe keys here and nothing for Dhany to set up. The trip stays separate from ALL IN trips: ALL IN only moves the money. Plan: `ALLIN-PAYMENTS-PLAN.md`.

1. **ALL IN Lovable project (MM SQUAD TRIPS):** apply `20261021090000_uni_trip_payments.sql`, deploy `uni-trip-pay` and redeploy `stripe-webhook`.
2. **This project (ALL IN CONCIERGE):**
   - apply `20261021100000_trip_refunds_via_allin.sql`
   - deploy `trip`, `trip-admin`, `trip-charge` and the new `trip-payment-relay`
   - delete the old `trip-stripe-webhook`
3. **Shared key:** both sides use the key ambassador codes already share. That's `integration_keys` `allin_ambassador_code` here and `app_config` `uni_advisors_api_key` on ALL IN. If ambassador codes register as "live" on the desk, the key is in.
4. **`TRIP_CRON_SECRET`:** add it in Lovable → Project Settings → Secrets (any long random string). Then ask Lovable to schedule the daily instalment job:

> Schedule the `trip-charge` edge function to run once a day at 09:00 UTC with pg_cron, calling it with an `x-cron-secret` header whose value is the `TRIP_CRON_SECRET` secret, kept in Vault. Don't change anything else.

## 2. Test with real money (the ALL IN Stripe is live, there's no test mode)

1. Open `/trip/exeter`, book on the weekly plan and pay the £50 deposit with a real card. A person does this, never Claude.
2. Check the booked page (the progress bar, "£50 paid of £365", the plan) and that Ewan's booking email arrives.
3. Optional: press "Got extra? Pay more" and pay £5 to check the plan changes.
4. Check the booking on the desk (Uni trips → Bookings) and that the ambassador's My trip shows the commission.
5. On the desk press Refund and choose **Mad Monkey cancelled**, which sends everything back. ("They cancelled" keeps the deposit, per the terms.) The money should reach the card in 5 to 10 days.

## 3. Booking alerts (so Ewan hears about every booking)

Each confirmed booking emails Ewan: who, which trip, plan, which spot, which ambassador. Nothing else triggers an email. It switches on when these secrets are added (Lovable → Project Settings → Secrets):

| Secret | What it is |
| --- | --- |
| `RESEND_API_KEY` | An API key from resend.com (a free account is enough to start). |
| `BOOKING_ALERT_FROM` | The sender, on a domain verified in Resend, like `Mad Monkey bookings <bookings@madmonkeyhostels.com>`. Without it, Resend's test sender is used, and that only delivers to the Resend account's own email. |
| `BOOKING_ALERT_TO` | Optional. Defaults to ewan@madmonkeyhostels.com. |
| `SITE_URL` | Optional. The site's address, for the link back to the desk. |

Without `RESEND_API_KEY` bookings work exactly the same; there's just no email.

## 3b. The terms page (`/terms`)

The blanks are filled: winners have 48 hours to reply (then another is drawn), 7 free nights at any Mad Monkey hostel or $75 off an ALL IN trip, 12 months to use a prize, the data contact, the Mad Monkey privacy policy link and the promoter's registered address. A lawyer should read it before the first draw.

## 4. Before printing any poster

Posters carry a QR code that can't change. Point the site at its final address first (for example `win.madmonkeyhostels.com`), then print.

## 5. Go live

Once the step 2 test has gone through and been refunded, the trip is taking bookings. Share `/trip/<uni>` links.
