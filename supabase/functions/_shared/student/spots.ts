// Pure spots maths, shared by the edge functions and the animated board.

export type Tone = "green" | "yellow" | "orange";

export type Spots = {
  remaining: number;
  /** What the counter runs against: the soft cap, or the extra spots once they're released. */
  capacity: number;
  /** Spots drawn on the board: the soft cap, or the hard cap once released. */
  tiles: number;
  booked: number;
  /** Spots sold to students (paid deposits), without the places held for the ambassador. */
  sold: number;
  fraction: number;
  released: boolean;
  tone: Tone;
};

/** Green to yellow to orange as it drains. */
/** The trip ambassador travels free once this many spots are sold to students. */
export const AMBASSADOR_FREE_AT = 10;

export function toneFor(fraction: number): Tone {
  return fraction > 0.5 ? "green" : fraction > 0.2 ? "yellow" : "orange";
}

/** Counts DOWN from the soft cap. Releasing the hard cap resets the counter to the extra spots.
 *  `reserved_spots` are places already taken without a booking (the trip ambassador's free place), counted as booked. */
export function spotsState(u: { soft_cap: number; hard_cap: number; hard_cap_released: boolean; reserved_spots?: number | null }, paid: number): Spots {
  const booked = paid + (u.reserved_spots ?? 0);
  const capacity = u.hard_cap_released ? u.hard_cap - u.soft_cap : u.soft_cap;
  const tiles = u.hard_cap_released ? u.hard_cap : u.soft_cap;
  const remaining = Math.max(0, tiles - booked);
  const fraction = capacity > 0 ? Math.min(1, remaining / capacity) : 0;
  return { remaining, capacity, tiles, booked: Math.min(booked, tiles), sold: paid, fraction, released: u.hard_cap_released, tone: toneFor(fraction) };
}
