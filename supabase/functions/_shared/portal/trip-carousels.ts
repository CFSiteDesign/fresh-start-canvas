// The trip carousels on the Marketing tab: five per trip, one a week, the same for every uni going to the same place.
// The slides are in public/ambassador/carousels/<trip>/<id>-<n>.jpg, made by docs/student-sites/carousels. They carry
// the trip's days and price, so they only show while the live trip still matches them (madeFacts); no uni names,
// dates or weekly prices on them. The caption is filled in with the uni and its trip link. Shared with the Concierge.
// A creator (creators.ts: Amber, who isn't at a uni) gets the same carousels made without the uni wording, in
// <trip>-creator/, and captions in their own voice: "my Cambodia trip" where a uni's say "Exeter's Cambodia trip".

import { creatorFor } from "../student/creators.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "../student/money.ts";
import { madeFacts, type LiveTrip } from "./trip-videos.ts";

export type CarouselId = "why" | "adventure" | "nightlife" | "route" | "how";

/** In the order they come round, one a week. */
export const CAROUSELS: { id: CarouselId; title: string; blurb: string }[] = [
  { id: "why", title: "Why this trip", blurb: "5 reasons it's THE trip" },
  { id: "adventure", title: "The adventure side", blurb: "Not just a party trip" },
  { id: "nightlife", title: "The nightlife", blurb: "What the nights look like" },
  { id: "route", title: "The plan", blurb: "Stop by stop, and what's included" },
  { id: "how", title: "How it works", blurb: "£50, weekly payments, mates" },
];

/** The first week of the rotation: Monday 9 November 2026 was "Why this trip". */
const FIRST_WEEK = Date.UTC(2026, 10, 9);
const WEEK = 7 * 86_400_000;

/** This week's carousel. It changes every Monday. */
export function carouselOfTheWeek(now = new Date()) {
  const n = Math.floor((now.getTime() - FIRST_WEEK) / WEEK);
  return CAROUSELS[((n % CAROUSELS.length) + CAROUSELS.length) % CAROUSELS.length]!;
}

type Set = { slides: Record<CarouselId, number>; captions: Record<CarouselId, string> };

// {short}'s: the uni's ("Exeter's"), or "my" for a creator. {url}: their trip link. {price} and {days} from the live trip.
export const TRIP_CAROUSELS: Record<string, Set> = {
  Indonesia: {
    slides: { why: 7, adventure: 7, nightlife: 7, route: 7, how: 6 },
    captions: {
      why: "5 reasons {short}'s Indonesia trip is THE uni trip 🌴 {days} days, 4 islands, and everything's booked for you: beds, boats, transfers, parties and activities. {deposit} holds your spot, the rest you pay weekly. Flights not included.",
      adventure: "Not just a party trip 👀 A sunrise volcano hike, manta rays, island hopping round Nusa Penida and three days of surf camp in Lombok. All on {short}'s Indonesia trip.",
      nightlife: "What the nights look like in Indonesia 🌙 The Mad Monkey boat party, a foam party with a live DJ, karaoke and family dinners with the whole crew. All on {short}'s trip, {days} days.",
      route: "The plan for {short}'s Indonesia trip 🗺️ Uluwatu → Nusa Lembongan → Gili T → Kuta Lombok. {days} days, beds, boats and activities all in, {price}. Flights not included.",
      how: "How to get on {short}'s Indonesia trip: {deposit} holds your spot, pay the rest weekly, and every mate who books on your link gets {mate} off. Whoever brings the most goes free 🏆",
    },
  },
  Cambodia: {
    slides: { why: 7, adventure: 7, nightlife: 7, route: 8, how: 6 },
    captions: {
      why: "5 reasons {short}'s Cambodia trip is THE uni trip 🇰🇭 {days} days, city to islands, and everything's booked for you: beds, buses, ferries, parties and activities. {deposit} holds your spot, the rest you pay weekly. Flights not included.",
      adventure: "Not just a party trip 👀 Angkor Wat at sunrise, a floating village, kayaks on Koh Rong and an e-bike loop round Koh Sdach. All on {short}'s Cambodia trip.",
      nightlife: "What the nights look like in Cambodia 🌙 The Siem Reap pub crawl, the Koh Rong boat party, Nestival till sunrise (ticket included) and beach fireshows. All on {short}'s trip, {days} days.",
      route: "The plan for {short}'s Cambodia trip 🗺️ Phnom Penh → Siem Reap → Koh Rong → Koh Sdach. {days} days, beds, transport and activities all in, {price}. Flights not included.",
      how: "How to get on {short}'s Cambodia trip: {deposit} holds your spot, pay the rest weekly, and every mate who books on your link gets {mate} off. Whoever brings the most goes free 🏆",
    },
  },
  Vietnam: {
    slides: { why: 7, adventure: 7, nightlife: 7, route: 8, how: 6 },
    captions: {
      why: "5 reasons {short}'s Vietnam trip is THE uni trip 🇻🇳 {days} days, Hanoi to Hoi An, and everything's booked for you: beds, boats, buses, parties and activities. {deposit} holds your spot, the rest you pay weekly. Flights not included.",
      adventure: "Not just a party trip 👀 Four days riding the Ha Giang Loop, the Ma Pi Leng Pass, kayaking on Lan Ha Bay, Ninh Binh by boat and basket boats in Hoi An. All on {short}'s Vietnam trip.",
      nightlife: "What the nights look like in Vietnam 🌙 A sunset boat party on Lan Ha Bay, the White Party in Hanoi, homestay dinners in the mountains and the Sunset Pool Party in Hoi An. All on {short}'s trip, {days} days.",
      route: "The plan for {short}'s Vietnam trip 🗺️ Hanoi → Lan Ha Bay → Ha Giang → Ninh Binh → Hoi An. {days} days, beds, transport and activities all in, {price}. Flights not included.",
      how: "How to get on {short}'s Vietnam trip: {deposit} holds your spot, pay the rest weekly, and every mate who books on your link gets {mate} off. Whoever brings the most goes free 🏆",
    },
  },
};

/** Whose trip a caption says: the uni's ("Exeter's Cambodia trip"), or "my Cambodia trip" for a creator posting their own. */
function whose(text: string, short: string, creator: boolean) {
  return (creator ? text.replaceAll("{short}'s", "my").replaceAll("THE uni trip", "THE trip") : text).replaceAll("{short}", short);
}

/** A live trip's carousels, or null if its destination has none or the trip has changed since they were made. */
export function tripCarouselsFor(t: LiveTrip) {
  const set = TRIP_CAROUSELS[t.destination];
  if (!set || !madeFacts(t.destination, t)) return null;
  const creator = !!creatorFor(t.slug);
  const dir = `/ambassador/carousels/${t.destination.toLowerCase()}${creator ? "-creator" : ""}`;
  return {
    destination: t.destination,
    slides: (id: CarouselId) => Array.from({ length: set.slides[id] }, (_, i) => `${dir}/${id}-${i + 1}.jpg`),
    caption: (id: CarouselId, short: string, url: string) =>
      `${whose(set.captions[id], short, creator)
        .replaceAll("{days}", String(t.days))
        .replaceAll("{price}", gbp(t.price_pence))
        .replaceAll("{deposit}", gbp(DEPOSIT_PENCE))
        .replaceAll("{mate}", gbp(FRIEND_DISCOUNT_PENCE))}\nBook: ${url}\n#ad @madmonkeyhostels ambassador`,
  };
}

// The trip reels, next to the carousels: a nightlife reel and an adventure reel for each trip, about 15 silent seconds
// (they add a sound in the app), in public/ambassador/reels/<trip>-<kind>.mp4, made by docs/student-sites/library/reels.mjs.
// The end card has the trip's days and price, so they follow the same rule as the carousels.

export type ReelKind = "nightlife" | "adventure";

export const REELS: { kind: ReelKind; title: string; caption: string }[] = [
  {
    kind: "nightlife",
    title: "The nightlife",
    caption: "What the nights look like on {short}'s {destination} trip 🌙 {days} days, {price} all in, and {deposit} holds your spot. Flights not included.",
  },
  {
    kind: "adventure",
    title: "The adventure side",
    caption: "Not just a party trip 👀 {days} days on {short}'s {destination} trip, {price} all in, and {deposit} holds your spot. Flights not included.",
  },
];

/** The destinations with reels. */
export const TRIP_REELS = new Set(["Indonesia", "Cambodia", "Vietnam"]);

/** A live trip's reels, or null if its destination has none or the trip has changed since they were made. */
export function tripReelsFor(t: LiveTrip) {
  if (!TRIP_REELS.has(t.destination) || !madeFacts(t.destination, t)) return null;
  const creator = !!creatorFor(t.slug);
  const base = `/ambassador/reels/${t.destination.toLowerCase()}${creator ? "-creator" : ""}`;
  return {
    file: (kind: ReelKind) => `${base}-${kind}.mp4`,
    poster: (kind: ReelKind) => `${base}-${kind}.jpg`,
    caption: (kind: ReelKind, short: string, url: string) =>
      `${whose(REELS.find((r) => r.kind === kind)!.caption, short, creator)
        .replaceAll("{destination}", t.destination)
        .replaceAll("{days}", String(t.days))
        .replaceAll("{price}", gbp(t.price_pence))
        .replaceAll("{deposit}", gbp(DEPOSIT_PENCE))}\nBook: ${url}\n#ad @madmonkeyhostels ambassador`,
  };
}
