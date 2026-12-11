// "Bring everyone" on the Marketing tab: three ready-made stories for an ambassador's uni trip, in the launch week
// graphics' look. Bring your friends (£15 off every mate), Bring your flatmates (the mates ladder) and Bring everyone
// (the route and the price). The files are in public/ambassador/uni-trip, one set per uni; how they're made is in
// docs/student-sites/library/bring-everyone.py. Shared with the Concierge, so it can point an ambassador at theirs.
//
// The uni, trip, route, price, ladder and discounts are burned into the pictures, so a set only shows while the trip
// still says the same thing (madeFacts in trip-videos.ts). The ladder and discounts are checked by the tests.

import { PRIVATE_SALE } from "../student/desk.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "../student/money.ts";
import { type LiveTrip, madeFacts, TRIPS } from "./trip-videos.ts";

/** The unis with a set, by link name, and the trip it was made for. */
export const BRING_EVERYONE: Record<string, keyof typeof TRIPS> = {
  exeter: "Cambodia",
  "ambers-crew": "Cambodia",
  liverpool: "Indonesia",
  loughborough: "Indonesia",
  queens: "Thailand",
  nottingham: "Vietnam",
};

/** What the flatmates story was made from. The tests fail if the live ladder or discounts move. */
export const BAKED_LADDER = [
  "Free-flow drinks voucher on arrival night",
  "10% off food and drink all trip",
  "£30 off your trip",
  "£60 off your trip",
  "£100 off your trip",
  "Your trip free",
];
export const BAKED_FRIEND_DISCOUNT_PENCE = 1500;
export const BAKED_DEPOSIT_PENCE = 5000;

export const BRING_EVERYONE_STORIES = [
  { id: "friends", label: "Bring your friends", what: "£15 off every mate" },
  { id: "flatmates", label: "Bring your flatmates", what: "The mates ladder" },
  { id: "everyone", label: "Bring everyone", what: "The route and the price" },
] as const;
export type BringEveryoneId = (typeof BRING_EVERYONE_STORIES)[number]["id"];

/** The set for a live trip, or null if it has none yet, the trip has changed since it was made, or it's private sale. */
export function bringEveryoneFor(t: LiveTrip) {
  if (PRIVATE_SALE.has(t.destination)) return null;
  const facts = madeFacts(BRING_EVERYONE[t.slug], t);
  if (!facts) return null;
  return {
    flag: facts.flag,
    stories: BRING_EVERYONE_STORIES.map((s) => ({ ...s, file: `/ambassador/uni-trip/${t.slug}-${s.id}.jpg` })),
  };
}

/** A caption to post with each one. The weekly price climbs as departure nears, so it's only ever here. */
export function bringEveryoneCaption(
  id: BringEveryoneId,
  t: LiveTrip & { short: string; weeklyHook: string; url: string },
  flag: string,
) {
  const hold = `${gbp(DEPOSIT_PENCE)} holds your spot, the rest is ${t.weeklyHook}`;
  const route = t.route.join(" → ");
  const body = {
    friends: `${t.short} is going to ${t.destination} ${flag} Bring your friends: every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off. ${t.days} days, ${route}. ${hold}. Flights not included.`,
    flatmates: `Bring your flatmates to ${t.destination} ${flag} The more of you that book, the more you get: free-flow drinks on arrival night, 10% off food and drink, then £30, £60 and £100 off your trip, and bring 10 and your trip's free. Most mates at ${t.short} goes free too 🏆`,
    everyone: `Bring everyone 🙌 ${t.short}'s ${t.destination} trip ${flag} ${t.days} days, ${route}. ${gbp(t.price_pence)} all in on the ground, flights not. ${hold}.`,
  }[id];
  return `${body} ${t.url}\n#ad @madmonkeyhostels ambassador`;
}
