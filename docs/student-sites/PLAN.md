# Student sites: the giveaway and the uni trip

Started 7 October 2026. Ported from Ewan's working demo (`jj2ybpr4tn-blip/mad-monkey-ambassador`, Next.js + Prisma, everything external stubbed) into this app. Same rules, same copy, same Mad Monkey poster look. The desk and the portal keep their own look; the student pages carry the brand.

> **Status (7 Oct 2026):** the giveaway and the uni trip are both built and checked locally in demo mode (not pushed, not deployed). The trip includes Ewan's latest (repo commits 8238e09 and 44e1b17): each trip's own hero badge (Indonesia: SURF CAMP, 3 days included; Cambodia: NESTIVAL ticket included), Indonesia at £395 (same share of its $650 list as Cambodia's £365 of $600), and the weekly figure always shown exactly. Deploy steps: `docs/student-sites/DEPLOY.md`.
>
> **Local demo mode:** `VITE_STUDENT_DEMO=1` in `.env.local` (dev only) runs `/win`, `/trip` and the desk's Giveaway and Uni trips pages on made-up data kept in the browser; paying confirms straight away instead of going to Stripe. Remove the line to use the real backend. Rule tests: `deno test --no-lock supabase/functions/_shared/student/` (21).

## Decisions (Charlie, 7 Oct 2026)

| Question | Call |
| --- | --- |
| Payments | A new Stripe account connected straight to this project. Dhany supplies the keys; they go in Lovable's secrets form, never in chat or the repo. |
| Addresses | One domain, paths: `/win/<uni>` and `/trip/<uni>`. Fix the domain before any poster QR is printed: a printed code can't change. |
| WhatsApp | No WhatsApp Business API. Ewan messages people by hand from the numbers collected. The desk gives him the list, a pre-written message per person and an "Open WhatsApp" button. |
| When entries count | Straight away. Every entry and every mate's +5 counts the moment it's made. The winner is checked by hand before anyone is announced. |
| Names | A first-name box next to the WhatsApp box. |
| Share links | Pegged to the person's name: `/win/exeter?r=JACK7F2`. A mate who enters on it is credited to Jack automatically. |
| Draws | Every entry is a ticket. The desk takes a snapshot of who is in the hat with how many tickets, picks one at random weighted by tickets, and saves the snapshot and the random seed so the result can be re-run and proved. |
| Ambassador commission on uni trips | Same as a trip: $50 per booking (the 12-day ALL IN rate), to the uni's trip ambassador, earned when the deposit clears, dropped if refunded. |
| Order | Giveaway first, then the trip. |

## The giveaway

**Pages:** `/win` (pick your uni), `/win/<uni>` (enter), `/win/<uni>/me` (my entries, private link), `/terms`.

- **Enter:** first name and a UK mobile. The uni comes from the link. Tapping Enter confirms 18+ and the T&Cs. One entry per number.
- **Where they came from:** `?src=library` on a poster QR, first touch kept for 30 days.
- **Entries (a ledger, every row can be voided):**
  - +1 for entering (standing: counts in every draw)
  - +1 for following @madmonkeyhostels, self-declared after adding Instagram (standing, checked for the winner)
  - +5 for every mate who enters on your link, no limit (earned: counts in the month and term it was earned)
  - +3 once a week for sharing the post to your story (earned). With no Instagram API, the student taps "I've shared it"; Ewan checks the winner against Mad Monkey's story mentions and can void it.
- **Two draws from one entry:** 7 free nights on the last day of every month, a free trip of their choice at the end of every term.
- **My entries page:** month and term totals with the breakdown, add Instagram, story share, the share link with copy/WhatsApp buttons and a QR, the uni's top ten by mates this term, and a teaser for the uni trip.
- **Guards:** one entry per number and per Instagram account, 5 entries an hour per connection, nobody refers themselves.
- **Desk, Giveaway section:** entrants (search, filters, CSV), a WhatsApp list for Ewan (pre-written welcome with their links, Open WhatsApp, Messaged), draws (pick month or term and uni, draw, a name shuffle that lands on the winner, then Confirm or Redraw), void a referral or a story entry, poster QR codes.

## The uni trip

**Pages:** `/trip`, `/trip/<uni>`, `/trip/<uni>/booked`.

- **Per-uni trip** on the universities table: slug, destination, itinerary, route, days, departure, price, soft and hard cap, live, trip ambassador.
- **The weekly price leads**, worked out from today to the balance date (30 days before departure). "Less than £10 a week" only while it's true.
- **Spots** count down; a spot is taken when the deposit clears; the desk can release the hard cap.
- **Booking:** £50 deposit, then weekly, monthly or in full, all finishing 30 days before departure. Asks only for what's missing: passport name, email, WhatsApp.
- **Stripe:** Checkout takes the deposit (or the full price) and saves the card. A daily job charges instalments as they fall due. A failed charge marks the payment late and sends a pay link.
- **Mates ladder:** every mate who books on your link gets £15 off. You: 1 mate a free-flow drinks voucher, 2 mates 10% off food and drink, 3 mates £30 off, 4 mates £60 off, 6 mates £100 off, 10 mates the trip free (balance waived, deposit refunded after the final balance date). Whoever brings the most mates at each uni also goes free. Off the balance, never the deposit (except the refund at 10). Refunds drop the rung. Everyone on a uni trip gets 15% off Mad Monkey beds for 60 days after it (18 Nov 2026).
- **Commission:** $50 per booking to the uni's trip ambassador, shown in the portal and the desk.

## How it's built

- **Data:** new tables `entrants`, `entries`, `referrals`, `draws` (then `trip_bookings`, `trip_payments`, `commissions`). Team only (`is_team()`). Students never read tables: every public action goes through the `giveaway` edge function (verify_jwt off). Draws and voids go through `giveaway-admin` (team only, checked inside).
- **Shared logic** (dates, codes, draw, spots, plans, money, itineraries) lives in `supabase/functions/_shared/student/` so the pages and the functions run the same maths. Web Crypto only, so it runs in both.
- **Look:** Mad Monkey core tokens (ink, bone, lime, orange, pink, cyan, Montserrat 900, Bungee stickers, hard shadows, tickers, starbursts) scoped under `.mm` so the desk's look is untouched. No em dashes.

## Open, not blocking

- Term dates are placeholders (autumn ends 11 Dec 2026). Set the real ones per year.
- The termly trip list should come from the live ALL IN trips, not a hard-coded list (Thailand is already live; Vietnam's route has changed).
- Bundling WhatsApp marketing consent into entry probably needs a separate tick under UK law. Lawyer to check before launch.
- Booking emails need a sender (a Resend key). Until then the booked page carries everything and Ewan follows up on WhatsApp.
- T&Cs are placeholder wording. Mad Monkey writes and signs off the real ones.
