# Student sites: going live

Nothing here is live until these steps are done. Push to `main` first (it syncs to Lovable), then:

## 1. Ask the Lovable agent (one message)

> Please apply the new migrations in `supabase/migrations/` (the giveaway, uni trip and `20261021100000_trip_refunds_via_allin.sql`), including grants for the new tables. Then deploy these edge functions with the settings in `supabase/config.toml`: `giveaway` and `trip` (verify_jwt off), `giveaway-admin` and `trip-admin` (verify_jwt on), `trip-payment-relay` and `trip-charge` (verify_jwt off). Delete the old `trip-stripe-webhook` function. They import shared code from `supabase/functions/_shared/student/`. Then schedule `trip-charge` to run once a day at 09:00 UTC with pg_cron, calling it with an `x-cron-secret` header whose value is the `TRIP_CRON_SECRET` secret, kept in Vault the same way the ALL IN site does it. Don't change any other tables or functions. Regenerate the types.

## 2. Payments and secrets

The uni trip takes its money through the ALL IN booking site's Stripe (since 21 Oct 2026, see `ALLIN-PAYMENTS-PLAN.md`):

- On the ALL IN side, `uni-trip-pay` and the `stripe-webhook` relay have to be deployed there.
- Both sides use the ambassador-codes key: `integration_keys` `allin_ambassador_code` here, `app_config` `uni_advisors_api_key` there.
- There are no Stripe keys in this project.

| Secret (Lovable → Project Settings → Secrets) | Where it comes from |
| --- | --- |
| `TRIP_CRON_SECRET` | Any long random string. The daily charge job and the cron call share it. |

Until the ALL IN side is deployed and the key is set, the trip pages work but the pay button says payments aren't switched on yet.

## 3. Publish, then set it up on the desk

1. Press Publish in Lovable.
2. Giveaway → Unis: give each uni its link name (`exeter`, `loughborough`) and switch the giveaway on.
3. Uni trips → Trips: for each uni set the trip ambassador, destination, route, days, departure date, price and caps, save, then switch it on. Ewan's numbers: Exeter → Cambodia, 14 days, 20 June 2027, £365; Loughborough → Indonesia, 12 days, 26 June 2027, £395; soft cap 30, hard cap 40.
4. Take `VITE_STUDENT_DEMO=1` out of `.env.local` to use the real backend locally.
5. Run one real £50 booking end to end, then refund it from the desk with "Mad Monkey cancelled" (the ALL IN Stripe is live; there's no test mode).

Posters: print only once the site is on its final domain. A printed code can't change.
