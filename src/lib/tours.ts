import { db } from "@/lib/db";

// "desk-flow" is the desk walkthrough since the engine went (1 Oct 2026); a new name so everyone sees it once.
// "students" walks through the giveaway and the uni trip pages (7 Oct 2026), shown once on the first visit to either.
// "ambassador-tour" is the redone ambassador walkthrough (20 Oct 2026: Marketing, Content ideas, Sell and the Deal coach); a new name so every ambassador sees it once.
// The two deep dives (Deal coach, Content ideas) open from a button on their page, never on their own.
export type TourKey = "desk-flow" | "ambassador-tour" | "students" | "coach-deep-dive" | "ideas-deep-dive";

// Replay buttons anywhere in the app fire this; the tour hosts listen for it.
export const TOUR_EVENT = "uni:tour";
export function startTour(key: TourKey) {
  window.dispatchEvent(new CustomEvent(TOUR_EVENT, { detail: key }));
}

const localKey = (key: TourKey, userId: string) => `uni-tour-seen:${key}:${userId}`;
// Both keys carry the user id, so the next person signing in on the same tab starts fresh.
const sessionKey = (key: TourKey, userId: string) => `uni-tour-skipped:${key}:${userId}`;

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

/** Finished, or "Don't show again": remembered on the profile (every device) and locally as a backup. */
export async function markTourSeen(key: TourKey, userId: string) {
  safe(() => localStorage.setItem(localKey(key, userId), "1"), undefined);
  await db.rpc("mark_tour_seen", { tour: key, seen: true });
}

/** Skip: gone for this visit, back next time. */
export function skipTourThisSession(key: TourKey, userId: string) {
  safe(() => sessionStorage.setItem(sessionKey(key, userId), "1"), undefined);
}

export function shouldAutoShow(key: TourKey, userId: string, seenOnProfile: Record<string, unknown> | null): boolean {
  if (seenOnProfile && seenOnProfile[key]) return false;
  if (safe(() => localStorage.getItem(localKey(key, userId)) === "1", false)) return false;
  if (safe(() => sessionStorage.getItem(sessionKey(key, userId)) === "1", false)) return false;
  return true;
}
