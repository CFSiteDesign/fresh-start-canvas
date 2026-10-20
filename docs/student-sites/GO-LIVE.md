# Taking bookings: the go-live checklist

The trips (Exeter, Loughborough), the giveaways, the payment tracker and "pay extra" are built and live.
Students can look, enter the giveaway and start a booking. **They can't pay until step 1 is done.**

## 1. Stripe (blocks every payment)

In Lovable → Project Settings → Secrets, add:

| Secret | What it is |
| --- | --- |
| `STRIPE_SECRET_KEY` | The Stripe API key. Use the **test** key first (`sk_test_...`). |
| `STRIPE_WEBHOOK_SECRET` | The signing secret (`whsec_...`) of the webhook below. |
| `TRIP_CRON_SECRET` | Any long random string. The daily instalment job and its schedule share it. |

In Stripe → Developers → Webhooks, add an endpoint:

- URL: `https://bwzobiacowdhcqinxdwh.supabase.co/functions/v1/trip-stripe-webhook`
- Events: `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`

Then ask Lovable to schedule the daily instalment job:

> Schedule the `trip-charge` edge function to run once a day at 09:00 UTC with pg_cron, calling it with an `x-cron-secret` header whose value is the `TRIP_CRON_SECRET` secret, kept in Vault. Don't change anything else.

## 2. Test with a Stripe test card (before any real money)

1. Open `/trip/exeter`, book on the weekly plan, pay with card `4242 4242 4242 4242` (any future date, any CVC).
2. Check the booked page: the progress bar, "£50 paid of £365", the plan.
3. Press "Got extra? Pay more", pay £20 each way ("Get ahead" and "Lower my payments"), and check the plan changes.
4. Check the booking on the desk (Uni trips → Bookings) and that Jack's My trip shows the commission.
5. Refund the test booking on the desk.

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

Swap the test Stripe key and webhook secret for the live ones, make one real £50 booking yourself, and refund it from the desk.
