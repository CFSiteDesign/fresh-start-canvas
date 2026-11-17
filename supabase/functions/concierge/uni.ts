// The ambassador's own uni: its end-of-year trip and its giveaway, live from the
// student sites' tables. The same rules the trip and giveaway pages run on
// (../_shared/student), so the Concierge can never quote a number the page
// doesn't show.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

import { bringEveryoneFor } from "../_shared/portal/bring-everyone.ts";
import { tripPackFor, tripPosterFor, tripVideoFor } from "../_shared/portal/trip-videos.ts";
import { carouselOfTheWeek, tripCarouselsFor, tripReelsFor } from "../_shared/portal/trip-carousels.ts";
import { afterTripLine, tripPage, tripReady, LADDER, type TripStore } from "../_shared/student/trip.ts";
import { buildSchedule } from "../_shared/student/plans.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "../_shared/student/money.ts";
import { payableFrom } from "../_shared/student/earnings.ts";
import { creatorFor } from "../_shared/student/creators.ts";
import { doubleWeek, finalBalanceDate, inLaunchWeek, longDate } from "../_shared/student/dates.ts";
import { ENTRY_VALUES, TERMLY_PRIZE, entryValue, monthlyPrize, nextDraws, referralValue, shortUniName } from "../_shared/student/giveaway.ts";
import { itineraryFor } from "../_shared/student/itineraries.ts";
import { PRIVATE_SALE } from "../_shared/student/desk.ts";
import { funFactsFor } from "../_shared/portal/fun-facts.ts";
import { AMBASSADOR_FREE_AT } from "../_shared/student/spots.ts";

export type UniRow = { id: string; name: string; short_name: string | null; slug: string | null; giveaway_live: boolean | null; country?: string | null; giveaway_opened_at?: string | null };

/** The uni by id (a signed-in ambassador) or by name (a team member testing as an ambassador at that uni). */
export async function findUni(db: SupabaseClient, by: { id?: string | null; name?: string | null }): Promise<UniRow | null> {
  // Every column: a database without the newest one (giveaway_opened_at) still answers.
  const cols = "*";
  if (by.id) {
    const { data } = await db.from("universities").select(cols).eq("id", by.id).maybeSingle();
    return data as UniRow | null;
  }
  const name = (by.name ?? "").trim();
  if (!name) return null;
  const { data } = await db.from("universities").select(cols).or(`name.ilike.%${name.replace(/[%,()]/g, "")}%,short_name.ilike.%${name.replace(/[%,()]/g, "")}%`).limit(1);
  return ((data ?? [])[0] as UniRow | undefined) ?? null;
}

/** Everything a student could ask about this uni's trip and giveaway, worked out the way the pages work it out. */
export async function uniView(store: TripStore, uni: UniRow, siteBase: string, forAmbassador: boolean, now = new Date()) {
  const site = siteBase.replace(/\/$/, "");
  const short = shortUniName(uni);
  // A creator ambassador (Amber): not at a uni, bringing their own mates and followers (creators.ts).
  const creator = creatorFor(uni.slug);

  const draws = nextDraws(now);
  const giveaway = uni.slug && uni.giveaway_live
    ? {
        live: true,
        link: `${site}/win/${uni.slug}`,
        prizes: { monthly: monthlyPrize(), termly: TERMLY_PRIZE },
        next_draws: { monthly: draws.monthDate, termly: `${draws.termDate} (${draws.termLabel})` },
        how_to_enter: "Free. First name, a WhatsApp number (UK, or any country with its code) and an email, on the uni's giveaway page. Instagram handle is optional, but they need it for the follow and story entries. One entry counts in both draws.",
        entries_today: { getting_in: entryValue("entered", now, uni.giveaway_opened_at), each_mate_on_their_link: referralValue(now, uni.giveaway_opened_at), following_on_instagram: entryValue("follow", now, uni.giveaway_opened_at), sharing_the_post_of_the_week: entryValue("story", now, uni.giveaway_opened_at) },
        ...(doubleWeek(uni.giveaway_opened_at, now) && !inLaunchWeek(now)
          ? { double_week: `Their giveaway's double week (its first week open): every entry counts double until ${doubleWeek(uni.giveaway_opened_at, now)!.label}. Tell them to push their link hard until then.` }
          : {}),
        launch_week: `1 to 7 November 2026: every entry is doubled, and entries earned then keep their doubled value. From 8 November: +${ENTRY_VALUES.entered} to get in, +${ENTRY_VALUES.referral} a mate, +${ENTRY_VALUES.follow} to follow, +${ENTRY_VALUES.story} to share the post.`,
        rules: creatorFor(uni.slug)
          ? "Anyone 18+ can enter: it's a creator's own giveaway, not a uni's. One entry per person. Free to enter, no purchase necessary. Instagram isn't involved in the promotion."
          : "18+ and a current student at a participating uni (international students welcome). One entry per person. Free to enter, no purchase necessary. Instagram isn't involved in the promotion.",
        prize_with_a_friend: "Only the first monthly draw (30 November 2026) lets the winner bring a friend, who also gets 7 free nights within the same 12 months. Later monthly prizes and the termly free trip are for the winner only.",
      }
    : { live: false, note: `${short}'s giveaway isn't open yet. Don't share a link; say it's coming and Ewan will announce it.` };

  const row = await store.tripUniById(uni.id);
  if (!row || !uni.slug || !tripReady(row)) {
    return { university: uni.name, short, ...(creator ? { creator: `${creator.name} is a creator, not at a uni: they're bringing their own mates and followers on their trip while making content. Never call it a uni trip or say "students"; write their posts in their own voice ("my trip", "come with me"). Anyone 18+ can enter their giveaway.` } : {}), giveaway, trip: { live: false, note: `${short}'s uni trip isn't on sale yet: route, dates and price are TBC. Never quote any of them; build hype, collect interest and hand to Ewan.` } };
  }

  const page = await tripPage(store, uni.slug, {}, now);
  if (!page.trip || !page.spots || !page.weekly) return { university: uni.name, short, ...(creator ? { creator: `${creator.name} is a creator, not at a uni: they're bringing their own mates and followers on their trip while making content. Never call it a uni trip or say "students"; write their posts in their own voice ("my trip", "come with me"). Anyone 18+ can enter their giveaway.` } : {}), giveaway, trip: { live: false, note: "Trip details couldn't be read just now. Hand to Ewan." } };
  const t = page.trip;
  const departs = new Date(`${t.departs}T00:00:00Z`);
  const returns = row.return_date ? new Date(`${row.return_date}T00:00:00Z`) : null;
  const finalDate = finalBalanceDate(departs);
  const balance = t.price_pence - DEPOSIT_PENCE;
  const monthly = buildSchedule(balance, "monthly", now, finalDate);
  const it = itineraryFor({ destination: t.destination, itinerary_key: t.itinerary_key });

  return {
    university: uni.name,
    short,
    ...(creator ? { creator: `${creator.name} is a creator, not at a uni: they're bringing their own mates and followers on their trip while making content. Never call it a uni trip or say "students"; write their posts in their own voice ("my trip", "come with me"). Anyone 18+ can enter their giveaway.` } : {}),
    giveaway,
    trip: {
      live: true,
      currency: "GBP (pounds, not dollars)",
      destination: t.destination,
      route: t.route.join(" → "),
      days: t.days,
      // The same rule as the ALL IN trip of the same country: the ambassador sells it in DMs and group chats, not posts.
      ...(PRIVATE_SALE.has(t.destination)
        ? {
            private_sale_only: true,
            private_note:
              "Mad Monkey can't advertise this country yet. They share their trip in DMs, WhatsApp and group chats, with people who ask. Never write a public post, caption, story or bio line for it, and don't offer the Story Studio or Marketing designs for it.",
          }
        : {}),
      how_the_trip_works_video: tripVideoFor(t)
        ? "Ready: on Ready to post (Post), under How the trip works, as an Instagram story or for TikTok and Reels, with their uni's name in. No dates in it."
        : "Not made yet: tell them Ewan can get theirs made, and it appears on Ready to post (Post) under How the trip works.",
      trip_carousels: tripCarouselsFor(t)
        ? `Ready: on Ready to post (Post), under This week's trip post. Five Instagram carousels that sell the trip (Why this trip, The adventure side, The nightlife, The plan, How it works), a new one every Monday; this week's is "${carouselOfTheWeek(now).title}". Save all the slides, copy the caption (their uni and trip link are in it), post as a carousel. Any of the five can be posted any week.`
        : "Not made yet: tell them Ewan can get theirs made, and they appear on Ready to post (Post) under This week's trip post.",
      trip_reels: tripReelsFor(t)
        ? "Ready: on Ready to post (Post), under Trip reels. Two 15-second reels for Instagram Reels and TikTok, The nightlife and The adventure side, with no sound so they add a trending one, and a caption with their uni and trip link. Good to post between the weekly carousels."
        : "Not made yet: tell them Ewan can get theirs made, and they appear on Ready to post (Post) under Trip reels.",
      info_pack: tripPackFor(t)
        ? "Ready: on Ready to post (Post), under Trip info pack. A PDF of the whole trip (every day, what's in, booking and refunds, a page for parents, their name and a QR code on the back) with a message to copy. No dates or weekly price in it."
        : "Not made yet: tell them Ewan can get theirs made, and it appears on Ready to post (Post) under Trip info pack.",
      bring_everyone_stories: bringEveryoneFor(t)
        ? "Ready: on Ready to post (Post), under Bring everyone. Three stories with their uni, route and price on (Bring your friends, Bring your flatmates, Bring everyone), each with a caption. No dates on them."
        : "Not made yet: tell them Ewan can get theirs made, and they appear on Ready to post (Post) under Bring everyone.",
      campus_poster: tripPosterFor(t)
        ? "Ready: on Ready to post (Post), under Campus poster. An A4 PDF (prints at A3 too) with their uni, the route, the price and a QR code to their trip page. They print it and put it up around campus; worth checking the SU's poster rules first. Not the giveaway poster, which is on the Giveaway tab."
        : "Not made yet: tell them Ewan can get theirs made, and it appears on Ready to post (Post) under Campus poster. The giveaway poster on the Giveaway tab is ready now.",
      // The My trip tab's fun facts: one a week, and one per stop. Good for captions and DMs.
      fun_facts: funFactsFor(t.destination, it ? it.stops.map((x) => x.name) : t.route),
      departs: longDate(departs),
      returns: returns ? longDate(returns) : null,
      price: gbp(t.price_pence),
      flights_included: t.flights_included,
      deposit: `${gbp(DEPOSIT_PENCE)} holds a spot; a spot is only theirs once the deposit clears`,
      plans: {
        weekly: `${page.weekly.label} a week for ${page.weekly.weeks} weeks after the deposit`,
        monthly: `${gbp(Math.max(...monthly.map((p) => p.amountPence)), { exact: true })} a month for ${monthly.length} month${monthly.length === 1 ? "" : "s"} after the deposit`,
        full: `${gbp(t.price_pence)} in one go`,
        everything_paid_by: longDate(finalDate),
        note: "Instalment amounts are worked out from today and rise as departure gets closer. Quote them as 'from today' figures.",
      },
      // "taken" includes the place held for the trip ambassador, so the page shows someone already on board.
      // "sold_to_students" is what students have actually paid deposits for: use it for "how many have booked".
      spots: {
        left: page.spots.remaining,
        of: page.spots.tiles,
        taken: page.spots.booked,
        sold_to_students: page.spots.sold,
        held_for_trip_ambassador: Math.max(0, page.spots.booked - page.spots.sold),
        extra_spots_released: page.spots.released,
        note: "Quote 'left' as it is. For how many people have booked, use sold_to_students: the held place is the trip ambassador's, not a booking.",
      },
      refunds: "The £50 deposit is non-refundable. Payments towards the balance are fully refundable until the student has paid 35% of their trip price (the deposit counts towards the 35%), and never within 30 days of departure. Once they have paid 35%, nothing they have paid is refundable. If Mad Monkey cancels the trip, a full refund. Instead of cancelling, a spot can be transferred to someone else for free up to the day before departure. Actually cancelling, transferring or changing a booking always goes to Ewan.",
      mates: {
        friend_discount: `${gbp(FRIEND_DISCOUNT_PENCE)} off for every mate who books on someone's link`,
        ladder_for_the_booker: LADDER.map((r) => `${r.mates} mate${r.mates === 1 ? "" : "s"} book: ${r.you}`),
        top_prize: "Whoever brings the most mates at the uni gets their trip free.",
        free_at_ten: "At 10 mates the booker's balance is waived and their £50 deposit is refunded after the final balance date, as long as those bookings still stand.",
        the_pitch: "They're doing Southeast Asia this summer anyway: get the whole group chat (six to ten mates) on the trip and start it together.",
      },
      after_the_trip: `Everyone on the trip gets ${afterTripLine()}, subject to availability. Mad Monkey sends the code before they fly.`,
      trip_page: `${site}/trip/${uni.slug}`,
      ...(it
        ? {
            pitch: it.pitch,
            vibe: it.vibe,
            physical: it.physical,
            stops: it.stops.map((s) => `${s.name} (${s.nights} night${s.nights === 1 ? "" : "s"})`),
            highlights: it.highlights.map((h) => h.name),
            included: it.included,
            not_included: it.notIncluded,
            day_by_day: it.days.map((d) => `Day ${d.day}, ${d.place}: ${d.line}${d.included?.length ? ` (included: ${d.included.join(", ")})` : ""}`),
          }
        : { itinerary: "The day-by-day plan isn't published yet. Describe only the route and inclusions above." }),
      ...(forAmbassador
        ? {
            // No dollar figure: the commission on a booking is shared with Ewan, so "$50 a booking" would be wrong (Ewan, 24 Oct 2026).
            ambassador_only: `Every booking at this uni earns the trip ambassador a share of the commission, as set out in their agreement. Never quote a dollar figure per booking, and never put commission in a DRAFT REPLY: their Earnings tab shows what they've earned. Commission is paid by bank transfer once a booking can't be refunded, which is 30 days before departure (${longDate(payableFrom(row.departure_date!))} for this trip). They travel free once ${AMBASSADOR_FREE_AT} spots have been sold to students: ${page.spots.sold} of ${AMBASSADOR_FREE_AT} sold so far.`,
          }
        : {}),
    },
  };
}
