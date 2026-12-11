// The giveaway's ready-made stories: forty-odd designs, every one filled in with the ambassador's uni, link and
// the live draw dates. All the facts are the terms' (/terms): 7 free nights every month, a free trip every term,
// +1 to get in, +1 to follow, +3 a week for sharing the post, +5 for every mate (all doubled in launch week). Designs
// whose facts only hold some of the time (launch week, the last three days, November's "for you and a mate")
// hide themselves the rest of the time.

import { PHOTOS, type Block } from "@/lib/story-art";
import {
  AD,
  CREATOR_GIVEAWAY_FINE,
  GIVEAWAY_FINE,
  IG_LINE,
  footer,
  need,
  type StudioData,
  type Template,
} from "@/lib/story-templates";
import { GIVEAWAY_STORY_INFO } from "@/lib/giveaway-story-info";
import { ENTRY_VALUES, entryValue, shortDate } from "@/lib/student/shared";

export { GIVEAWAY_KINDS } from "@/lib/giveaway-story-info";

/** A design's name, row, sticker and best time: written once, in the file the Concierge reads too. */
const meta = (id: string) => {
  const m = GIVEAWAY_STORY_INFO.find((x) => x.id === id);
  if (!m) throw new Error(`No giveaway story called ${id}`);
  return { id, label: m.label, kind: m.kind, desc: m.desc, sticker: m.sticker, when: m.when };
};


const caption = (text: string) => `${text}\n${AD}\n${IG_LINE}`;
const fine: Block = { t: "fine", text: GIVEAWAY_FINE };
/** Who can win: "Exeter students", or "You" on a creator's own giveaway (Amber's), which anyone 18+ can enter. */
const Students = (d: StudioData) => (d.creator ? "You" : `${d.uniShort} students`);
/** Three letters for the boarding pass: EXE, LOU, BRI. */
const code = (uni: string) =>
  uni
    .replace(/[^A-Za-z]/g, "")
    .slice(0, 3)
    .toUpperCase() || "UNI";

/** Four destinations with a Mad Monkey photo each, for the grids. */
const FOUR = [
  ["film-koh-sdach-pier", "Cambodia"],
  ["film-ha-giang-mountains", "Vietnam"],
  ["film-coast", "Indonesia"],
  ["laos-vangvieng", "Laos"],
] as const;

type G = NonNullable<StudioData["giveaway"]>;
/** Every design here needs the uni's giveaway to be live. `uniOnly`: it only makes sense at a uni (lectures, uni vs
 *  uni), so a creator doesn't get it. A creator's designs carry their own fine print: anyone 18+ can enter. */
const gw = (
  t: Omit<Template, "group" | "needs" | "build"> & {
    uniOnly?: boolean;
    build: (g: G, d: StudioData, o: Parameters<Template["build"]>[1]) => ReturnType<Template["build"]>;
  },
): Template => {
  const { uniOnly, ...rest } = t;
  return {
    ...rest,
    group: "Giveaway",
    needs: "giveaway",
    ...(uniOnly || t.show ? { show: (d: StudioData) => !(uniOnly && d.creator) && (t.show?.(d) ?? true) } : {}),
    build: (d, o) => {
      const built = t.build(need(d.giveaway), d, o);
      if (!d.creator) return built;
      return { ...built, blocks: built.blocks.map((b) => (b.t === "fine" && b.text === GIVEAWAY_FINE ? { ...b, text: CREATOR_GIVEAWAY_FINE } : b)) };
    },
  };
};

export const GIVEAWAY_STORIES: Template[] = [
  // Launch & announce ---------------------------------------------------------
  gw({
    ...meta("gw-its-live"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-flag-crew",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: `${d.uniShort} × Mad Monkey` },
        { t: "headline", lines: d.creator ? [{ text: "It's" }, { text: "live.", hl: true }] : [{ text: `${d.uniShort},` }, { text: "it's live.", hl: true }] },
        { t: "photo", id: o.photo, tilt: -1.5 },
        {
          t: "rows",
          rows: [
            ["Every month", "7 free nights"],
            ["Every term", "A free trip"],
            ["To enter", "£0"],
          ],
        },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `IT'S LIVE 🚨 ${Students(d)} can win a free Mad Monkey trip every term, plus 7 free nights every month. Free to enter, takes 10 seconds: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-boarding-pass"),
    uses: ["photo"],
    accent: "cyan",
    photo: "film-sea-sunset",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Free to enter" },
        {
          t: "ticket",
          from: [code(d.uniShort), d.uniShort],
          to: ["SEA", "Southeast Asia"],
          rows: [
            ["Passenger", "You?"],
            ["Fare", "£0 to enter"],
            ["Next draw", g.monthDraw],
            ["Gate", "Link below"],
          ],
        },
        { t: "photo", id: o.photo, tilt: 1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Boarding pass to Southeast Asia: £0 ✈️ Mad Monkey are giving ${d.creator ? "away" : `${d.uniShort} students`} a free trip every term and 7 free nights every month. Enter free: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-launch-week"),
    uses: ["photo"],
    accent: "yellow",
    photo: "film-waterfall-crew",
    // Launch week (1 to 7 Nov 2026) for the first unis, then each new giveaway's own double week, its first week open.
    show: (d) => !!d.giveaway?.launchAhead || !!d.giveaway?.doubleWeek,
    build: (g, d, o) => ({
      blocks: [
        {
          t: "eyebrow",
          text: g.doubleWeek && !g.launchWeek ? `Double week · ends ${shortDate(new Date(`${g.doubleWeek.until}T12:00:00Z`))}` : g.launchWeek ? "Launch week · ends 7 Nov" : "Launch week · 1 to 7 Nov",
        },
        { t: "headline", lines: [{ text: "Double" }, { text: "entries.", hl: true }] },
        {
          t: "ladder",
          rungs: [
            [`+${ENTRY_VALUES.entered * 2}`, "Get in"],
            [`+${ENTRY_VALUES.referral * 2}`, "Every mate on your link"],
            [`+${ENTRY_VALUES.follow * 2}`, "Follow us"],
            [`+${ENTRY_VALUES.story * 2}`, "Share the post"],
          ],
        },
        { t: "photo", id: o.photo, tilt: -1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        g.doubleWeek && !g.launchWeek
          ? `DOUBLE WEEK 🚀 Until ${g.doubleWeek.label}, every entry counts double, and every mate who gets in on your link is worth ${ENTRY_VALUES.referral * 2}. Get in now: ${g.url}`
          : `LAUNCH WEEK 🚀 ${g.launchWeek ? "Until 7 November" : "From 1 to 7 November"}, every entry counts double, and every mate who gets in on your link is worth 10. Get in first: ${g.url}`,
      ),
    }),
  }),

  // The prizes ----------------------------------------------------------------
  gw({
    ...meta("gw-two-draws"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-sunset-backflip",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: d.creator ? `${d.uniShort} × Mad Monkey` : `${d.uniShort} students` },
        { t: "headline", lines: [{ text: "Two draws." }, { text: "Two chances.", hl: true }] },
        { t: "photo", id: o.photo, tilt: 1.5 },
        {
          t: "rows",
          rows: [
            ["Every month", g.withMate ? "7 nights for 2" : "7 free nights"],
            ["Every term", "A free trip"],
          ],
        },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Two draws, two chances 🎟️ 7 free nights at Mad Monkey every month${g.withMate ? " (November's are for you AND a mate)" : ""}, and a free trip every term. Enter once, you're in both: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-seven-nights"),
    uses: ["photo"],
    accent: "yellow",
    photo: "film-pool-day",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: `Drawn ${g.monthDraw}` },
        {
          t: "big",
          value: "7",
          label: "Free nights",
          sub: g.withMate ? "For you and a mate, a dorm bed each" : "A dorm bed at any Mad Monkey",
        },
        { t: "photo", id: o.photo, tilt: -1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `7 free nights at any Mad Monkey hostel${g.withMate ? ", for you AND a mate" : ""} 🛏️🌴 Drawn ${g.monthDraw}. Free to enter: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-any-trip"),
    uses: [],
    accent: "lime",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: `${g.termLabel} draw · ${g.termDraw}` },
        { t: "headline", lines: [{ text: "Any trip" }, { text: "you like.", hl: true }] },
        { t: "grid4", ids: FOUR.map((f) => f[0]), labels: FOUR.map((f) => f[1]) },
        { t: "text", text: "One free Mad Monkey trip, drawn every term. Flights not included.", size: 36 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Win ANY Mad Monkey trip you like 🌏 One's drawn every term, the next on ${g.termDraw}. Free to enter: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-plus-one"),
    uses: ["photo", "photoB"],
    accent: "pink",
    photo: "film-boat-party",
    photoB: "film-waterfall-lads",
    show: (d) => !!d.giveaway?.withMate,
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: `${g.monthName} only` },
        { t: "headline", lines: [{ text: "7 free nights" }, { text: "for you + a mate.", hl: true }], size: 100 },
        { t: "photos2", a: o.photo, b: o.photoB, la: "You", lb: "Your mate", mid: "+" },
        { t: "text", text: "Tag who you're taking 👇", size: 44 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `${g.monthName}'s prize is 7 free nights for you AND a mate 👯 Tag who you're taking. Free to enter: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-swap"),
    uses: ["photo"],
    accent: "cyan",
    photo: "film-boat-day",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Your call" },
        { t: "headline", lines: [{ text: "7 free nights" }, { text: "or $75 off.", hl: true }] },
        {
          t: "rows",
          rows: [
            ["Win", "7 free nights"],
            ["Or swap for", "$75 off ALL IN"],
          ],
        },
        { t: "photo", id: o.photo, tilt: 1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Win 7 free nights at Mad Monkey, or swap them for $75 off an ALL IN trip 🤝 Your call. Free to enter: ${g.url}`,
      ),
    }),
  }),

  // How to enter -----------------------------------------------------------------
  gw({
    ...meta("gw-three-steps"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-check-in",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "How to enter" },
        { t: "headline", lines: [{ text: "In" }, { text: "10 seconds.", hl: true }] },
        {
          t: "ladder",
          rungs: [
            ["1", "Tap the link"],
            ["2", "Name, WhatsApp and email"],
            ["3", "You're in both draws"],
          ],
        },
        { t: "photo", id: o.photo, tilt: -1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `How to enter: 1) tap the link 2) your first name, WhatsApp and email 3) you're in both draws. That's it ✅ ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-max-entries"),
    uses: ["photo"],
    accent: "yellow",
    photo: "film-river-jump",
    build: (g, d, o) => {
      const a = entryValue("entered", undefined, g.opened);
      const b = a + entryValue("follow", undefined, g.opened);
      const c = b + entryValue("story", undefined, g.opened);
      return {
        blocks: [
          { t: "eyebrow", text: "One entry is the floor" },
          { t: "headline", lines: [{ text: "Stack your" }, { text: "entries.", hl: true }] },
          {
            t: "meter",
            steps: [
              ["Get in", a],
              ["Follow us", b],
              ["Share the post", c],
              ["3 mates in", c + 3 * g.perMate],
            ],
          },
          { t: "photo", id: o.photo, tilt: 1 },
          fine,
        ],
        footer: footer(o, g.url, d),
        caption: caption(
          `One entry is the floor, not the ceiling 📈 Get in (+${entryValue("entered", undefined, g.opened)}), follow @madmonkeyhostels (+${entryValue("follow", undefined, g.opened)}), share the weekly post (+${entryValue("story", undefined, g.opened)}), and every mate on your link is +${g.perMate}. ${g.url}`,
        ),
      };
    },
  }),
  gw({
    ...meta("gw-checklist"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-beach-volleyball",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Giveaway checklist" },
        {
          t: "checks",
          items: [
            { text: `Get in (+${entryValue("entered", undefined, g.opened)})`, done: true },
            { text: `Follow @madmonkeyhostels (+${entryValue("follow", undefined, g.opened)})` },
            { text: `Share the weekly post (+${entryValue("story", undefined, g.opened)})` },
            { text: `Send your link round (+${g.perMate} a mate)` },
          ],
        },
        { t: "photo", id: o.photo, tilt: -1.5 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Giveaway checklist ✅ Get in, follow @madmonkeyhostels, share the weekly post to your story, send your link to the group chat. Each one's more entries: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-is-it-legit"),
    uses: ["photo"],
    accent: "cyan",
    photo: "film-flag-crew",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Is it legit?" },
        {
          t: "rows",
          rows: [
            ["Cost", "Free"],
            ["Who", d.creator ? "Anyone 18+" : `18+ ${d.uniShort} students`],
            ["Takes", "10 seconds"],
            ["Next draw", g.monthDraw],
          ],
        },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "text", text: "Anything else? Ask me 👇", size: 42 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Yes it's legit 😂 Free, 18+${d.creator ? "" : ` ${d.uniShort} students`}, takes 10 seconds, next draw ${g.monthDraw}. Ask me anything: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-myth-fact"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-koh-sdach-sunrise",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "Myth vs" }, { text: "fact.", hl: true }] },
        {
          t: "rows",
          rows: [
            ["Myth", "There's a catch"],
            ["Fact", "Free, no purchase"],
            ["Myth", "Nobody wins"],
            ["Fact", "A winner every month"],
            ["Myth", "You have to book"],
            ["Fact", "You don't"],
          ],
        },
        { t: "photo", id: o.photo, tilt: -1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Myth: there's a catch. Fact: it's free, no purchase, and there's a winner every month and every term 🏆 ${g.url}`,
      ),
    }),
  }),

  // Countdowns -----------------------------------------------------------------
  gw({
    ...meta("gw-calendar"),
    uses: ["photo"],
    accent: "yellow",
    photo: "film-sea-sunset",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Mark it" },
        {
          t: "calendar",
          year: g.drawYear,
          month: g.drawMonthNum,
          mark: g.drawDay,
          label: "7 nights draw",
        },
        { t: "text", text: `${g.daysToMonthDraw} days to get your entries in.`, size: 44 },
        { t: "photo", id: o.photo, tilt: 1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Mark it 🗓️ The 7 free nights draw is ${g.monthDraw}. ${g.daysToMonthDraw} days to get in: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-ticker"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-volcano-sunset",
    build: (g, d, o) => ({
      blocks: [
        { t: "ticker", text: `Draw closes ${g.monthDraw}` },
        { t: "big", value: String(g.daysToMonthDraw), label: "Days left", sub: "7 free nights" },
        { t: "photo", id: o.photo, tilt: -1 },
        { t: "ticker", text: "Free to enter" },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`${g.daysToMonthDraw} days left 👀 The 7 free nights draw closes ${g.monthDraw}. ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-last-chance"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-pov-sea",
    show: (d) => !!d.giveaway && d.giveaway.hoursToMonthClose <= 72,
    build: (g, d, o) => {
      const tonight = g.hoursToMonthClose < 24;
      return {
        blocks: [
          { t: "eyebrow", text: "7 free nights" },
          { t: "headline", lines: [{ text: "Last" }, { text: "chance.", hl: true }] },
          {
            t: "big",
            value: tonight ? "TONIGHT" : String(Math.ceil(g.hoursToMonthClose / 24)),
            label: tonight ? "Closes" : "Days left",
            sub: `Closes 23:59, ${g.monthDraw}`,
          },
          { t: "photo", id: o.photo, tilt: 1 },
          fine,
        ],
        footer: footer(o, g.url, d),
        caption: caption(
          `LAST CHANCE ⏰ The 7 free nights draw closes at 23:59${tonight ? " tonight" : ` on ${g.monthDraw}`}. Takes 10 seconds: ${g.url}`,
        ),
      };
    },
  }),
  gw({
    ...meta("gw-trip-countdown"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-helmet",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: `${g.termLabel} free trip` },
        { t: "big", value: String(g.daysToTermDraw), label: "Days to win a trip", sub: g.termDraw },
        { t: "photo", id: o.photo, tilt: -1.5 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `${g.daysToTermDraw} days until ${d.creator ? "one of you" : `a ${d.uniShort} student`} could win a free Mad Monkey trip 🌴 Drawn ${g.termDraw}: ${g.url}`,
      ),
    }),
  }),

  // Mates & tags ------------------------------------------------------------------
  gw({
    ...meta("gw-tag-crew"),
    uses: ["photo"],
    accent: "cyan",
    photo: "film-waterfall-crew",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "Tag your" }, { text: "travel crew.", hl: true }] },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "text", text: `Every mate who gets in on your link: +${g.perMate} entries for you.`, size: 40 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Tag your travel crew 👇 Every mate who gets in on your link is +${g.perMate} entries for you. ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-you-and-who"),
    uses: ["photo", "photoB"],
    accent: "pink",
    photo: "film-boat-party",
    photoB: "film-ha-giang-selfie",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "You +" }, { text: "who?", hl: true }], size: 130 },
        { t: "photos2", a: o.photo, b: o.photoB, la: "You", lb: "?", mid: "+" },
        { t: "text", text: `Tag them 👇 Each mate on your link: +${g.perMate}.`, size: 42 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`You + who? 👀 Tag them. Every mate who gets in on your link is +${g.perMate} entries: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-flat"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-cheers",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "Get your flat" }, { text: "in tonight.", hl: true }] },
        {
          t: "ladder",
          rungs: [
            ["1", `Mate = +${g.perMate} entries`],
            ["3", `Mates = +${3 * g.perMate} entries`],
            ["6", `Mates = +${6 * g.perMate} entries`],
          ],
        },
        { t: "photo", id: o.photo, tilt: -1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(
        `Get your whole flat in tonight 🏠 Every mate on your link is +${g.perMate} entries. Six mates = +${6 * g.perMate}. ${g.url}`,
      ),
    }),
  }),

  // Polls & quizzes ------------------------------------------------------------
  gw({
    ...meta("gw-beach-or-mountains"),
    uses: ["photo", "photoB"],
    accent: "lime",
    photo: "cambodia-kohrong",
    photoB: "film-ha-giang-mountains",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "If you won" },
        { t: "headline", lines: [{ text: "Beach or" }, { text: "mountains?", hl: true }] },
        { t: "photos2", a: o.photo, b: o.photoB, la: "Beach", lb: "Mountains" },
        { t: "text", text: "Vote 👇 then enter free.", size: 42 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`If you won a free trip: beach or mountains? 🏝️⛰️ Vote, then enter: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-first-stop"),
    uses: [],
    accent: "yellow",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "Pick your" }, { text: "first stop.", hl: true }] },
        { t: "grid4", ids: FOUR.map((f) => f[0]), labels: FOUR.map((f, i) => `${"ABCD"[i]} · ${f[1]}`) },
        { t: "text", text: "Vote 👇 Win a trip to any of them.", size: 40 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Pick your first stop: Cambodia, Vietnam, Indonesia or Laos? Win a trip to any of them: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-guess-where"),
    uses: ["photo"],
    accent: "cyan",
    photo: "film-underwater",
    build: (g, d, o) => {
      const dest = PHOTOS.find((p) => p.id === o.photo)?.dest ?? "Any";
      const known = ["Cambodia", "Vietnam", "Indonesia", "Laos", "Philippines"].includes(dest);
      const options = known
        ? [dest, ...["Cambodia", "Vietnam", "Indonesia", "Laos"].filter((x) => x !== dest).slice(0, 2)].sort()
        : ["Cambodia", "Vietnam", "Indonesia"];
      return {
        blocks: [
          { t: "headline", lines: [{ text: "Guess" }, { text: "where 👀", hl: true }] },
          { t: "photo", id: o.photo, tilt: -1 },
          { t: "rows", rows: options.map((x, i) => ["ABC"[i]!, x] as [string, string]) },
          fine,
        ],
        footer: footer(o, g.url, d),
        caption: caption(
          `${known ? `It's ${dest}! ` : ""}Guess where 👀 Then enter to win a trip to Southeast Asia, free: ${g.url}`,
        ),
      };
    },
  }),
  gw({
    ...meta("gw-rate-view"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-volcano-sunset",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "Rate this" }, { text: "view.", hl: true }] },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "text", text: "Slide 👇 then enter to win a trip there.", size: 42 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Rate this view 1 to 10 😍 Then enter to win a trip there: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-would-you-rather"),
    uses: ["photo"],
    accent: "yellow",
    photo: "film-sunset-water",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Would you rather" },
        {
          t: "rows",
          rows: [
            ["A", "A week in the library"],
            ["B", "7 nights in Asia, free"],
          ],
        },
        { t: "photo", id: o.photo, tilt: -1 },
        { t: "text", text: "Vote 👇 B is free to enter.", size: 42 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`A week in the library, or 7 free nights in Southeast Asia? 📚🌴 B is free to enter: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-ask-me"),
    uses: ["photo"],
    accent: "cyan",
    photo: "film-ha-giang-selfie",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "Got questions" }, { text: "about the giveaway?", hl: true }], size: 96 },
        { t: "photo", id: o.photo, tilt: 1.5 },
        { t: "text", text: "Drop them below 👇 I'll answer every one.", size: 42 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Questions about the giveaway? Ask me anything 👇 ${g.url}`),
    }),
  }),

  // Just for fun -------------------------------------------------------------------
  gw({
    ...meta("gw-notes"),
    uses: ["photo"],
    accent: "yellow",
    photo: "film-palms",
    build: (g, d, o) => ({
      blocks: [
        {
          t: "note",
          title: "Where I'd spend 7 free nights",
          lines: ["Gili T, Indonesia 🐢", "Hoi An, Vietnam 🏮", "Vang Vieng, Laos 🎈", "Panglao, Philippines 🌴", "Entering takes 10 seconds ↓"],
        },
        { t: "photo", id: o.photo, tilt: -1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`My 7 free nights wishlist 📝 Mad Monkey are giving one away every month. Free to enter: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-search"),
    uses: ["photo"],
    accent: "cyan",
    photo: "film-coast",
    build: (g, d, o) => ({
      blocks: [
        {
          t: "search",
          q: "free trip to asia as a student",
          results: ["mad monkey giveaway free to enter", "7 free nights every month", `${d.uniShort.toLowerCase()} free trip giveaway`],
        },
        { t: "text", text: "Saved you a search. Link below 👇", size: 44 },
        { t: "photo", id: o.photo, tilt: 1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Saved you a Google 😌 ${Students(d)} can win a free trip every term: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-group-chat"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-boat-party",
    build: (g, d, o) => ({
      blocks: [
        {
          t: "chat",
          title: "Flat 4 🏠",
          msgs: [
            { text: "is this mad monkey giveaway legit" },
            { me: true, text: "yeah it's free, took me 10 seconds" },
            { text: "what do you actually win" },
            { me: true, text: "a free trip every term and 7 free nights every month" },
            { text: "say less" },
          ],
        },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "text", text: "Your turn. Link below 👇", size: 44 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`The group chat after I sent the link 😂 Free to enter: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-receipt"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-sea-sunset",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Your receipt" },
        {
          t: "receipt",
          title: "Mad Monkey",
          rows: [
            ["Entering", "£0.00"],
            ["Following us", "£0.00"],
            ["Getting mates in", "£0.00"],
            ["A shot at a free trip", "priceless"],
          ],
          total: ["TOTAL", "£0.00"],
        },
        { t: "photo", id: o.photo, tilt: -1 },
        { t: "text", text: "No purchase necessary. Ever.", size: 40 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`The receipt 🧾 Entering Mad Monkey's free trip giveaway: £0.00. ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-pov"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-sunset-backflip",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "POV:" }, { text: "you actually", hl: true }, { text: "entered.", hl: true }], size: 104 },
        { t: "photo", id: o.photo, tilt: -1 },
        { t: "text", text: "Free. 10 seconds. Link below.", size: 42 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`POV: you're the one who actually entered 🤭 Free trip every term, 7 free nights every month: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-brb"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-pov-sea",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "BRB," }, { text: "entering a", hl: true }, { text: "giveaway.", hl: true }], size: 108 },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "chips", items: ["Free", "10 seconds", "Trip every term"] },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`BRB, entering a giveaway 🏃 Free trip every term${d.creator ? "" : ` for ${d.uniShort} students`}: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-green-flags"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-beach-volleyball",
    build: (g, d, o) => ({
      blocks: [
        {
          t: "note",
          title: "Green flags 🟢",
          lines: ["Free to enter", "No purchase, ever", "A winner every month", "A free trip every term", "Your mates get you more entries"],
        },
        { t: "photo", id: o.photo, tilt: 1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Only green flags here 🟢 Free, no purchase, a winner every month: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-hostel-dog"),
    uses: ["photo"],
    accent: "yellow",
    photo: "film-hostel-dog",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "He wants you" }, { text: "to enter.", hl: true }] },
        { t: "photo", id: o.photo, tilt: -1.5 },
        { t: "text", text: "Free, 10 seconds. Do it for him 🐶", size: 44 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Do it for him 🐶 Free to enter, 10 seconds: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-breaking"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-foam-party",
    build: (g, d, o) => ({
      blocks: [
        { t: "ticker", text: "Breaking news" },
        { t: "headline", lines: [{ text: Students(d) }, { text: "can win a free trip.", hl: true }], size: 96 },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "ticker", text: "Free to enter" },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`🚨 BREAKING: ${Students(d)} can win a free Mad Monkey trip every term. Free to enter: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-lecture"),
    uniOnly: true,
    uses: ["photo"],
    accent: "cyan",
    photo: "film-boat-sax",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "9am lecture?" },
        { t: "headline", lines: [{ text: "Daydream" }, { text: "productively.", hl: true }] },
        { t: "photo", id: o.photo, tilt: -1 },
        { t: "text", text: "Enter a free trip giveaway before the slides end.", size: 40 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Boring lecture? Daydream productively 😴➡️🌴 Free trip giveaway: ${g.url}`),
    }),
  }),

  // Seasonal ---------------------------------------------------------------------
  gw({
    ...meta("gw-revision"),
    uses: ["photo"],
    accent: "cyan",
    photo: "film-sea-float",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: "Revision break" },
        { t: "headline", lines: [{ text: "10-second" }, { text: "break.", hl: true }] },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "text", text: "Enter, then back to the books 📚", size: 44 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Revision break: 10 seconds 📚 Enter the free trip giveaway, then back to it: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-christmas"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-koh-sdach-pier",
    build: (g, d, o) => ({
      blocks: [
        { t: "headline", lines: [{ text: "All I want" }, { text: "for Christmas" }, { text: "is a whole holiday.", hl: true }], size: 100 },
        { t: "photo", id: o.photo, tilt: -1 },
        { t: "rows", rows: [["The Christmas Trip Giveaway", g.termDraw], ["Already booked?", "Win and you're refunded"]] },
        fine,
      ],
      footer: footer(o, g.url, d),
      // The Christmas Trip Giveaway (giveaway.ts christmasTrip): the autumn free-trip draw, drawn on Christmas Day.
      caption: caption(
        `All I want for Christmas is a whole holiday 🎄 Win any Mad Monkey trip you like, drawn ${g.termDraw}. Already booked? If you win, they refund you. Free to enter: ${g.url}`,
      ),
    }),
  }),
  gw({
    ...meta("gw-new-year"),
    uses: ["photo"],
    accent: "yellow",
    photo: "film-ha-giang-mountains",
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: `${g.newYear} goals` },
        { t: "headline", lines: [{ text: "New year." }, { text: "New stamps.", hl: true }] },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "text", text: "Start it with a free trip. Free to enter 👇", size: 42 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`${g.newYear}: new year, new passport stamps 🛂 Start with a free trip: ${g.url}`),
    }),
  }),

  // Proof it's working --------------------------------------------------------------
  gw({
    ...meta("gw-signups"),
    uses: ["photo"],
    accent: "lime",
    photo: "film-flag-crew",
    show: (d) => (d.giveaway?.signups ?? 0) >= 10,
    build: (g, d, o) => ({
      blocks: [
        { t: "big", value: String(g.signups ?? 0), label: d.creator ? "people are in" : `${d.uniShort} students are in`, sub: "Are you?" },
        { t: "photo", id: o.photo, tilt: -1 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`${g.signups} ${d.creator ? "people" : `${d.uniShort} students`} are already in 👀 Are you? ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-uni-vs-uni"),
    uniOnly: true,
    uses: [],
    accent: "yellow",
    show: (d) => (d.giveaway?.standings.filter((r) => r.value > 0).length ?? 0) >= 3,
    build: (g, d, o) => ({
      blocks: [
        { t: "eyebrow", text: `Uni vs uni · ${g.monthName}` },
        { t: "headline", lines: [{ text: `Get ${d.uniShort}` }, { text: "to the top.", hl: true }], size: 100 },
        { t: "bars", rows: g.standings.slice(0, 6) },
        { t: "text", text: "Sign-ups this month. Every one counts 👇", size: 38 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`Uni vs uni 🏆 Help get ${d.uniShort} to the top this month: ${g.url}`),
    }),
  }),
  gw({
    ...meta("gw-traveller"),
    uses: ["photo"],
    accent: "pink",
    photo: "film-waterfall-crew",
    build: (g, d, o) => ({
      blocks: [
        {
          t: "quote",
          text: "I met 15 amazing girls who will be friends for life. There is no going back once you do a monkey trip.",
          by: "Mia, 24 · Mad Monkey traveller",
        },
        { t: "photo", id: o.photo, tilt: 1 },
        { t: "text", text: "Win a trip like Mia's. Free to enter 👇", size: 40 },
        fine,
      ],
      footer: footer(o, g.url, d),
      caption: caption(`"There is no going back once you do a monkey trip." Mia, 24 🌴 Win one, free: ${g.url}`),
    }),
  }),
];
