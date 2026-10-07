# Student sites: going live

Nothing here is live until these steps are done. Push to `main` first (it syncs to Lovable), then:

## 1. Ask the Lovable agent (one message)

> Please apply the two new migrations, `supabase/migrations/20261007000000_giveaway.sql` and `supabase/migrations/20261007100000_uni_trip.sql`, including grants for the new tables. Then deploy these edge functions with the settings in `supabase/config.toml`: `giveaway` and `trip` (verify_jwt off), `giveaway-admin` and `trip-admin` (verify_jwt on), `trip-stripe-webhook` and `trip-charge` (verify_jwt off). They import shared code from `supabase/functions/_shared/student/`. Then schedule `trip-charge` to run once a day at 09:00 UTC with pg_cron, calling it with an `x-cron-secret` header whose value is the `TRIP_CRON_SECRET` secret, kept in Vault the same way the ALL IN site does it. Don't change any other tables or functions. Regenerate the types.

## 2. Secrets (Lovable → Project Settings → Secrets)

| Secret | Where it comes from |
| --- | --- |
| `STRIPE_SECRET_KEY` | Dhany: the new Stripe account's API key (test first, then live). |
| `STRIPE_WEBHOOK_SECRET` | Dhany: the signing secret (`whsec_...`) of the webhook pointing at `https://bwzobiacowdhcqinxdwh.supabase.co/functions/v1/trip-stripe-webhook`, events `checkout.session.completed`, `payment_intent.succeeded`, `payment_intent.payment_failed`. |
| `TRIP_CRON_SECRET` | Any long random string. The daily charge job and the cron call share it. |

Until the Stripe keys are in, the trip pages work but the pay button says payments aren't switched on yet.

## 3. Publish, then set it up on the desk

1. Press Publish in Lovable.
2. Giveaway → Unis: give each uni its link name (`exeter`, `loughborough`) and switch the giveaway on.
3. Uni trips → Trips: for each uni set the trip ambassador, destination, route, days, departure date, price and caps, save, then switch it on. Ewan's numbers: Exeter → Cambodia, 14 days, 20 June 2027, £365; Loughborough → Indonesia, 12 days, 26 June 2027, £395; soft cap 30, hard cap 40.
4. Take `VITE_STUDENT_DEMO=1` out of `.env.local` to use the real backend locally.
5. Run one test booking end to end with a Stripe test card before the live keys go in.

Posters: print only once the site is on its final domain. A printed code can't change.
