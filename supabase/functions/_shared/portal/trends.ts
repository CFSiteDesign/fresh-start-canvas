// This week's trends, for the Content ideas tab and the Concierge. The team drafts them on the desk (the Concierge
// researches what's trending on TikTok and Instagram), checks them and publishes; they're kept in content_trends.
// Until a list is published, or once the last one is three weeks old, ambassadors see formats that always work,
// labelled as that rather than as trends.

export const TREND_FORMATS = ["TikTok", "Reel", "Story", "Carousel", "Any"] as const;
export type TrendFormat = (typeof TREND_FORMATS)[number];

export type Trend = {
  title: string;
  format: TrendFormat;
  /** What the trend is, in a line. */
  what: string;
  /** How to do it for Mad Monkey: the uni trip, the giveaway or an ALL IN trip. */
  how: string;
  /** The sound to search for in the app, when the trend is a sound. */
  sound?: string;
  /** Words for the screen or the first line of the caption. */
  hook?: string;
  /** A video from the Marketing tab's library that suits it (library.ts id). */
  clip?: string;
};

export type TrendList = { items: Trend[]; published_at: string | null; fresh: boolean };

/** A published list counts as this week's for three weeks. */
export const TREND_FRESH_DAYS = 21;
export const MAX_TRENDS = 8;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

/** Whatever the desk or the model sent, made safe to store and show: known formats, sensible lengths, no blanks. */
export function cleanTrends(raw: unknown): Trend[] {
  if (!Array.isArray(raw)) return [];
  const out: Trend[] = [];
  for (const r of raw.slice(0, MAX_TRENDS)) {
    const o = (r ?? {}) as Partial<Record<keyof Trend, unknown>>;
    const title = text(o.title, 80);
    const what = text(o.what, 280);
    const how = text(o.how, 400);
    if (!title || !how) continue;
    const format = (TREND_FORMATS as readonly string[]).includes(String(o.format)) ? (o.format as TrendFormat) : "Any";
    const sound = text(o.sound, 100);
    const hook = text(o.hook, 140);
    const clip = text(o.clip, 60);
    out.push({ title, format, what, how, ...(sound ? { sound } : {}), ...(hook ? { hook } : {}), ...(clip ? { clip } : {}) });
  }
  return out;
}

/** Formats that work any week, for when no list is published or it's gone stale. */
export const EVERGREEN: Trend[] = [
  { title: "POV", format: "TikTok", what: "A short clip with 'POV:' on screen that drops the viewer into the moment.", how: "POV: you said yes to the uni trip. Use a clip from the Video library and add a trending sound.", hook: "POV: you said yes to the uni trip", clip: "pov-beach-run" },
  { title: "Things I didn't expect", format: "Reel", what: "A quick list of surprises, one per shot.", how: "Things I didn't expect from a hostel: the pool, the parties, the crew. Three or four clips, a word on each.", hook: "Things I didn't expect from a hostel", clip: "fire-horse-pool" },
  { title: "This or that", format: "Story", what: "Two options and a poll sticker. The easiest tap there is.", how: "Beach or mountains? Use the Beach or mountains? giveaway story and a poll sticker.", hook: "Beach or mountains?" },
  { title: "Photo dump", format: "Carousel", what: "Eight to ten photos, no order, one short caption.", how: "Stills from the Story Studio's film photos, with the giveaway or trip link in the caption.", hook: "Southeast Asia photo dump 📸" },
  { title: "Tell me without telling me", format: "TikTok", what: "Answer a question with a clip instead of words.", how: "Tell me you need a holiday without telling me: a library clip, then a beach clip.", hook: "Tell me you need a holiday without telling me", clip: "vietnam-hook" },
  { title: "Day 1 vs day 3", format: "Reel", what: "The same people at the start and the end of something.", how: "Day 1: strangers. Day 3: best mates. Use the 'Day 1 strangers, day 3 best mates' edit from the Video library.", hook: "Day 1 vs day 3", clip: "edit-strangers-to-mates" },
];

/** The list ambassadors see: the latest published one while it's fresh, else the evergreen formats. */
export function currentTrends(row: { items: unknown; published_at: string } | null, now = new Date()): TrendList {
  const items = row ? cleanTrends(row.items) : [];
  const age = row ? (now.getTime() - new Date(row.published_at).getTime()) / 86_400_000 : Infinity;
  if (items.length && age <= TREND_FRESH_DAYS) return { items, published_at: row!.published_at, fresh: true };
  return { items: EVERGREEN, published_at: null, fresh: false };
}
