// "How the trip works" on the Marketing tab: a 24-second video that explains an ambassador's uni trip and how booking
// works, with their uni's name in. The files are in public/ambassador/trip, one set per uni; how they're made is in
// docs/student-sites/library. Shared with the Concierge, so it can point an ambassador at theirs.
//
// The words are burned into the picture, so a video only shows while the trip still says the same thing: change a
// trip's days, route or price on the desk and its video goes away until it's remade. No dates in the videos, on purpose.

import { PRIVATE_SALE } from "../student/desk.ts";
import { DEPOSIT_PENCE, gbp } from "../student/money.ts";

type Facts = { days: number; price_pence: number; route: string[]; flag: string };

/** Each trip as the videos and the Bring everyone stories (bring-everyone.ts) say it. */
export const TRIPS: Record<string, Facts> = {
  Cambodia: { days: 14, price_pence: 36500, route: ["Phnom Penh", "Siem Reap", "Koh Rong", "Koh Sdach"], flag: "🇰🇭" },
  Indonesia: { days: 12, price_pence: 39500, route: ["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"], flag: "🇮🇩" },
  Thailand: { days: 11, price_pence: 55000, route: ["Bangkok", "Chiang Mai", "Pai"], flag: "🇹🇭" },
  Vietnam: { days: 14, price_pence: 49500, route: ["Hanoi", "Lan Ha Bay", "Ha Giang", "Ninh Binh", "Hoi An"], flag: "🇻🇳" },
};

/** The unis with a video, by link name, and the trip it explains. */
export const TRIP_VIDEOS: Record<string, keyof typeof TRIPS> = {
  exeter: "Cambodia",
  liverpool: "Indonesia",
  loughborough: "Indonesia",
  nottingham: "Vietnam",
};

export type LiveTrip = {
  slug: string;
  destination: string;
  days: number;
  price_pence: number;
  route: string[];
  flights_included: boolean;
};

export type TripVideoKind = "story" | "bio";

/** The facts a file was made with, while the live trip still says the same thing; otherwise null. */
export function madeFacts(made: string | undefined, t: LiveTrip) {
  const facts = made ? TRIPS[made] : undefined;
  const same =
    !!facts &&
    made === t.destination &&
    facts.days === t.days &&
    facts.price_pence === t.price_pence &&
    facts.route.join("|") === t.route.join("|") &&
    !t.flights_included;
  return same ? facts : null;
}

/** The video set for a live trip, or null if it has none yet or the trip has changed since it was made. */
export function tripVideoFor(t: LiveTrip) {
  const facts = madeFacts(TRIP_VIDEOS[t.slug], t);
  if (!facts) return null;
  const file = (kind: TripVideoKind) => `/ambassador/trip/${t.slug}-${kind}.mp4`;
  const poster = (kind: TripVideoKind) => `/ambassador/trip/${t.slug}-${kind}.jpg`;
  return { file, poster, flag: facts.flag };
}

/** The unis with a trip plan PDF (public/plans, made by docs/student-sites/plans), by link name, and its trip. */
export const TRIP_PLANS: Record<string, keyof typeof TRIPS> = {
  exeter: "Cambodia",
  liverpool: "Indonesia",
  loughborough: "Indonesia",
  nottingham: "Vietnam",
};

/** A live trip's plan PDF, linked from the giveaway welcome; null if it has none or the trip has changed since. */
export function tripPlanFor(t: LiveTrip) {
  return madeFacts(TRIP_PLANS[t.slug], t) ? `/plans/${t.slug}.pdf` : null;
}

/** The unis with an info pack (public/packs, made by docs/student-sites/packs), by link name, and its trip. No dates
 *  in them, so a date change doesn't touch them; a change to the trip's price, days or route does. */
export const TRIP_PACKS: Record<string, keyof typeof TRIPS> = {
  exeter: "Cambodia",
  "ambers-crew": "Cambodia",
  liverpool: "Indonesia",
  loughborough: "Indonesia",
  nottingham: "Vietnam",
};

/** A live trip's info pack, for the Marketing tab and the email to sign-ups; null if it has none or the trip has changed since. */
export function tripPackFor(t: LiveTrip) {
  return madeFacts(TRIP_PACKS[t.slug], t) ? `/packs/${t.slug}.pdf` : null;
}

/** The unis with a campus poster (public/posters, made by docs/student-sites/library/posters), by link name, its trip
 *  and the month it prints ("June 2027"), so moving the trip to another month takes it down as well. */
export const TRIP_POSTERS: Record<string, { trip: keyof typeof TRIPS; month: string }> = {
  liverpool: { trip: "Indonesia", month: "2027-06" },
};

/** A live trip's campus poster, for the Marketing tab; null if it has none, it's private sale (a poster is public),
 *  or the trip has changed since it was printed. */
export function tripPosterFor(t: LiveTrip & { departs?: string | null }) {
  const p = TRIP_POSTERS[t.slug];
  if (!p || PRIVATE_SALE.has(t.destination) || (t.departs && !t.departs.startsWith(p.month))) return null;
  return madeFacts(p.trip, t) ? { pdf: `/posters/${t.slug}.pdf`, preview: `/posters/${t.slug}.jpg` } : null;
}

/** The caption for TikTok and Reels. The weekly price climbs as departure nears, so it's only ever here. */
export function tripVideoCaption(t: LiveTrip & { short: string; weeklyHook: string }, flag: string) {
  return `${t.short} is going to ${t.destination} ${flag} ${t.days} days, ${t.route.length} stops, zero planning. ${gbp(DEPOSIT_PENCE)} holds your spot, the rest is ${t.weeklyHook}. Flights not included. Link in my bio.\n#ad @madmonkeyhostels ambassador`;
}
