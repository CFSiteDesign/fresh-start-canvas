// The words the portal puts in an ambassador's mouth: the trip for a group chat, the trip for a parent, and the
// messages to say hi to someone who entered their giveaway. Pure functions of the live trip, so they're tested
// (portal.test.ts) and never state anything the trip data doesn't.

import type { MyUni } from "@/components/portal/useMyUni";
import { includedLine } from "@/lib/parents";
import {
  DEPOSIT_PENCE,
  PRIVATE_SALE,
  gbp,
  itineraryFor,
  longDate,
  tripBasics,
  type PublicTrip,
  type Spots,
  type UniTrip,
  type weeklyPrice,
} from "@/lib/student/shared";

/** One person who entered the giveaway, as the portal sees them: first name and Instagram only. */
export type SignUp = {
  name: string | null;
  instagram?: string | null;
  at: string;
  source: string | null;
  booked: boolean;
};

/** The trip as the portal reads it: what it is, its spots and its weekly price. The trip function's page carries more
 *  (who's booked this week, the leader, a visitor's own booking), but the portal never shows those, which is what lets
 *  quickTripPage stand in for it. */
export type TripPage = {
  trip: PublicTrip | null;
  spots?: Spots | undefined;
  weekly?: ReturnType<typeof weeklyPrice> | undefined;
};

/** The trip page worked out here, from the uni's own row and its paid bookings: tripBasics (trip.ts), the rules the
 *  trip function runs, tested to give the same answer. The function takes a few seconds; this is instant, so the
 *  portal shows the trip straight away and swaps in the function's page when it lands. Undefined until both are
 *  known, or if the row is missing the trip's columns. */
export function quickTripPage(
  uni: MyUni | null | undefined,
  paid: number | undefined,
  now = new Date(),
): TripPage | undefined {
  if (!uni || typeof paid !== "number") return undefined;
  const u = uni as Partial<UniTrip>;
  if (
    typeof u.trip_live !== "boolean" ||
    typeof u.soft_cap !== "number" ||
    typeof u.hard_cap !== "number" ||
    typeof u.hard_cap_released !== "boolean"
  )
    return undefined;
  return tripBasics(u as UniTrip, paid, now);
}

/** A trip sold in private chats only (Thailand for now, desk.ts PRIVATE_SALE): Mad Monkey can't advertise it, so the
 *  portal never offers to share it, post it or pitch it to sign-ups. They talk about it when someone asks. */
export function isPrivateSale(page: TripPage | undefined) {
  return !!page?.trip && PRIVATE_SALE.has(page.trip.destination);
}

/** The trip in words, for a group chat or a story: real price, real dates, real spots. Null for a private-sale trip. */
export function tripPitch(page: TripPage | undefined, origin: string) {
  const trip = page?.trip;
  if (!trip || !page.weekly || isPrivateSale(page)) return null;
  const url = `${origin}/trip/${trip.slug}`;
  const when = longDate(new Date(`${trip.departs}T00:00:00Z`));
  const n = page.spots?.remaining;
  const left = n ? ` Only ${n} ${n === 1 ? "spot" : "spots"} left.` : "";
  if (trip.creator)
    return {
      url,
      text: `I'm taking a crew to ${trip.destination} 🌴 ${trip.days} days (${trip.route.join(" → ")}), from ${when}. ${gbp(DEPOSIT_PENCE)} holds your spot and the rest is ${page.weekly.hook}.${left} Come with me: ${url}`,
    };
  return {
    url,
    text: `${trip.short}'s end-of-year trip is on sale 🌴 ${trip.days} days in ${trip.destination} (${trip.route.join(" → ")}), from ${when}. ${gbp(DEPOSIT_PENCE)} holds your spot and the rest is ${page.weekly.hook}.${left} ${url}`,
  };
}

/** The trip for a parent: written as the student, about what's organised and how it's paid. Only what the trip
 *  page itself says: what's included comes from the itinerary, the money from the live price. */
export function parentPitch(page: TripPage | undefined, origin: string) {
  const trip = page?.trip;
  if (!trip || !page.weekly || isPrivateSale(page)) return null;
  const url = `${origin}/trip/${trip.slug}`;
  const when = longDate(new Date(`${trip.departs}T00:00:00Z`));
  const it = itineraryFor({ destination: trip.destination, itinerary_key: trip.itinerary_key });
  const whose = trip.creator
    ? `a Mad Monkey trip with ${trip.creator}`
    : `${trip.short}'s end-of-year trip with Mad Monkey`;
  const included = includedLine(it?.included ?? []);
  return {
    url,
    text: `Hi! This is the trip I'd love to do: ${whose}, ${trip.days} days in ${trip.destination} from ${when}.${included ? ` ${included}` : ""} ${gbp(DEPOSIT_PENCE)} holds my place and the rest is ${page.weekly.hook}, all paid off before we go. Everything's here: ${url}`,
  };
}

/** The three ways to say hi to someone who entered the giveaway. First name and trip facts only. */
export function hiMessages(p: {
  name: string;
  uniShort: string;
  creator: string | null;
  page: TripPage | undefined;
  origin: string;
}) {
  const first = (p.name || "").trim().split(/\s+/)[0] || "there";
  // A private-sale trip isn't pitched to anyone who hasn't asked: just a hello.
  const trip = isPrivateSale(p.page) ? null : p.page?.trip;
  const weekly = p.page?.weekly?.hook;
  const url = trip ? `${p.origin}/trip/${trip.slug}` : null;
  const left = p.page?.spots?.remaining;
  const where = trip ? trip.destination : "Southeast Asia";
  const month = trip
    ? new Date(`${trip.departs}T00:00:00Z`).toLocaleDateString("en-GB", {
        month: "long",
        timeZone: "UTC",
      })
    : null;
  const whose = p.creator ? "my" : `${p.uniShort}'s`;
  const out: { key: string; label: string; text: string }[] = [
    {
      key: "hi",
      label: "Friendly hello",
      text: `Hey ${first}! Thanks for entering the giveaway 🙌 fingers crossed for the draw!${trip ? ` Have you seen ${whose} trip to ${where}${month ? ` in ${month}` : ""}? ${trip.days} days, and ${gbp(DEPOSIT_PENCE)} holds a spot.` : ""} Any questions, just ask 😊`,
    },
  ];
  if (trip && weekly && url)
    out.push({
      key: "pitch",
      label: "The trip, with the price",
      text: `Hey ${first}! You're in the draw 🤞 Quick one: ${p.creator ? `I'm taking a crew to ${where}` : `${p.uniShort}'s end-of-year trip is going to ${where}`}${month ? ` in ${month}` : ""}, ${trip.days} days (${trip.route.join(" → ")}). ${gbp(DEPOSIT_PENCE)} holds your spot, then it's ${weekly}. Fancy it? ${url}`,
    });
  // Only while there are spots to go for: never "only 0 left".
  if (trip && url && typeof left === "number" && left > 0)
    out.push({
      key: "nudge",
      label: "Spots are going",
      text: `Hey ${first}, only ${left} ${left === 1 ? "spot" : "spots"} left on the ${where} trip now 👀 Want ${left === 1 ? "it" : "one"}? ${gbp(DEPOSIT_PENCE)} holds it: ${url}`,
    });
  return out;
}

/** Who's who in the "messaged" list: the portal never sees an id, so their first name and when they signed up. */
export function signUpKey(s: SignUp) {
  return `${(s.name ?? "").toLowerCase()}|${s.at}`;
}

/** Said hi 3 to 30 days ago, not checked in since, not booked, and on Instagram: time for the one friendly check-in. */
export function checkInDue(
  s: SignUp,
  messaged: Record<string, number>,
  checkedIn: Record<string, number>,
  now = Date.now(),
) {
  const k = signUpKey(s);
  const t = messaged[k];
  return (
    !!t &&
    !checkedIn[k] &&
    !s.booked &&
    !!s.instagram &&
    now - t >= 3 * 86_400_000 &&
    now - t < 30 * 86_400_000
  );
}
