// What Ewan is pushing ambassadors to post: the Marketing tab's carousel. Each push is a Story Studio design or a
// video from the library, filled in per ambassador with their uni, link and trip. Pushes live in marketing_pushes
// and are set on the desk; with none running, the carousel picks for itself so it's never empty.

import { planWeek } from "./content-ideas.ts";
import { GIVEAWAY_STORY_INFO } from "./giveaway-stories.ts";
import { LIBRARY, weeklyPicks } from "./library.ts";

export type PushKind = "design" | "video";
export type Push = {
  id: string;
  kind: PushKind;
  /** A Story Studio design id, or a library video id. */
  item: string;
  title: string;
  /** Why, in Ewan's words: shown on the slide. */
  note: string;
  /** Only for ambassadors whose trip goes here; empty for everyone. */
  destination: string | null;
  starts_on: string;
  ends_on: string | null;
  sort: number;
};

const day = (d: Date) => d.toISOString().slice(0, 10);

/** The pushes running today for an ambassador with this trip destination, in Ewan's order. */
export function livePushes(rows: Push[], destination: string | null, now = new Date()): Push[] {
  const today = day(now);
  return rows
    .filter((p) => p.starts_on <= today && (!p.ends_on || p.ends_on >= today))
    .filter((p) => !p.destination || p.destination === destination)
    .sort((a, b) => a.sort - b.sort || b.starts_on.localeCompare(a.starts_on));
}

/** With nothing pushed, the carousel's own picks for the week: this week's edit, a clip from their destination,
 *  a giveaway story and their trip's spots. Ids that need live details are dropped later if they aren't live. */
export function autoPushes(destination: string | null, week = planWeek(), avoidDrinks = false): Push[] {
  const base = { note: "", destination: null, starts_on: "", ends_on: null, sort: 0 };
  const [edit] = weeklyPicks(week, avoidDrinks);
  const clips = LIBRARY.filter((i) => i.kind === "clip" && i.dest === destination && !(avoidDrinks && i.drinks));
  const clip = clips.length ? clips[week % clips.length]! : null;
  const stories = GIVEAWAY_STORY_INFO.filter((s) => ["Launch & announce", "The prizes", "Just for fun", "Polls & quizzes"].includes(s.kind));
  const story = stories[week % stories.length]!;
  return [
    ...(edit ? [{ ...base, id: `auto-${edit.id}`, kind: "video" as const, item: edit.id, title: edit.title }] : []),
    { ...base, id: "auto-spots", kind: "design", item: "spots", title: "Spots left on your trip" },
    { ...base, id: `auto-${story.id}`, kind: "design", item: story.id, title: story.label },
    ...(clip ? [{ ...base, id: `auto-${clip.id}`, kind: "video" as const, item: clip.id, title: clip.title }] : []),
  ];
}

/** What's being pushed, for the Concierge. */
export function pushesView(rows: Push[], destination: string | null, now = new Date()) {
  const live = livePushes(rows, destination, now);
  return {
    where: "The Marketing tab's carousel at the top: each one is filled in with their uni, link and trip, ready to save and post.",
    ewan_is_pushing: live.map((p) => ({ title: p.title, why: p.note || undefined, what: p.kind === "video" ? "a video from the library" : "a Story Studio design", until: p.ends_on ?? undefined })),
    ...(live.length ? {} : { note: "Nothing set by Ewan right now; the carousel shows this week's picks." }),
  };
}
