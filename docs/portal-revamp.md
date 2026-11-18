# The ambassador portal revamp (November 2026)

Ewan asked on 18 Nov 2026 for the Concierge to feel less like a commercial dashboard and more like the new ALL IN
site, built around what gets students booked. This is what changed, how it went live, and what's still open.
Built on branch `portal-revamp`; live since Ewan published it on 18 Nov 2026.

## What changed

**The look.** The ALL IN site's language everywhere except the student pages: canopy green, limestone and mist,
amber for the main action, lagoon and coral accents, Archivo wide and heavy for headings, rounded cards on soft
shadows. The colours are the app's theme (`src/styles.css`, `@theme`), so the desk, the portal, sign-in, tooltips
and the tour all match. Small text passes WCAG AA. The student pages (`/win`, `/trip`) keep Mad Monkey's poster look.

**Five sections instead of ten tabs** (`src/components/portal/nav.ts`): Today, Post (Ready to post, Content ideas,
Giveaway), Crew (Sign-ups, My leads, Booking link), Trip (My trip, Sell), Me (Earnings, League). On a phone they're
the bottom bar; a section's pages are tabs along its top. The Concierge is the amber Ask button on every page
(`/portal/concierge`). Every old address still works; `/portal?chat=` opens that chat in the Concierge.

**Today** (`/portal`, `Home.tsx`): how many bookings to a free trip and days to go, over a photo of their trip;
**Today's three**, picked each morning from what's useful (pass on an answer from Ewan, say hi to new sign-ups,
post, check in with people they messaged 3+ days ago, share the trip, giveaway link in their bio, a TikTok script,
a Sell lesson) and kept all day; their newest sign-ups with Say hi; the week's numbers; the bonus ladder; the
League; the Concierge. Also: a party when someone books, a one-time "new look" card, the install card.

**Crew** (`/portal/crew`, `Crew.tsx`): everyone who entered their giveaway (first name and Instagram only). Say hi
gives three messages (hello, the trip with the price, spots going). It copies the one they pick, then opens the
person's Instagram profile (only once the copy has worked). Who they've messaged is kept on the phone. Three to 30
days after the hello, someone who hasn't booked is marked Check in, once: one friendly second message, never more.

**Share the trip**: one tap to WhatsApp, with a version written for parents (only what the trip includes, from
`itineraries.ts`). Private-sale trips (Thailand, `PRIVATE_SALE`) are never offered for sharing or pitching.

**Also:** My trip opens on the trip itself; Ready to post has a jump row; sign-in pages and the desk are restyled;
the team's Scoreboard messages point ambassadors at Today and Crew; the Concierge's prompt knows the new layout; a
new app icon (canopy with an amber disc); the student trip page gets three Mad Monkey travellers' quotes (word for
word, name and age only) and Send it to my parents.

**Speed.** The trip function takes 3 to 5 seconds to answer, so on the live site the top of Today and My trip sat
grey for 4 to 8 seconds. Now `useTripPage` (`data.ts`) works the trip out in the browser the moment it has the
uni's row and its bookings count (`tripBasics` in `trip.ts`, the same rules the function runs; `trip_test.ts`
checks they agree), shows that, then swaps in the function's answer. Every page that shows the trip reads it there.
Today's top also waits for the ambassador's first name (`useAmbassadorFirstName`), which comes in alongside the uni:
on the live site it sometimes landed a moment after the rest, so the headline gained "Eva," in front of them.
Checked live on 19 Nov 2026: Today's top in 1.2 to 1.7 seconds and My trip in 0.9, while the function took 2 to 5.

**Data:** one migration, `20261118090000_ambassador_sees_all_signups.sql`, lets the portal show every sign-up
(up to 500, still first name and Instagram only) instead of the newest 50. Liverpool had 245.

## Checked

- Type check, the app's tests (vitest) and the edge function tests (deno) pass; the production build passes and
  contains none of the dev preview.
- Every portal page on a phone (390 and 320 wide) and desktop, with sample data; Today, Crew, Leads and the desk
  with real data for every ambassador (team "view as"), including Amber (creator), Emma (Thailand, private sale),
  Angelica and Stacey (no trip yet).
- Two independent code reviews; every finding fixed (day plan re-picks, the Crew dot, creator wording, 0 and 1
  spots, the iPhone link, a failed copy counting as sent, check-ins repeating, saving when storage is full, real
  names in the demo, private sale in Ready to post's captions).
- The walkthrough tour, every step, on a phone and a laptop.

## Not tested yet

- On a real iPhone and Android: the Say hi Instagram link, WhatsApp sharing and copying, in the browser and in the
  home-screen app. Worth five minutes on Ewan's phone after it's live.
- "Messaged" and Check in live on each ambassador's phone: they don't follow them to a laptop, and Ewan can't see them.

## Going live

1. Ewan says go. Then `main` is fast-forwarded to `portal-revamp` and pushed (no history rewritten).
2. In Lovable: pull the latest; run the migrations that haven't run (`20261116100000_double_week.sql` from the double
   week, then `20261118090000_ambassador_sees_all_signups.sql`); redeploy the concierge, giveaway, giveaway-admin,
   trip, trip-charge and trip-pack-email edge functions; publish.
3. Check it live as a few ambassadors, and try Say hi on a phone.
4. Tell the ambassadors (a WhatsApp from Ewan): new look, Today's three, Crew.

## Seeing it locally without a login

`npm run dev`, then open `http://localhost:8080/portal?mm-preview=ambassador` (or `/demo?mm-preview=team`) in a
private window: made-up data (Maya at Exeter), no sign-in, nothing written. It only runs on localhost, never in a
build, and won't start in a browser that's signed in for real (`src/lib/preview`). `?mm-preview=off` turns it off.
