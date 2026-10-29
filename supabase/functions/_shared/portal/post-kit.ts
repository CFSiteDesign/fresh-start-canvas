// Ready to post: every content idea and story set comes with a video from the library and a Story Studio design,
// and the hooks generator writes opening lines for an ambassador's own trip. Shared with the Concierge, so it
// points at the same video and design the Content ideas tab shows.

import { CONTENT_IDEAS, STORY_IDEAS, planWeek, type IdeaFor } from "./content-ideas.ts";
import { factOfTheWeek, routeFacts } from "./fun-facts.ts";
import { LIBRARY, type LibraryItem } from "./library.ts";
import type { Region } from "./region.ts";
import { DEPOSIT_PENCE } from "../student/money.ts";

/** "@dest" is a clip from the country their trip goes to. Designs are tried in order: the first one that can be
 *  made with what's live at their uni wins (a trip design waits for the trip to go on sale). */
const KIT: Record<string, { videos: string[]; designs: string[] }> = {
  // Feed posts, Reels and TikToks
  "group-chat": { videos: ["edit-uni-trip", "edit-strangers-to-mates"], designs: ["trip-live", "mates", "allin"] },
  "weekly-price": { videos: ["edit-uni-trip", "pool-day"], designs: ["weekly", "trip-live"] },
  "campus-interview": { videos: ["edit-win-a-trip", "five-countries"], designs: ["giveaway", "enter"] },
  ranking: { videos: ["five-countries", "vietnam-hook"], designs: ["this-or-that", "allin"] },
  "first-solo": { videos: ["edit-strangers-to-mates", "check-in-montage"], designs: ["question", "quote"] },
  "green-screen": { videos: ["edit-uni-trip", "@dest"], designs: ["day", "trip-live"] },
  "draw-countdown": { videos: ["edit-win-a-trip", "indonesia-paradise"], designs: ["draw", "giveaway"] },
  "ambassador-life": { videos: ["check-in-film", "check-in-montage"], designs: ["question", "giveaway"] },
  "would-you-rather": { videos: ["five-countries", "cliff-jump"], designs: ["this-or-that"] },
  "tag-the-mate": { videos: ["edit-strangers-to-mates", "waterfall-lads"], designs: ["mates", "trip-live"] },
  "winter-break": { videos: ["sunset-backflip", "get-offline"], designs: ["winter-break"] },
  "college-rivalry": { videos: ["edit-strangers-to-mates", "crew-on-the-water"], designs: ["squad", "this-or-that"] },
  "chapter-challenge": { videos: ["edit-strangers-to-mates", "ha-giang-crew"], designs: ["squad"] },
  "flight-worth-it": { videos: ["allin-film-clean", "sunset-backflip"], designs: ["allin", "quote"] },
  "study-abroad": { videos: ["get-offline", "ha-giang-ride"], designs: ["allin", "question"] },
  "reasons-carousel": { videos: ["edit-uni-trip"], designs: ["trip-live"] },
  "included-carousel": { videos: ["check-in-montage", "edit-uni-trip"], designs: ["weekly", "trip-live"] },
  "day-by-day": { videos: ["@dest", "edit-uni-trip"], designs: ["day"] },
  "quote-post": { videos: ["edit-strangers-to-mates"], designs: ["quote"] },
  "giveaway-how": { videos: ["edit-win-a-trip"], designs: ["enter", "giveaway"] },
  "i-booked": { videos: ["edit-uni-trip"], designs: ["trip-live", "countdown"] },
  "hundred-days": { videos: ["edit-uni-trip", "brb-escaping"], designs: ["countdown"] },
  "myth-bust": { videos: ["edit-strangers-to-mates", "crew-on-the-water"], designs: ["question", "quote"] },
  "packing-carryon": { videos: ["brb-escaping", "check-in-montage"], designs: ["question", "countdown"] },
  "exam-break": { videos: ["pool-day", "cliff-jump"], designs: ["trip-live", "weekly"] },
  "meet-crew": { videos: ["edit-strangers-to-mates", "ha-giang-crew"], designs: ["mates", "spots"] },
  "route-in-15": { videos: ["@dest", "vietnam-hook", "five-countries"], designs: ["day", "allin"] },
  "photo-dump": { videos: ["sunset-backflip", "crew-on-the-water"], designs: ["quote", "allin"] },
  "allin-spotlight": { videos: ["allin-film", "allin-film-clean"], designs: ["allin"] },
  "squad-pitch": { videos: ["edit-strangers-to-mates", "allin-film-clean"], designs: ["squad"] },
  // Story sets
  "s-link-nudge": { videos: ["edit-uni-trip"], designs: ["trip-live"] },
  "s-ask": { videos: ["check-in-film"], designs: ["question"] },
  "s-this-or-that": { videos: ["five-countries"], designs: ["this-or-that"] },
  "s-spots": { videos: ["edit-uni-trip"], designs: ["spots"] },
  "s-draw": { videos: ["edit-win-a-trip"], designs: ["draw"] },
  "s-enter": { videos: ["edit-win-a-trip"], designs: ["enter"] },
  "s-share": { videos: ["edit-win-a-trip"], designs: ["giveaway"] },
  "s-quiz": { videos: ["five-countries"], designs: ["this-or-that", "question"] },
  "s-mates": { videos: ["edit-strangers-to-mates"], designs: ["mates"] },
  "s-squad": { videos: ["allin-film-clean"], designs: ["squad"] },
  "s-days": { videos: ["@dest", "edit-uni-trip"], designs: ["day"] },
  "s-slider": { videos: ["sunset-backflip"], designs: ["trip-live", "question"] },
  "s-myth": { videos: ["edit-strangers-to-mates"], designs: ["question"] },
  "s-booker": { videos: ["edit-uni-trip"], designs: ["spots", "trip-live"] },
  "s-poster": { videos: ["edit-win-a-trip"], designs: ["giveaway", "enter"] },
  "s-winter": { videos: ["get-offline"], designs: ["winter-break"] },
  "s-countdown": { videos: ["brb-escaping"], designs: ["countdown"] },
};

/** By what the idea is for, when an idea isn't in KIT (a new one added to content-ideas.ts). */
const BY_FOR: Record<IdeaFor, { videos: string[]; designs: string[] }> = {
  Giveaway: { videos: ["edit-win-a-trip"], designs: ["giveaway", "enter", "draw"] },
  "Uni trip": { videos: ["edit-uni-trip", "@dest"], designs: ["trip-live", "weekly", "spots"] },
  Competition: { videos: ["edit-strangers-to-mates"], designs: ["squad", "this-or-that"] },
  "Any trip": { videos: ["edit-strangers-to-mates", "allin-film-clean"], designs: ["allin", "this-or-that"] },
};
/** These need nothing live, so every idea ends up with something. */
const ALWAYS = { videos: ["edit-strangers-to-mates"], designs: ["question", "this-or-that"] };

export type Kit = { videos: LibraryItem[]; designs: string[] };

/** The videos (best first) and designs (to try in order) for an idea or story set. */
export function kitFor(
  id: string,
  o: { destination?: string | null; avoidDrinks?: boolean; week?: number } = {},
): Kit {
  const idea = CONTENT_IDEAS.find((i) => i.id === id) ?? STORY_IDEAS.find((s) => s.id === id);
  const picks = KIT[id] ?? (idea ? BY_FOR[idea.for[0]!] : null) ?? ALWAYS;
  const week = o.week ?? planWeek();
  const ok = (v: LibraryItem) => !(o.avoidDrinks && v.drinks);
  const destClips = LIBRARY.filter((v) => v.kind === "clip" && v.dest === o.destination && ok(v));
  const videos: LibraryItem[] = [];
  for (const vid of [...picks.videos, ...ALWAYS.videos]) {
    const v = vid === "@dest" ? (destClips.length ? destClips[week % destClips.length] : undefined) : LIBRARY.find((x) => x.id === vid);
    if (v && ok(v) && !videos.includes(v)) videos.push(v);
  }
  return { videos, designs: [...new Set([...picks.designs, ...ALWAYS.designs])] };
}

// ---- The hooks generator ----

export type HookInput = {
  uni: string;
  region: Region;
  trip: {
    destination: string;
    days: number;
    /** The trip site's weekly headline, e.g. "£38.20 a week". */
    weekly: string;
    route: string[];
    departs: Date;
    spotsLeft: number | null;
  } | null;
  giveaway: boolean;
};

const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

/** Every opening line we can write for them, with their uni and trip in. */
export function hookPool(h: HookInput): string[] {
  const { uni } = h;
  const out: string[] = [];
  const t = h.trip;
  if (t) {
    const dest = t.destination;
    const m = month(t.departs);
    const stops = [...new Set(t.route)];
    const first = stops[0];
    const last = stops.at(-1);
    out.push(
      `POV: ${uni} actually booked ${dest}`,
      `${t.days} days in ${dest} with people from ${uni}. Who's in?`,
      `If you're at ${uni}, stop scrolling`,
      `The ${uni} trip to ${dest} is real, and it's ${t.weekly}`,
      `How ${uni} students are doing ${dest} for ${t.weekly}`,
      `What ${t.weekly} gets you in ${dest}`,
      `Day 1: strangers from ${uni}. Day 3: best mates.`,
      `Me explaining to my parents why I'm going to ${dest} with ${uni}`,
      `Name a better way to spend ${m} than ${dest}. I'll wait.`,
      `Your sign to leave the group chat and actually book ${dest}`,
      `Rating every stop on the ${uni} trip to ${dest}`,
      `3 reasons ${uni} is going to ${dest} in ${m}`,
      `This is your sign to come to ${dest} with ${uni}`,
      `Tag the mate you're taking to ${dest}`,
      `Everything you need to know about the ${uni} trip in 15 seconds`,
      `Deadlines now. ${dest} in ${m}.`,
      `POV: it's ${m} and you're in ${dest}, not the library`,
      `Things nobody tells you about the ${uni} trip`,
      `${dest} in ${m}. Who's coming?`,
      `Reply "IN" if you'd come to ${dest}`,
    );
    if (h.region === "UK") out.push(`£${DEPOSIT_PENCE / 100} holds your spot on the ${uni} trip to ${dest}`);
    if (first && last && first !== last) out.push(`${first} to ${last} in ${t.days} days`);
    if (stops.length >= 3) out.push(`${t.days} days, ${stops.length} stops, zero planning`);
    const mid = stops[Math.floor(stops.length / 2)];
    if (mid && stops.length >= 3) out.push(`${mid} is on our route and I'm not okay`);
    if (t.spotsLeft != null && t.spotsLeft > 0 && t.spotsLeft <= 15)
      out.push(`Only ${t.spotsLeft} spot${t.spotsLeft === 1 ? "" : "s"} left on the ${uni} trip`);
    // Short, checkable facts about the country and the stops: a "did you know" opens well.
    const facts = [factOfTheWeek(dest, t.route), ...routeFacts(t.route)]
      .filter((f): f is NonNullable<typeof f> => !!f && f.fact.length <= 110);
    for (const f of [...new Set(facts.map((x) => x.fact))].slice(0, 3)) out.push(`Did you know? ${f}`);
  }
  if (h.giveaway) {
    out.push(
      `${uni} students: there's a free trip up for grabs`,
      "Free trip to Southeast Asia. Takes 10 seconds to enter.",
      `Someone at ${uni} is winning a free trip. Why not you?`,
    );
  }
  out.push(
    "POV: the trip actually made it out of the group chat",
    "Southeast Asia with 20 strangers who become your best mates",
    "Everything's booked. You just turn up.",
    "If Southeast Asia is on your list, watch this",
    "Day 1: strangers. Day 3: best mates.",
    "The trip your group chat keeps talking about",
    "What a week in Southeast Asia actually looks like",
    "Tag the mate you'd take to Southeast Asia",
    "Get offline. See the world.",
    `If you're at ${uni}, you need to see this`,
    h.region === "US" ? "Things you don't get in a lecture hall" : "Things you don't get in a lecture theatre",
  );
  if (h.region === "US") out.push("Study abroad energy, without the semester", "Winter break, but make it Southeast Asia");
  return [...new Set(out)];
}

/** A small seeded shuffle, so the same press gives the same ten (and the tests can check them). */
function shuffle<T>(list: T[], seed: number): T[] {
  let s = seed >>> 0 || 1;
  const rand = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let x = Math.imul(s ^ (s >>> 15), 1 | s);
    x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

/** Ten opening lines for their trip. Each press (round) gives the next ten, all different, before any come back. */
export function tripHooks(h: HookInput, round = 0, n = 10): string[] {
  const pool = hookPool(h);
  const seed = hash(`${h.uni}|${h.trip?.destination ?? ""}`);
  const per = Math.min(n, pool.length);
  // Pass p is the whole pool in its own order; round r reads on from where round r - 1 stopped.
  const out: string[] = [];
  let at = round * per;
  while (out.length < per) {
    const pass = Math.floor(at / pool.length);
    const line = shuffle(pool, seed + pass * 7919)[at % pool.length]!;
    if (!out.includes(line)) out.push(line);
    at++;
  }
  return out;
}
