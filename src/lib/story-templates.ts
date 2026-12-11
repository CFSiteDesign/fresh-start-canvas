// The Story Studio's templates. Each one turns an ambassador's live details (their uni trip, giveaway,
// code) into a poster for story.ts to draw, plus a caption to post with it. Nothing here invents a
// number: every figure comes in through StudioData from the live trip and giveaway.

import type { Accent, Block, Format, Poster } from "@/lib/story-art";
import { entryValue, LADDER, longDate, shortDate } from "@/lib/student/shared";

export type StudioData = {
  region: "UK" | "US";
  uniName: string;
  /** The uni's short name, or a creator's first name ("Amber") when `creator`. */
  uniShort: string;
  /** A creator ambassador (creators.ts), not at a uni: the designs say "you", never "<uni> students", and are in
   *  their own voice ("my trip"). Anyone 18+ can enter their giveaway. */
  creator: boolean;
  firstName: string;
  creatorCode: string | null;
  trip: null | {
    destination: string;
    days: number;
    departs: Date;
    route: string[];
    price: string;
    weekly: string;
    weeklyHook: string;
    spotsLeft: number;
    spotsTotal: number;
    flights: boolean;
    daysToGo: number;
    itinerary: { day: number; place: string; line: string }[];
    url: string;
  };
  giveaway: null | {
    url: string;
    monthDraw: string;
    termDraw: string;
    termLabel: string;
    daysToMonthDraw: number;
    daysToTermDraw: number;
    /** Hours until this month's draw closes (23:59 UK time on its last day). */
    hoursToMonthClose: number;
    monthName: string;
    /** The draw month and its last day, for the calendar. */
    drawYear: number;
    drawMonthNum: number;
    drawDay: number;
    /** November 2026's 7 nights are for the winner and a mate. */
    withMate: boolean;
    /** Entries for each mate who gets in on a link right now: 5, or 10 in launch week or the double week. */
    perMate: number;
    /** When their giveaway opened (entryValue's third argument), and its double week while that's on. */
    opened: string | null;
    doubleWeek: { until: string; label: string; daysLeft: number } | null;
    launchWeek: boolean;
    /** Launch week hasn't finished yet (it's on, or still to come). */
    launchAhead: boolean;
    /** The year a new-year story should say. */
    newYear: number;
    /** The calendar month now, 1 to 12, for seasonal designs. */
    nowMonth: number;
    /** Their uni's giveaway numbers and the uni-vs-uni table, when they've loaded. */
    signups: number | null;
    standings: { label: string; value: number; me: boolean }[];
  };
  allIn: {
    slug: string;
    label: string;
    route: string[];
    days: number | null;
    from_price: number | null;
    destination: string;
  }[];
};

export type Opts = {
  photo: string;
  photoB: string;
  accent: Accent;
  format: Format;
  qr: boolean;
  day: number;
  allInSlug: string;
};

type Built = {
  blocks: Block[];
  burst?: Poster["burst"];
  footer: Poster["footer"];
  caption: string;
};
export type Template = {
  id: string;
  label: string;
  group: "Uni trip" | "Giveaway" | "Ambassador" | "ALL IN";
  desc: string;
  needs: "trip" | "giveaway" | "allin" | null;
  uses: ("photo" | "photoB" | "day" | "allin")[];
  accent: Accent;
  build: (d: StudioData, o: Opts) => Built;
  /** The giveaway gallery's row: what sort of story it is. */
  kind?: string;
  /** The Instagram sticker to add on top, and when it works best. */
  sticker?: string;
  when?: string;
  /** The photos it starts with, so the gallery shows each design at its best. */
  photo?: string;
  photoB?: string;
  /** False hides it: a design whose facts only hold some of the time (launch week, the last three days). */
  show?: (d: StudioData) => boolean;
};

export const AD = "#ad @madmonkeyhostels ambassador";
export const IG_LINE =
  "This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.";
export const GIVEAWAY_FINE = `Free to enter, no purchase necessary. 18+ students at participating UK unis. ${IG_LINE}`;
/** A creator's giveaway is open to anyone 18+ (the terms). */
export const CREATOR_GIVEAWAY_FINE = `Free to enter, no purchase necessary. 18+. ${IG_LINE}`;
const dayMonth = (d: Date) => shortDate(d);

export function footer(o: Opts, url: string | null, d: StudioData, forAllIn = false): Poster["footer"] {
  const cta = o.format === "story" ? "Tap the link sticker" : "Link in my bio";
  const sub = forAllIn && d.creatorCode ? `Book with my code ${d.creatorCode}` : undefined;
  return { cta, ...(sub ? { sub } : {}), ...(o.qr && url ? { qr: url } : {}) };
}

export const need = <T>(v: T | null): T => {
  if (!v) throw new Error("This template needs live details that aren't available yet.");
  return v;
};

export const TEMPLATES: Template[] = [
  {
    id: "trip-live",
    label: "The trip is live",
    group: "Uni trip",
    desc: "Destination, dates, price and the weekly amount on a starburst.",
    needs: "trip",
    uses: ["photo"],
    accent: "lime",
    build: (d, o) => {
      const t = need(d.trip);
      return {
        blocks: [
          { t: "eyebrow", text: d.creator ? `${d.uniShort} × Mad Monkey` : `${d.uniShort} uni trip` },
          { t: "headline", lines: [{ text: "The trip" }, { text: "is live.", hl: true }] },
          { t: "photo", id: o.photo, caption: `${d.uniShort} does ${t.destination}`, tilt: -1.5 },
          {
            t: "rows",
            rows: [
              ["Where", t.destination],
              ["Length", `${t.days} days`],
              ["Departs", longDate(t.departs)],
            ],
          },
        ],
        burst: { text: t.weekly, sub: "a week" },
        footer: footer(o, t.url, d),
        caption: d.creator
          ? `I'm going to ${t.destination} and I'm taking a crew 🔥 ${t.days} days: ${t.route.join(" → ")}. £50 holds your spot, the rest is ${t.weeklyHook}. Only ${t.spotsLeft} spots. Come with me: link in bio.\n${AD}`
          : `${d.uniShort}'s end-of-year trip is LIVE 🔥 ${t.days} days in ${t.destination}: ${t.route.join(" → ")}. £50 holds your spot, the rest is ${t.weeklyHook}. Only ${t.spotsLeft} spots. Link in bio.\n${AD}`,
      };
    },
  },
  {
    id: "spots",
    label: "Spots left",
    group: "Uni trip",
    desc: "A board of spots, with the live number left. Post it every week.",
    needs: "trip",
    uses: ["photo"],
    accent: "lime",
    build: (d, o) => {
      const t = need(d.trip);
      return {
        blocks: [
          { t: "eyebrow", text: `${d.uniShort} · ${t.destination}` },
          { t: "headline", lines: [{ text: `${t.spotsLeft} spots` }, { text: "left.", hl: true }] },
          {
            t: "tiles",
            filled: t.spotsLeft,
            total: t.spotsTotal,
            label: "Gone the moment a deposit clears",
          },
          { t: "photo", id: o.photo, tilt: 1 },
        ],
        footer: footer(o, t.url, d),
        caption: `${t.spotsLeft} spots left on ${d.creator ? "my" : `the ${d.uniShort}`} ${t.destination} trip 👀 A spot's gone the moment a £50 deposit clears. ${t.url}\n${AD}`,
      };
    },
  },
  {
    id: "countdown",
    label: "Days to go",
    group: "Uni trip",
    desc: "A giant countdown to departure.",
    needs: "trip",
    uses: ["photo"],
    accent: "cyan",
    build: (d, o) => {
      const t = need(d.trip);
      return {
        blocks: [
          { t: "eyebrow", text: `${d.uniShort} → ${t.destination}` },
          {
            t: "big",
            value: String(t.daysToGo),
            label: "Days to go",
            sub: `Wheels up ${longDate(t.departs)}`,
          },
          { t: "photo", id: o.photo, caption: t.destination, tilt: -1 },
        ],
        footer: footer(o, t.url, d),
        caption: `${t.daysToGo} days until ${d.creator ? "we land" : `${d.uniShort} lands`} in ${t.destination} 🌴 Spots are still open: ${t.url}\n${AD}`,
      };
    },
  },
  {
    id: "weekly",
    label: "Price per week",
    group: "Uni trip",
    desc: "Leads with the weekly amount, which is what answers 'can I afford it?'.",
    needs: "trip",
    uses: ["photo"],
    accent: "yellow",
    build: (d, o) => {
      const t = need(d.trip);
      return {
        blocks: [
          { t: "eyebrow", text: "How much?" },
          {
            t: "big",
            value: t.weekly,
            label: "A week",
            sub: `£50 holds your spot${t.flights ? "" : " · flights not included"}`,
          },
          { t: "photo", id: o.photo, tilt: 1.5 },
          {
            t: "text",
            text: `${t.days} days in ${t.destination}. Everything on the ground is in.`,
            size: 42,
          },
        ],
        footer: footer(o, t.url, d),
        caption: `${t.weekly} a week. That's ${d.creator ? "my" : `${d.uniShort}'s`} ${t.destination} trip: ${t.days} days, beds, transfers, parties and activities in, flights not. £50 holds your spot. ${t.url}\n${AD}`,
      };
    },
  },
  {
    id: "day",
    label: "Itinerary day card",
    group: "Uni trip",
    desc: "One day of your trip. Make a card per day for a carousel or a story series.",
    needs: "trip",
    uses: ["photo", "day"],
    accent: "pink",
    build: (d, o) => {
      const t = need(d.trip);
      const day = t.itinerary.find((x) => x.day === o.day) ?? t.itinerary[0];
      if (!day) throw new Error("This trip has no day-by-day plan yet.");
      return {
        blocks: [
          { t: "eyebrow", text: `Day ${day.day} of ${t.days}` },
          {
            t: "headline",
            lines: day.place
              .split(/\s*→\s*|,\s*/)
              .slice(0, 2)
              .map((p, i) => ({ text: p, hl: i === 0 })),
          },
          { t: "photo", id: o.photo, tilt: -1 },
          { t: "text", text: day.line, size: 42 },
        ],
        footer: footer(o, t.url, d),
        caption: `Day ${day.day} in ${t.destination}: ${day.place}. ${day.line}\nThis is ${d.creator ? "my" : `${d.uniShort}'s`} trip: ${t.url}\n${AD}`,
      };
    },
  },
  {
    id: "mates",
    label: "Bring your mates",
    group: "Uni trip",
    desc: "The mates ladder, and £15 off for every mate who books on your link.",
    needs: "trip",
    uses: ["photo"],
    accent: "cyan",
    build: (d, o) => {
      const t = need(d.trip);
      return {
        blocks: [
          { t: "eyebrow", text: "Bring your mates" },
          {
            t: "headline",
            lines: [{ text: "Every mate" }, { text: "gets £15 off.", hl: true }],
            size: 104,
          },
          // The money end of the ladder (£30 up to the trip free at ten): six rungs crowd out the photo.
          { t: "ladder", rungs: LADDER.slice(-4).map((r) => [String(r.mates), r.you] as [string, string]) },
          { t: "photo", id: o.photo, tilt: 1 },
          {
            t: "text",
            text: d.creator ? "Bring the most mates and your trip is free." : `Bring the most mates at ${d.uniShort} and your trip is free.`,
            size: 40,
          },
        ],
        footer: footer(o, t.url, d),
        caption: d.creator
          ? `Coming to ${t.destination} with me? Bring your mates: every mate who books on your link gets £15 off, and you climb the ladder. Most mates goes free 🏆 ${t.url}\n${AD}`
          : `Booking ${d.uniShort}'s ${t.destination} trip with mates? Every mate who books on your link gets £15 off, and you climb the ladder. Most mates at ${d.uniShort} goes free 🏆 ${t.url}\n${AD}`,
      };
    },
  },
  {
    id: "giveaway",
    kind: "The prizes",
    sticker: "Link sticker with your giveaway link",
    when: "Any time",
    label: "Win a free trip",
    group: "Giveaway",
    desc: "The giveaway: prizes, next draw dates and the entry link, with the required disclaimers.",
    needs: "giveaway",
    uses: ["photo"],
    accent: "pink",
    build: (d, o) => {
      const g = need(d.giveaway);
      return {
        blocks: [
          { t: "eyebrow", text: "Free to enter" },
          { t: "headline", lines: [{ text: "Win a" }, { text: "free trip.", hl: true }] },
          { t: "photo", id: o.photo, tilt: -1.5 },
          {
            t: "rows",
            rows: [
              ["Monthly", "7 free nights"],
              ["Every term", "A free trip"],
              ["Next draw", g.monthDraw],
            ],
          },
          { t: "fine", text: d.creator ? CREATOR_GIVEAWAY_FINE : GIVEAWAY_FINE },
        ],
        footer: footer(o, g.url, d),
        caption: `${d.creator ? "Want a free trip to Southeast Asia?? 🤯 I've teamed up with Mad Monkey: they give one away every term" : `Free trip to Southeast Asia for ${d.uniShort} students?? 🤯 Mad Monkey are giving one away every term`}, plus 7 free nights every month. Free to enter: link in bio. Next draws: ${g.monthDraw} and ${g.termDraw}.\n${AD}\n${IG_LINE}`,
      };
    },
  },
  {
    id: "draw",
    kind: "Countdowns",
    sticker: "Countdown sticker set to the draw",
    when: "The week before a draw",
    label: "Draw countdown",
    group: "Giveaway",
    desc: "Days until the next draw. Post it in the last week before each one.",
    needs: "giveaway",
    uses: ["photo"],
    accent: "yellow",
    build: (d, o) => {
      const g = need(d.giveaway);
      const soonest = g.daysToMonthDraw <= g.daysToTermDraw;
      return {
        blocks: [
          { t: "eyebrow", text: soonest ? "7 free nights" : `${g.termLabel} trip draw` },
          {
            t: "big",
            value: String(soonest ? g.daysToMonthDraw : g.daysToTermDraw),
            label: "Days to the draw",
            sub: soonest ? g.monthDraw : g.termDraw,
          },
          { t: "photo", id: o.photo, tilt: 1 },
          { t: "fine", text: GIVEAWAY_FINE },
        ],
        footer: footer(o, g.url, d),
        caption: `${soonest ? g.daysToMonthDraw : g.daysToTermDraw} days until the next draw 👀 Not in yet? It's free: link in bio.\n${AD}\n${IG_LINE}`,
      };
    },
  },
  {
    id: "enter",
    kind: "How to enter",
    sticker: "Link sticker with your giveaway link",
    when: "Any time",
    label: "How to enter",
    group: "Giveaway",
    desc: "The four ways to get entries.",
    needs: "giveaway",
    uses: ["photo"],
    accent: "lime",
    build: (d, o) => {
      const g = need(d.giveaway);
      return {
        blocks: [
          { t: "eyebrow", text: "Takes 10 seconds" },
          { t: "headline", lines: [{ text: "How to" }, { text: "enter.", hl: true }] },
          {
            t: "ladder",
            rungs: [
              [`+${entryValue("entered", undefined, g.opened)}`, "Get in: name, WhatsApp + email"],
              [`+${entryValue("referral", undefined, g.opened)}`, "Every mate who gets in"],
              [`+${entryValue("follow", undefined, g.opened)}`, "Follow us on Instagram"],
              [`+${entryValue("story", undefined, g.opened)}`, "Share the post to your story"],
            ],
          },
          { t: "photo", id: o.photo, tilt: -1 },
          { t: "fine", text: d.creator ? CREATOR_GIVEAWAY_FINE : GIVEAWAY_FINE },
        ],
        footer: footer(o, g.url, d),
        caption: `How to enter the free trip draw: 1) your first name, WhatsApp and email (+${entryValue("entered", undefined, g.opened)}), 2) every mate who gets in on your link (+${entryValue("referral", undefined, g.opened)}), 3) follow Mad Monkey (+${entryValue("follow", undefined, g.opened)}), 4) share the post to your story (+${entryValue("story", undefined, g.opened)}). Free, link in bio.\n${AD}\n${IG_LINE}`,
      };
    },
  },
  {
    id: "this-or-that",
    label: "This or that",
    group: "Ambassador",
    desc: "Two destinations, one poll sticker. The easiest engagement there is.",
    needs: null,
    uses: ["photo", "photoB"],
    accent: "lime",
    build: (d, o) => ({
      blocks: [
        { t: "eyebrow", text: "This or that" },
        { t: "headline", lines: [{ text: "Where to?", hl: true }] },
        { t: "photos2", a: o.photo, b: o.photoB, la: "Option A", lb: "Option B" },
        { t: "text", text: "Vote with the poll sticker 👇", size: 44 },
      ],
      footer: footer(o, d.trip?.url ?? null, d),
      caption: `Where would you go? Vote in the story poll 👇\n${AD}`,
    }),
  },
  {
    id: "question",
    label: "Ask me anything",
    group: "Ambassador",
    desc: "Leaves room for an Instagram question sticker. Answer the replies as follow-up stories.",
    needs: null,
    uses: ["photo"],
    accent: "cyan",
    build: (d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Ask me anything" },
        {
          t: "headline",
          lines: [
            { text: "Got questions" },
            { text: d.trip ? (d.creator ? "about my trip?" : `about ${d.uniShort}'s trip?`) : "about the trip?", hl: true },
          ],
          size: 100,
        },
        { t: "photo", id: o.photo, tilt: 1.5 },
        { t: "text", text: "Drop them in the box 👇 I'll answer every one.", size: 42 },
      ],
      footer: footer(o, d.trip?.url ?? null, d),
      caption: `Ask me anything about the trip 👇\n${AD}`,
    }),
  },
  {
    id: "quote",
    label: "Real traveller quote",
    group: "Ambassador",
    desc: "A published Mad Monkey traveller quote on a photo.",
    needs: null,
    uses: ["photo"],
    accent: "pink",
    build: (d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Real traveller" },
        {
          t: "quote",
          text: "I met 15 amazing girls who will be friends for life. There is no going back once you do a monkey trip.",
          by: "Mia, 24 · Mad Monkey traveller",
        },
        { t: "photo", id: o.photo, tilt: -1 },
      ],
      footer: footer(o, d.trip?.url ?? null, d),
      caption: `"I met 15 amazing girls who will be friends for life." Mia, 24, on a Mad Monkey trip 🌴\n${AD}`,
    }),
  },
  {
    id: "squad",
    label: "Squad Leader deal",
    group: "ALL IN",
    desc: "Rally 3 mates for 50% off, 6 to travel free.",
    needs: null,
    uses: ["photo"],
    accent: "lime",
    build: (d, o) => ({
      blocks: [
        { t: "eyebrow", text: "ALL IN trips" },
        {
          t: "headline",
          lines: [{ text: "Rally 6 mates." }, { text: "Go free.", hl: true }],
          size: 112,
        },
        {
          t: "ladder",
          rungs: [
            ["3", "Squad Leader gets 50% off"],
            ["6", "Squad Leader travels free"],
          ],
        },
        { t: "photo", id: o.photo, tilt: 1 },
      ],
      footer: footer(o, null, d, true),
      caption: `Rally 3 mates on an ALL IN trip and the Squad Leader gets 50% off. Rally 6 and they go FREE 🙌 DM me to set it up.\n${AD}`,
    }),
  },
  {
    id: "allin",
    label: "ALL IN trip spotlight",
    group: "ALL IN",
    desc: "One ALL IN trip with its live 'from' price and your booking code.",
    needs: "allin",
    uses: ["photo", "allin"],
    accent: "yellow",
    build: (d, o) => {
      const t = d.allIn.find((x) => x.slug === o.allInSlug) ?? d.allIn[0];
      if (!t) throw new Error("No ALL IN trips are live right now.");
      return {
        blocks: [
          { t: "eyebrow", text: `${t.days ? `${t.days} days · ` : ""}${t.destination}` },
          { t: "headline", lines: [{ text: t.label, hl: true }], size: 96 },
          { t: "photo", id: o.photo, caption: t.route.join(" → "), tilt: -1 },
          {
            t: "text",
            text: "Beds, transfers, parties and every activity in. Flights and insurance aren't.",
            size: 40,
          },
        ],
        ...(t.from_price ? { burst: { text: `$${t.from_price}`, sub: "from" } } : {}),
        footer: footer(o, null, d, true),
        caption: `${t.label}: ${t.route.join(" → ")}${t.days ? `, ${t.days} days` : ""}${t.from_price ? `, from $${t.from_price}` : ""}. A crew of ~20, zero planning. DM me for dates${d.creatorCode ? ` or book with my code ${d.creatorCode}` : ""}.\n${AD}`,
      };
    },
  },
  {
    id: "winter-break",
    label: "Winter break: A or B",
    group: "ALL IN",
    desc: "Home for the holidays, or Southeast Asia with a crew. Made for US winter break.",
    needs: null,
    uses: ["photo"],
    accent: "cyan",
    build: (d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Winter break" },
        { t: "headline", lines: [{ text: "A or B?", hl: true }], size: 140 },
        {
          t: "rows",
          rows: [
            ["A", "Same couch. Same snow."],
            ["B", "Southeast Asia with a crew"],
          ],
        },
        { t: "photo", id: o.photo, tilt: 1.5 },
      ],
      footer: footer(o, null, d, true),
      caption: `Winter break plans: A or B? 🌴 DM me and I'll send the details.\n${AD}`,
    }),
  },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id);

/** What a template needs that isn't there yet, or null when it's good to go. */
export function missing(t: Template, d: StudioData): string | null {
  if (t.needs === "trip" && !d.trip) return `${d.uniShort}'s trip isn't on sale yet`;
  if (t.needs === "giveaway" && !d.giveaway) return `${d.uniShort}'s giveaway isn't live yet`;
  if (t.needs === "allin" && !d.allIn.length) return "No ALL IN trips are live right now";
  return null;
}

export { dayMonth };
