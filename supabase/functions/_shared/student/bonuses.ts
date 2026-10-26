// The ambassador bonus ladder (Ewan and Callum, 26 Oct 2026). Still commission only: every bonus comes out of real
// sales. A "spot" is a student booked on the ambassador's uni trip (a paid deposit): the same count the portal calls
// spots sold and the League calls deposits. Shared by the portal, the desk and the Concierge, so they can't disagree.
// Whether the bonuses add up (40 spots = $250 + $500 + $1,000) isn't decided yet: nothing here adds them together.

import { AMBASSADOR_FREE_AT } from "./spots.ts";

export type Milestone = { spots: number; reward: string; short: string };

/** The ladder, lowest first. */
export const BONUS_LADDER: Milestone[] = [
  { spots: AMBASSADOR_FREE_AT, reward: "a free uni trip", short: "Free trip" },
  { spots: 20, reward: "a $250 bonus", short: "$250" },
  { spots: 30, reward: "a $500 bonus", short: "$500" },
  { spots: 40, reward: "a $1,000 bonus", short: "$1,000" },
];

/** The first ambassador to sell this many spots gets an extra bonus. */
export const RACE = { spots: 20, prize: "$500", reward: "an extra $500" } as const;

/** A free night at any Mad Monkey for every person they bring on the trip: 21 booked = 21 nights. */
export const NIGHTS_PER_SPOT = 1;

export const PERKS = {
  nights: "A free night at any Mad Monkey for every person they bring on the trip: 21 people booked = 21 nights.",
  content: "If they make great content on the trip, Mad Monkey shares the best of it on its channels.",
  year: "The top ambassador of the year wins six months of free travel.",
} as const;

/** Where one ambassador is on the ladder. */
export function bonusProgress(sold: number) {
  const n = Math.max(0, Math.floor(sold || 0));
  const reached = BONUS_LADDER.filter((m) => n >= m.spots);
  const next = BONUS_LADDER.find((m) => n < m.spots) ?? null;
  const from = reached.at(-1)?.spots ?? 0;
  return {
    sold: n,
    reached,
    next,
    toGo: next ? next.spots - n : 0,
    /** How far through the step they're on, 0 to 1: the bar to the next milestone. */
    step: next ? (n - from) / (next.spots - from) : 1,
    freeNights: n * NIGHTS_PER_SPOT,
  };
}

type RaceRow = { name: string; uni: string; deposits: number; mine?: boolean };

/** The race to 20, from the League's rows: who's there, or who's closest. With two or more there, Ewan says who was first. */
export function raceState<T extends RaceRow>(rows: T[]) {
  const standings = [...rows].sort((a, b) => b.deposits - a.deposits || a.name.localeCompare(b.name));
  const there = standings.filter((r) => r.deposits >= RACE.spots);
  return {
    standings,
    there,
    winner: there.length === 1 ? there[0]! : null,
    leader: standings[0] && standings[0].deposits > 0 ? standings[0] : null,
  };
}

/** The whole ladder in words, for the Concierge's rules and its honesty check. */
export function bonusFacts(): string {
  return [
    ...BONUS_LADDER.map((m) => `- ${m.spots} spots sold: ${m.reward}.`),
    `- The first ambassador to sell ${RACE.spots} spots gets ${RACE.reward}.`,
    `- ${PERKS.nights}`,
    `- ${PERKS.content}`,
    `- ${PERKS.year}`,
  ].join("\n");
}
