// What goes on the stories at the top of Ready to post (Ewan, 20 Nov 2026: "make the content ... next level"):
// stories that start chats, The Reveal, live numbers and selfie stories, each with the sticker to add and the message
// to send everyone who answers, plus three reel recipes and today's pick. All of it comes from the ambassador's own trip,
// so nothing is made up: the price, the weekly amount, the spots and the days are the live trip's, the moments come
// from its day-by-day plan (itineraries.ts). Pure, so it's tested (story-kit.test.ts); slap.ts draws the stories.

import { TAG_STEP, goodTime } from "@/lib/good-times";
import type { SlapLine, SlapSpec, SlapTheme } from "@/lib/slap";
import type { Snap } from "@/lib/snap";
import { PHOTOS, type Photo } from "@/lib/story-art";
import {
  DEPOSIT_PENCE,
  ENTRY_VALUES,
  christmasTrip,
  gbp,
  type Itinerary,
} from "@/lib/student/shared";

/** The ambassador's trip, as the kit needs it. Built from the live trip page (Marketing.tsx). */
export type KitTrip = {
  /** The uni's short name, or the creator's first name on a creator's own trip. */
  uni: string;
  creator: boolean;
  destination: string;
  days: number;
  route: string[];
  /** "2027-06-12". */
  departs: string;
  price: string;
  /** "£13.80": the exact weekly amount today. */
  weeklyLabel: string;
  /** "£13.80 a week", or "less than £10 a week". */
  weekly: string;
  underTen: boolean;
  spotsLeft: number;
  spotsTotal: number;
  /** Students who've paid a deposit (not the ambassador's held place). */
  sold: number;
  url: string;
  /** The ambassador's first name, for "Eva's going. Are you?". Empty if we don't have it. */
  first: string;
  itinerary: Itinerary | null;
  /** US ambassadors: no drinks in shot (many US students are under 21). */
  avoidDrinks: boolean;
  /** Their giveaway page, for the Christmas Trip Giveaway story. Absent while their giveaway isn't live. */
  giveawayUrl?: string | null;
};

export type Sticker = {
  kind: "Poll" | "Quiz" | "Question box" | "Emoji slider";
  text: string;
  options?: string[];
};

export type KitStory = {
  id: string;
  group: "chat" | "reveal" | "live" | "selfie" | "christmas" | "giveaway";
  title: string;
  /** One line: why this one works. */
  why: string;
  sticker?: Sticker;
  /** What to do, in order, after saving it. */
  steps: string[];
  /** The message to send everyone who answers or replies. */
  dm: string;
  /** The link for the link sticker, when it isn't their trip's (the giveaway story's is their giveaway page). */
  link?: string;
  spec: SlapSpec;
};

export type Recipe = {
  id: string;
  title: string;
  why: string;
  shots: string[];
  onScreen: string[];
  sound: string;
  caption: string;
};

const AD = "#ad @madmonkeyhostels ambassador";
const deposit = () => gbp(DEPOSIT_PENCE);

/** How the trip reads in a sentence: "with Liverpool" / "with me", "Liverpool's" / "my", the tape's "Liverpool uni trip". */
function voice(t: KitTrip) {
  return {
    with: t.creator ? "me" : t.uni,
    whose: t.creator ? "my" : `${t.uni}'s`,
    tag: t.creator ? `${t.uni}'s trip` : `${t.uni} uni trip`,
  };
}

const monthYear = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
const month = (iso: string) =>
  new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });

/** Nothing sombre gets the party treatment: the S21 and Killing Fields visit stays off the reveals. */
const SOMBRE = /\bS21\b|killing fields|genocide|memorial|war museum/i;

/** The trip's own photos (story-art.ts PHOTOS), then the ones that suit anywhere. */
function photosFor(dest: string): Photo[] {
  return [...PHOTOS.filter((p) => p.dest === dest), ...PHOTOS.filter((p) => p.dest === "Any")];
}

/** Photos that only suit a moment that asks for them: the burger for food, the dog and the check-in desk for little else. */
const NICHE = /burger|hostel-dog|check-in/;

/**
 * Hands out a trip's photos with no repeats inside one set of stories. Each hint is tried in turn for the first unused
 * photo it names; with no match it's the next unused one, `from` along: the trip's own first, drinks last, so a drink
 * in hand only leads where the moment is a party. US ambassadors get no drinks in shot at all (many US students are
 * under 21), as in Story Studio.
 */
function photoPicker(t: Pick<KitTrip, "destination" | "avoidDrinks">, from = 0, skip?: RegExp) {
  const rank = (p: Photo) => (p.drinks ? 2 : NICHE.test(p.id) ? 1 : 0);
  const all = photosFor(t.destination).filter(
    (p) => !(t.avoidDrinks && p.drinks) && !(skip && skip.test(`${p.id} ${p.label}`)),
  );
  const pool = [0, 1, 2].flatMap((r) => {
    const group = all.filter((p) => rank(p) === r);
    const k = group.length ? from % group.length : 0;
    return [...group.slice(k), ...group.slice(0, k)];
  });
  const used = new Set<string>();
  return (...hints: (RegExp | undefined)[]) => {
    const free = pool.filter((p) => !used.has(p.src));
    const left = free.length ? free : pool;
    let hit: Photo | undefined;
    for (const h of hints) hit ??= h && left.find((p) => h.test(`${p.id} ${p.label}`));
    hit ??= left[0]!;
    used.add(hit.src);
    return hit.src;
  };
}

/** The poll on "this or that": two things on each trip, both real, and the photo that suits them. */
const PAIRS: Record<string, [string, string, RegExp]> = {
  Indonesia: ["Boat party", "Surf camp", /boat/i],
  Cambodia: ["Boat party", "Jungle rave", /boat-party/i],
  Vietnam: ["Ha Giang Loop", "Bay cruise", /ha-giang|loop/i],
  Thailand: ["Tubing", "Elephants", /tubing/i],
};

/** Splits a title into two lines of about the same length, for the big headline. */
export function twoLines(title: string): [string, string] {
  const words = title.trim().split(/\s+/);
  if (words.length < 2) return [title, ""];
  let best = 1;
  let bestDiff = Infinity;
  for (let i = 1; i < words.length; i++) {
    const diff = Math.abs(words.slice(0, i).join(" ").length - words.slice(i).join(" ").length);
    if (diff < bestDiff) {
      best = i;
      bestDiff = diff;
    }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

const stepsFor = (s: Sticker | null, extra: string[] = []) => [
  "Save it, then post it to your story.",
  ...(s
    ? [
        `Add a ${s.kind.toLowerCase()} sticker in the space in the middle: "${s.text}"${s.options ? `, with ${s.options.map((o) => `"${o}"`).join(" and ")}` : ""}.`,
      ]
    : []),
  "Add a link sticker with your trip link in the space at the bottom.",
  TAG_STEP,
  ...extra,
];

/** Every story tags Mad Monkey, so they see it (Kyle Kenny, 11 Dec 2026): after the link sticker, or after posting. */
export function tagged(s: KitStory): KitStory {
  if (s.steps.includes(TAG_STEP)) return s;
  const at = s.steps.findIndex((x) => /link sticker/i.test(x));
  const i = at >= 0 ? at + 1 : Math.min(1, s.steps.length);
  return { ...s, steps: [...s.steps.slice(0, i), TAG_STEP, ...s.steps.slice(i)] };
}

const FOLLOW_UP =
  "The next day, open your story's viewers and message everyone who answered with the message below. A chat is how a maybe becomes one of your crew.";

/** The quiz: the real weekly amount and two bigger guesses, rounded to £5, so the real one always looks the best. */
export function priceOptions(t: Pick<KitTrip, "weeklyLabel" | "underTen">) {
  const answer = t.underTen ? "Under £10 a week" : `${t.weeklyLabel} a week`;
  const real = t.underTen ? 10 : Number(t.weeklyLabel.replace(/[^0-9.]/g, "")) || 10;
  const up = (x: number) => Math.ceil(x / 5) * 5;
  const low = up(real * 2.5);
  const high = Math.max(up(real * 4), low + 10);
  return { answer, options: [`£${high} a week`, answer, `£${low} a week`] };
}

export function chatStories(t: KitTrip): KitStory[] {
  const v = voice(t);
  const tape = [v.tag, t.destination, `${t.days} days`];
  const route = t.route.join(" → ");
  const out: KitStory[] = [];
  const pick = photoPicker(t);
  const pair = PAIRS[t.destination];
  // The pair's photo first, so the one that suits it isn't already taken.
  const pairPhoto = pair ? pick(pair[2]) : "";

  const poll: Sticker = {
    kind: "Poll",
    text: "Would you go?",
    options: ["YES 🙋", "TELL ME MORE 👀"],
  };
  out.push({
    id: "would-you-go",
    group: "chat",
    title: "Would you go?",
    why: "One tap to answer, and everyone who taps is someone to message.",
    sticker: poll,
    steps: stepsFor(poll, [FOLLOW_UP]),
    dm: `Hey! Saw you voted on my story 🙌 It's ${t.days} days in ${t.destination} with ${v.with}: ${route}. ${deposit()} holds your spot, then it's ${t.weekly}. Everything's here: ${t.url} Who would you bring?`,
    spec: {
      theme: "purple",
      photo: pick(),
      tape,
      burst: "VOTE",
      burstSize: 120,
      head: [{ text: "Would" }, { text: "you go?" }],
      pill: `${t.days} days in ${t.destination} with ${v.with}`,
      gap: 360,
      cta: "Vote yes and I'll send you the details",
    },
  });

  const { answer, options } = priceOptions(t);
  const quiz: Sticker = { kind: "Quiz", text: "How much a week is the trip?", options };
  out.push({
    id: "price-quiz",
    group: "chat",
    title: "Guess the price",
    why: `Everyone guesses high. The real answer, ${answer.toLowerCase()}, does the selling.`,
    sticker: quiz,
    steps: stepsFor(quiz, [`Mark "${answer}" as the right answer.`, FOLLOW_UP]),
    dm: `You played my quiz 😄 The answer: it's ${t.weekly} after the ${deposit()} deposit, for ${t.days} days in ${t.destination} with every bed, transfer and activity sorted. Have a look: ${t.url}`,
    spec: {
      theme: "orange",
      photo: pick(/crew|volleyball|pool-day|foam/i),
      tape,
      burst: "QUIZ",
      burstSize: 120,
      head: [{ text: "Guess" }, { text: "the price" }],
      pill: `${t.days} days in ${t.destination}, all sorted`,
      gap: 380,
      cta: "The answer's in my link ↓",
    },
  });

  if (pair) {
    const [a, b] = pair;
    const pick: Sticker = {
      kind: "Poll",
      text: "Which one?",
      options: [a.toUpperCase(), b.toUpperCase()],
    };
    out.push({
      id: "this-or-that",
      group: "chat",
      title: `${a} or ${b.toLowerCase()}?`,
      why: "Easy to answer, and both answers are on the trip.",
      sticker: pick,
      steps: stepsFor(pick, [FOLLOW_UP]),
      dm: `Good pick! Both are on the trip 😄 ${t.days} days in ${t.destination}, and ${deposit()} holds your spot: ${t.url}`,
      spec: {
        theme: "magenta",
        photo: pairPhoto,
        tape,
        burst: "PICK\nONE",
        head: [{ text: a }, { text: `or ${b}?` }],
        pill: "Which would you pick?",
        gap: 330,
        cta: "Both are on the trip ↓",
      },
    });
  }

  const ask: Sticker = {
    kind: "Question box",
    text: `Ask me anything about ${v.whose} ${t.destination} trip`,
  };
  out.push({
    id: "ask-me",
    group: "chat",
    title: "Ask me anything",
    why: "Every question is a chat started, and a chance to answer the one thing holding them back.",
    sticker: ask,
    steps: stepsFor(ask, [
      "Answer each question in a DM, not on your story: a chat is how a maybe becomes one of your crew.",
      "Not sure of an answer? Ask the Concierge (the Ask button) and it'll tell you.",
    ]),
    dm: `Thanks for the question! Here's everything about the trip: ${t.url} ${deposit()} holds your spot, then it's ${t.weekly}.`,
    spec: {
      theme: "teal",
      photo: pick(/selfie|boat-day|backflip/i),
      tape,
      burst: "ASK\nME",
      head: [{ text: "Ask me" }, { text: "anything" }],
      pill: `About ${v.whose} ${t.destination} trip`,
      gap: 360,
      cta: "I'll answer every one",
    },
  });

  const slider: Sticker = { kind: "Emoji slider", text: "How ready are you?" };
  out.push({
    id: "how-ready",
    group: "chat",
    title: "How ready are you?",
    why: "A slide takes a second, and anyone who slides it all the way is ready to hear more.",
    sticker: slider,
    steps: stepsFor(slider, ["Pick the 🔥 emoji for the slider.", FOLLOW_UP]),
    dm: `Love the energy 🔥 Here's the plan: ${t.days} days in ${t.destination}, ${deposit()} holds your spot, then it's ${t.weekly}. ${t.url} Want the day by day?`,
    spec: {
      theme: "gold",
      photo: pick(/sunrise|sunset|mountains|palms|coast/i),
      tape,
      burst: "SLIDE\nIT",
      head: [{ text: "How ready" }, { text: "are you?" }],
      pill: `For ${t.days} days in ${t.destination}`,
      gap: 300,
      cta: "Slide it and I'll send you the plan",
    },
  });
  return out;
}

const THEMES: SlapTheme[] = ["purple", "teal", "magenta", "orange", "gold"];

/** Which photos suit a moment, by what it is, best first: "Mad Monkey boat party" gets the boat, "Pizza night" the food. */
const HINTS: [RegExp, RegExp[]][] = [
  [/volleyball/i, [/volleyball/i]],
  [/boat party/i, [/boat-party/i, /boat/i]],
  [/cruise|boat/i, [/sea-sunset|sunset-water/i, /boat/i]],
  [/foam/i, [/foam/i]],
  [/snorkel|manta|underwater/i, [/underwater/i, /sea-float/i, /pov-sea/i]],
  [/batur|volcano|sunrise/i, [/volcano/i, /sunrise/i]],
  [/surf|beach|island|kayak|paddle/i, [/coast|backflip|kohrong|beach|palms|pov-sea/i]],
  [/pool/i, [/pool/i]],
  [/pub crawl|bar crawl|night out/i, [/pubcrawl/i, /cambodia-2/i, /night/i]],
  [/party|karaoke|quiz|bingo/i, [/pubcrawl/i, /cambodia-2/i, /night/i, /party/i]],
  [/pizza|dinner|food|bbq|brunch/i, [/burger/i, /long-table/i]],
  [/rave|nestival/i, [/kohrong/i, /party/i]],
  [/loop|ha giang|pass|bike/i, [/ha-giang|helmet|flag/i]],
  [/waterfall/i, [/waterfall/i]],
  [/temple|angkor|tour|village|market/i, [/sunrise|palms|pier|coast|mountains/i]],
];
/** Every photo a moment's rules name, best first: "BBQ & pool party" tries a pool, then the party, then the food. */
function hintsFor(text: string): RegExp[] {
  return HINTS.filter(([moment]) => moment.test(text)).flatMap(([, photos]) => photos);
}

/** Leads too flat to reveal a day with. */
const DULL = /^welcome drinks?$|^homestay$|check.?in/i;
/** Drinking leads and lines, left off for US ambassadors (many US students are under 21). */
const DRINKY = /pub crawl|bar crawl|\bdrinks?\b|beer|bia hoi|booze|cocktail|white party/i;
const FILLER = new Set([
  "day",
  "days",
  "last",
  "one",
  "two",
  "three",
  "first",
  "final",
  "the",
  "a",
  "an",
  "and",
  "of",
  "more",
  "another",
]);
/** What a lead is about, so "Surf camp day 2" and "Last surf camp day" count as the same as "Surf camp day 1". */
const about = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w) && !/^\d+$/.test(w))
    .sort()
    .join(" ");

/**
 * The Reveal: a day of the trip each week, from its day-by-day plan. Days with nothing on are skipped, and so is a day
 * with nothing new: each one leads with something no earlier day has, from what's included, else a short line of its
 * plan ("Beach fishing" on the day that repeats the sunset cruise).
 */
export function revealStories(t: KitTrip): KitStory[] {
  const off = (x: string) => SOMBRE.test(x) || (t.avoidDrinks && DRINKY.test(x));
  const led = new Set<string>();
  const days = (t.itinerary?.days ?? []).flatMap((d) => {
    const picks = (d.included ?? []).filter((x) => !off(x));
    if (!picks.length) return [];
    const sentences = d.line
      .split(/(?<=\.)\s+/)
      .map((x) => x.replace(/\.$/, "").trim())
      .filter((x) => x && !off(x));
    const lead = [...picks, ...sentences.filter((x) => x.length <= 28)].find(
      (x) => !DULL.test(x) && about(x) && !led.has(about(x)),
    );
    if (!lead) return [];
    led.add(about(lead));
    return [{ ...d, lead, rows: sentences.slice(0, 3) }];
  });
  const pick = photoPicker(t);
  return days.map((d, i) => {
    const [l1, l2] = twoLines(d.lead);
    const last = i === days.length - 1;
    return {
      id: `reveal-${d.day}`,
      group: "reveal" as const,
      title: `Day ${d.day}: ${d.lead}`,
      why: "Post one a week, in order. People start looking forward to the next one, and to the trip.",
      steps: stepsFor(null, ["Post the next day a week later."]),
      dm: `Day ${d.day} is one of the best bits 😄 Every day of the trip is in here: ${t.url}`,
      spec: {
        theme: THEMES[i % THEMES.length]!,
        photo: pick(...hintsFor(d.lead)),
        tape: ["The reveal", `Day ${d.day}`, t.destination],
        burst: `DAY\n${d.day}`,
        burstSize: 130,
        head: [{ text: l1 }, { text: l2 || d.place }],
        pill: d.place,
        rows: d.rows,
        cta: last ? "Every day's in my link ↓" : "The next day drops next week ↓",
      },
    };
  });
}

/** Today's numbers: the countdown, the weekly price, the spots, and who's in once three or more have booked. */
export function liveStories(t: KitTrip, now = new Date()): KitStory[] {
  const v = voice(t);
  const toGo = Math.max(
    0,
    Math.ceil((new Date(`${t.departs}T00:00:00Z`).getTime() - now.getTime()) / 86_400_000),
  );
  const dm = `Here's everything: ${t.url} ${deposit()} holds your spot, then it's ${t.weekly}.`;
  const steps = stepsFor(null, ["Post a new one when the numbers change: it's made with today's."]);
  const out: KitStory[] = [];
  // Three along, so the numbers don't open on the same photo as the stories that start chats.
  const pick = photoPicker(t, 3);
  if (toGo > 0)
    out.push({
      id: "countdown",
      group: "live",
      title: `${toGo} days to go`,
      why: "A countdown makes it feel real, and close.",
      steps,
      dm,
      spec: {
        theme: "teal",
        photo: pick(),
        tape: [v.tag, `${t.days} days`, `${t.route.length} stops`],
        burst: monthYear(t.departs).toUpperCase().replace(" ", "\n"),
        burstSize: 92,
        head: [{ text: `${toGo} days` }, { text: `to ${t.destination}` }],
        pill: t.creator ? `${t.uni}'s crew → ${t.destination}` : `${t.uni} → ${t.destination}`,
        rows: [`${deposit()} holds your spot`, `${t.spotsLeft} of ${t.spotsTotal} spots left`],
        cta: "Tap the link ↓",
      },
    });
  out.push({
    id: "weekly",
    group: "live",
    title: t.underTen ? "Under £10 a week" : `${t.weeklyLabel} a week`,
    why: "The weekly amount is the number that makes people say yes.",
    steps,
    dm,
    spec: {
      theme: "purple",
      photo: pick(),
      tape: [v.tag, t.destination, `${t.days} days`],
      burst: "ALL\nIN",
      head: [{ text: t.underTen ? "Under £10" : t.weeklyLabel }, { text: "a week" }],
      pill: `After ${deposit()} to hold your spot`,
      rows: ["Every bed and transfer", "Every activity on the plan"],
      cta: "Tap the link ↓",
      fine: `${t.price} in all. Flights not included.`,
    },
  });
  out.push({
    id: "spots",
    group: "live",
    title: t.sold ? `${t.spotsLeft} spots left` : `Only ${t.spotsTotal} spots`,
    why: "There really are only so many spots. Saying so gets the maybes moving.",
    steps,
    dm,
    spec: {
      theme: "orange",
      photo: pick(),
      tape: [v.tag, t.destination, `${t.days} days`],
      burst: t.sold ? `${t.spotsLeft}\nLEFT` : `${t.spotsTotal}\nSPOTS`,
      head: t.sold
        ? [{ text: `${t.spotsLeft} spots` }, { text: "left" }]
        : [{ text: `Only ${t.spotsTotal}` }, { text: "spots" }],
      pill: `${v.whose} ${t.destination} trip`,
      rows: [
        `A spot's yours once your ${deposit()} clears`,
        `${t.days} days, ${t.route.length} stops`,
      ],
      cta: "Grab yours ↓",
    },
  });
  if (t.sold >= 3)
    out.push({
      id: "whos-in",
      group: "live",
      title: `${t.sold} going already`,
      why: "Nobody wants to be first. Once a few have booked, say so.",
      steps,
      dm,
      spec: {
        theme: "gold",
        photo: pick(),
        tape: [v.tag, t.destination, `${t.days} days`],
        burst: "JOIN\nUS",
        head: [{ text: `${t.sold} going` }, { text: "already" }],
        pill: `${v.whose} ${t.destination} trip`,
        rows: [`${t.spotsLeft} spots left`, `${deposit()} holds yours`],
        cta: "Tap the link ↓",
      },
    });
  return out;
}

/** Stories with their own photo in the band. `photo` is theirs once they've added one, else a stand-in to preview with. */
export function selfieStories(t: KitTrip, own: string | null): KitStory[] {
  const v = voice(t);
  const pic = own ?? photoPicker(t)(/selfie|boat-day/i);
  const coming: Sticker = { kind: "Question box", text: "Who's coming with me?" };
  return [
    {
      id: "selfie-going",
      group: "selfie",
      title: `I'm going to ${t.destination}`,
      why: "People trust a mate more than a brand. Your face does the selling.",
      steps: stepsFor(null, ["Reply to everyone who reacts or replies, with the message below."]),
      dm: `Ah you saw! 🙌 Honestly come, it's ${t.days} days in ${t.destination} with everything sorted. ${deposit()} holds your spot, then it's ${t.weekly}: ${t.url}`,
      spec: {
        theme: "teal",
        photo: pic,
        focus: 0.3,
        tape: [v.tag, monthYear(t.departs)],
        burst: "COME\nWITH\nME",
        burstSize: 84,
        head: [{ text: "I'm going to", size: 150 }, { text: t.destination }],
        pill: t.first ? `${t.first}'s going. Are you?` : "I'm going. Are you?",
        rows: [
          `${t.days} days · ${t.route.length} stops · ${t.spotsTotal} spots`,
          `${deposit()} holds your spot`,
        ],
        cta: "DM me or tap the link ↓",
      },
    },
    {
      id: "selfie-coming",
      group: "selfie",
      title: "Who's coming with me?",
      why: "Asks your followers straight out, so the ones who want to come tell you.",
      sticker: coming,
      steps: stepsFor(coming, [FOLLOW_UP]),
      dm: `Yes! Come 🙌 It's ${t.days} days in ${t.destination}, ${deposit()} holds your spot and the rest is ${t.weekly}: ${t.url} Bring a mate too, they get money off.`,
      spec: {
        theme: "magenta",
        photo: pic,
        focus: 0.3,
        tape: [v.tag, monthYear(t.departs)],
        burst: "WHO'S\nIN?",
        head: [{ text: "Who's coming" }, { text: "with me?" }],
        pill: `${t.days} days in ${t.destination}, ${month(t.departs)}`,
        gap: 300,
        cta: "Tap the link ↓",
      },
    },
  ];
}

/** The trip's big moments (its highlights), each with the day it happens when the plan says: "Day 8: Mad Monkey boat
 *  party". A highlight goes on the day whose activities share the most of its words (two, or one long one). */
export function bigMoments(it: Itinerary | null, n = 5, avoidDrinks = false) {
  if (!it) return [];
  const words = (s: string) =>
    new Set(
      s
        .toLowerCase()
        .replace(/[^a-z\s-]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length >= 4),
    );
  const out: { day: number; text: string }[] = [];
  for (const h of it.highlights
    .filter((x) => !SOMBRE.test(x.name) && !(avoidDrinks && DRINKY.test(x.name)))
    .slice(0, n)) {
    const mine = words(h.name);
    let best: { day: number; score: number } | null = null;
    for (const d of it.days)
      for (const x of d.included ?? []) {
        // Two shared words, or one long one: "canyon" alone would put Pai Canyon on the water park's day.
        const shared = [...words(x)].filter((w) => mine.has(w));
        const score = shared.reduce((a, w) => a + w.length, 0);
        if (
          (shared.length >= 2 || shared.some((w) => w.length >= 7)) &&
          (!best || score > best.score)
        )
          best = { day: d.day, score };
      }
    out.push({ day: best?.day ?? 999, text: best ? `Day ${best.day}: ${h.name}` : h.name });
  }
  return out.sort((a, b) => a.day - b.day).map((m) => m.text);
}

/** Three reels to film on a phone, with the trip's own moments. */
export function reelRecipes(t: KitTrip): Recipe[] {
  const v = voice(t);
  const moments = bigMoments(t.itinerary, 5, t.avoidDrinks);
  const weekly = t.underTen ? "under £10 a week" : `${t.weeklyLabel} a week`;
  return [
    {
      id: "pov",
      title: "POV: you said yes",
      why: "The easiest reel there is: you, then the trip.",
      shots: [
        "You at your desk or in the library, looking done with it (2 seconds).",
        `Hold on that, with the words on screen (below).`,
        "Cut to four of the trip clips from Videos further down this page (about a second each).",
        "End on you grinning at the camera.",
      ],
      onScreen: [
        `POV: you said yes to ${v.whose} trip`,
        `${t.days} days. ${t.route.length} stops. ${t.destination}.`,
      ],
      sound: "A trending sound from your For You page, one that builds.",
      caption: `POV: you said yes to ${v.whose} ${t.destination} trip 🌴 ${t.days} days, and ${deposit()} holds your spot. Link in my bio.\n${AD}`,
    },
    {
      id: "what-it-gets-you",
      title: `What ${weekly} gets you`,
      why: "Puts the price next to the best bits, so it looks like the steal it is.",
      shots: [
        `Start on the words "What ${weekly} gets you".`,
        ...moments.map(
          (m) =>
            `A clip for "${m}" from Videos below, with those words on screen (1 to 2 seconds).`,
        ),
        `End on "${deposit()} holds your spot".`,
      ],
      onScreen: [`What ${weekly} gets you`, ...moments, `${deposit()} holds your spot`],
      sound: "Something upbeat that's trending, with a beat to cut the clips to.",
      caption: `What ${weekly} gets you: ${t.days} days in ${t.destination} with ${v.with} 🌴 Link in my bio.\n${AD}`,
    },
    {
      id: "packing",
      title: `Packing for ${t.destination}`,
      why: "Feels like you're already going, which makes them want to come.",
      shots: [
        "Your bag open on the bed.",
        "Drop in, one by one: swimwear, sunnies, suncream, a going-out top, a dry bag, your passport, a second or so each.",
        "Zip it up and look at the camera.",
      ],
      onScreen: [
        t.creator ? "Packing for my trip 🧳" : "Packing for my uni trip 🧳",
        `${month(t.departs)}. ${t.destination}. ${t.creator ? "Who's coming?" : `${t.uni}.`}`,
      ],
      sound: "A trending sound with a satisfying beat for each item.",
      caption: `Packing for ${t.destination} already 🧳 ${t.creator ? "My trip" : `${t.uni}'s trip`}, ${month(t.departs)}. Who's coming? Link in my bio.\n${AD}`,
    },
  ];
}

// ---------------------------------------------------------------------------
// Christmas (Ewan, 30 Nov 2026: "christmas themed ... lifestyle based and awesome"). Everyone's home with family, and a
// trip is easier to ask for as a present than as a lump sum. Shown from 1 December to 6 January, UK time.

/** The UK date: year, month (1 to 12), day, and weekday (0 Monday to 6 Sunday). */
function ukDay(now: Date) {
  const uk = new Date(now.toLocaleString("en-US", { timeZone: "Europe/London" }));
  return {
    y: uk.getFullYear(),
    m: uk.getMonth() + 1,
    d: uk.getDate(),
    weekday: (uk.getDay() + 6) % 7,
  };
}

/** 1 December to 6 January, UK time. */
export function christmasSeason(now = new Date()) {
  const { m, d } = ukDay(now);
  return m === 12 || (m === 1 && d <= 6);
}

/** The Christmas set is the calm side of the trip (Ewan, 30 Nov 2026: "more zenfull other than a massive party. they
 *  will do cool shit too"): no party leads, and no party photos. */
const PARTY =
  /party|pub crawl|bar crawl|rave|nestival|karaoke|night out|bingo|beer pong|\bdrinks?\b|beer|bia hoi|booze|cocktail|bucket|club|\bDJ\b|bottomless|dance|stay out|out in |early night/i;
const PARTY_PHOTO =
  /party|pubcrawl|pub street|cambodia-2|indonesia-2|indonesia-night|cheers|beer|foam|sax|burger|check-in|hostel-dog|night out/i;
/** The photo for a calm moment, best first: sunrise for Angkor, the cave for Ninh Binh, the sea for a kayak. */
const CALM_HINTS: [RegExp, RegExp[]][] = [
  [/angkor|temple|sunrise|batur|trek/i, [/volcano|sunrise/i]],
  [/snorkel|manta|turtle|dive/i, [/underwater/i, /sea-float/i]],
  [/kayak|paddle|swim|float/i, [/sea-float|pov-sea/i]],
  [/ma pi leng/i, [/ha-giang-mountains/i]],
  [
    /loop|pass|ha giang|frontier|villages/i,
    [/ha-giang-mountains|river-jump|flag-crew|helmet|ha-giang-selfie/i],
  ],
  [/cave|ninh binh|tam coc/i, [/cave/i]],
  [/waterfall/i, [/waterfall/i]],
  [/sunset|cruise|lake|river|floating/i, [/sea-sunset|sunset-water|pier/i]],
  [/island|beach|ferry|boat|e-bike|cliffs|hopping/i, [/coast|kohrong|gili|palms|boat-day/i]],
  [/surf/i, [/sunset-backflip|coast|beach/i]],
  [/cycling|lantern|hoi an|walking tour|train street|market/i, [/vietnam-hero|palms/i]],
  [/pool|sauna|ice bath|wellness/i, [/pool-day|pool/i]],
  [/volleyball|olympics|games/i, [/volleyball/i]],
];

/**
 * Photos for a set of calm moments, no repeats while they last. The moments that name something get theirs first, the
 * most specific rule first (Ma Pi Leng before any other Loop day, Angkor before a day that only mentions a sunrise),
 * then by the day's other words, then whatever's left.
 */
function calmPhotos(t: KitTrip, moments: { lead: string; more: string }[]) {
  const pool = photosFor(t.destination).filter(
    (p) =>
      !(t.avoidDrinks && p.drinks) && !PARTY_PHOTO.test(`${p.id} ${p.label}`) && !NICHE.test(p.id),
  );
  const out: (string | undefined)[] = moments.map(() => undefined);
  const used = new Set<string>();
  const take = (i: number, photos: RegExp[]) => {
    for (const re of photos) {
      const hit = pool.find((p) => !used.has(p.src) && re.test(`${p.id} ${p.label}`));
      if (hit) {
        used.add(hit.src);
        out[i] = hit.src;
        return;
      }
    }
  };
  for (const text of [
    (m: (typeof moments)[number]) => m.lead,
    (m: (typeof moments)[number]) => `${m.lead} ${m.more}`,
  ])
    for (const [moment, photos] of CALM_HINTS)
      moments.forEach((m, i) => {
        if (!out[i] && moment.test(text(m))) take(i, photos);
      });
  let next = 0;
  return out.map((src) => {
    if (src) return src;
    const free = pool.find((p) => !used.has(p.src));
    if (free) {
      used.add(free.src);
      return free.src;
    }
    return pool[next++ % pool.length]?.src ?? PHOTOS[0]!.src;
  });
}

/** The trip's calm and adventurous highlights, without their day: "Sunrise over Mount Batur". */
function calmMoments(t: KitTrip) {
  return bigMoments(t.itinerary, 8, t.avoidDrinks)
    .map((m) => m.replace(/^Day \d+: /, ""))
    .filter((m) => !PARTY.test(m) && !SOMBRE.test(m));
}

const ORDINAL = [
  "first",
  "second",
  "third",
  "fourth",
  "fifth",
  "sixth",
  "seventh",
  "eighth",
  "ninth",
  "tenth",
  "eleventh",
  "twelfth",
];

/**
 * The 12 days of Christmas, one a day from 13 to 24 December: day 3 of Christmas is day 3 of the trip, led by its best
 * moment, the way The Reveal leads (nothing sombre, no drinks for US ambassadors). A trip shorter than 12 days goes round
 * again; a day with nothing on leads with where it is.
 */
export function twelveDays(t: KitTrip): KitStory[] {
  const days = t.itinerary?.days ?? [];
  if (!days.length) return [];
  const v = voice(t);
  const off = (x: string) => SOMBRE.test(x) || PARTY.test(x) || (t.avoidDrinks && DRINKY.test(x));
  const led = new Set<string>();
  const stories = ORDINAL.map((nth, i) => {
    const k = i + 1;
    const d = days[i % days.length]!;
    const sentences = d.line
      .split(/(?<=\.)\s+/)
      .map((x) => x.replace(/\.$/, "").trim())
      .filter((x) => x && !off(x));
    const lead =
      [
        ...(d.included ?? []).filter((x) => !off(x)),
        ...sentences.filter((x) => x.length <= 40),
      ].find((x) => !DULL.test(x) && about(x) && !led.has(about(x))) ??
      [d.place, `A free day in ${d.place}`].find((x) => !led.has(about(x))) ??
      d.place;
    led.add(about(lead));
    const [l1, l2] = twoLines(lead);
    return {
      lead,
      id: `xmas-day-${k}`,
      group: "christmas" as const,
      title: `Day ${k} of Christmas: ${lead}`,
      why:
        k === 1
          ? "One a day from 13 December, and the twelfth on Christmas Eve. People start checking your story for the next one."
          : `Post it on ${12 + k} December. Same time each day, so people come looking for it.`,
      steps: stepsFor(null, [
        k < 12
          ? "Post the next day tomorrow, at about the same time."
          : "That's all twelve. Merry Christmas 🎄",
      ]),
      dm: `It's a real day on the trip too 😄 ${t.days} days in ${t.destination} with ${v.with}, every bed and activity sorted. ${deposit()} holds your spot: ${t.url}`,
      spec: {
        look: "calm" as const,
        theme: "xmas" as const,
        photo: "",
        tape: ["12 days of Christmas", `Day ${k}`],
        burst: `DAY\n${k}`,
        burstSize: 130,
        head: [{ text: l1 }, { text: l2 }] as [SlapLine, SlapLine],
        pill: `On the ${nth} day of Christmas · ${d.place}`,
        rows: sentences.filter((x) => x !== lead).slice(0, 2),
        cta: k < 12 ? `Day ${k + 1} drops tomorrow ↓` : "All of it's in my link ↓",
      },
      more: d.line,
    };
  });
  const photos = calmPhotos(
    t,
    stories.map((x) => ({ lead: x.lead, more: x.more })),
  );
  return stories.map(({ lead: _lead, more: _more, ...story }, i) => ({
    ...story,
    spec: { ...story.spec, photo: photos[i]! },
  }));
}

/** The rest of Christmas: the list, the poll, Christmas Day and New Year. */
export function christmasStories(t: KitTrip, now = new Date()): KitStory[] {
  const v = voice(t);
  const pick = photoPicker(t, 5, PARTY_PHOTO);
  const moments = calmMoments(t);
  const when = month(t.departs);
  const year = t.departs.slice(0, 4);
  const crew = t.creator ? "With me and the crew" : `With the ${t.uni} crew`;
  const tape = ["Christmas", t.destination];

  const list: Sticker = {
    kind: "Poll",
    text: "On your list too?",
    options: ["PUT IT ON MINE 🎁", "SOCKS AGAIN 🧦"],
  };
  const jumper: Sticker = {
    kind: "Poll",
    text: "Which one?",
    options: ["JUMPER 🎄", "BOARDSHORTS 🌴"],
  };
  // The Christmas Trip Giveaway (3 to 24 December, drawn on Christmas Day): the free-trip draw, sold as a whole holiday
  // for Christmas. The push (giveawayPush) takes over Post today from the 12th.
  const xmas = christmasTrip(now);
  const win: KitStory[] =
    xmas && t.giveawayUrl
      ? [
          {
            id: "xmas-giveaway",
            group: "christmas",
            title: xmas.hook,
            why: `${xmas.name}: any Mad Monkey trip, drawn ${xmas.drawn}. Free to enter, and every mate on their link is more entries.`,
            link: t.giveawayUrl,
            steps: [
              "Save it, then post it to your story.",
              "Add a link sticker with your giveaway link (below) in the space at the bottom.",
              "Reply to everyone who reacts with the message below.",
            ],
            dm: `It's free 🎄 Win any Mad Monkey trip you like, drawn ${xmas.drawn}. Already booked? If you win, they refund you. Takes 10 seconds: ${t.giveawayUrl}`,
            spec: {
              look: "calm",
              theme: "xmas",
              photo: pick(/koh-sdach-pier|sunset|sunrise|volcano|coast/i),
              tape: [xmas.name],
              burst: "",
              head: [{ text: "Win a whole holiday" }, { text: "for Christmas." }],
              pill: `Any Mad Monkey trip · drawn ${xmas.drawnShort}`,
              rows: ["Free to enter, takes 10 seconds", xmas.refund],
              cta: "Enter on my link ↓",
            },
          },
        ]
      : [];
  const yes: Sticker = {
    kind: "Poll",
    text: "Saying yes more in " + year + "?",
    options: ["I'M IN 🙋", "TALK ME INTO IT 👀"],
  };
  return [
    ...win,
    {
      id: "xmas-list",
      group: "christmas",
      title: "On my list this year",
      why: "Everyone's home with family. A trip on the Christmas list is easier to ask for than a lump sum.",
      sticker: list,
      steps: stepsFor(list, [FOLLOW_UP]),
      dm: `Put it on yours 🎁 ${t.days} days in ${t.destination} with ${v.with}, and ${deposit()} holds your spot. Send this to whoever does your Christmas: ${t.url}`,
      spec: {
        look: "calm",
        theme: "xmas",
        photo: pick(/sunrise|sunset|waterfall|coast|underwater/i),
        tape: ["Dear Santa"],
        burst: "",
        head: [{ text: "On my list" }, { text: "this year." }],
        pill: `${t.days} days in ${t.destination} · ${when}`,
        rows: [...moments.slice(0, 2), crew],
        gap: 260,
        cta: `${deposit()} holds a spot ↓`,
      },
    },
    {
      id: "xmas-jumper",
      group: "christmas",
      title: "Jumper or boardshorts?",
      why: "The easiest poll of December, and every answer is a chat about the trip.",
      sticker: jumper,
      steps: stepsFor(jumper, [FOLLOW_UP]),
      dm: `Ha, whichever you picked, ${when} in ${t.destination} sorts the boardshorts 🌴 ${t.days} days with ${v.with}, ${deposit()} holds your spot: ${t.url}`,
      spec: {
        look: "calm",
        theme: "xmas",
        photo: pick(/sea-float|palms|beach|coast|pov-sea/i),
        tape,
        burst: "",
        head: [{ text: "Jumper" }, { text: "or boardshorts?" }],
        pill: `Christmas at home, or ${when} in ${t.destination}`,
        gap: 330,
        cta: "The boardshorts are in my link ↓",
      },
    },
    {
      id: "xmas-home",
      group: "christmas",
      title: `Home for Christmas. Gone by ${when}.`,
      why: "Christmas Day, when everyone's scrolling on the sofa. Short and warm.",
      steps: stepsFor(null),
      dm: `Merry Christmas! 🎄 Come with us in ${when}: ${t.days} days in ${t.destination}, ${deposit()} holds your spot: ${t.url}`,
      spec: {
        look: "calm",
        theme: "xmas",
        photo: pick(/sunrise|sunset|pier|sea/i),
        tape: ["Merry Christmas"],
        burst: "",
        head: [{ text: "Home for Christmas." }, { text: `Gone by ${when}.` }],
        pill: t.route.join(" → "),
        rows: moments.slice(0, 2),
        cta: t.creator ? "Come with me ↓" : "Come with us ↓",
      },
    },
    {
      id: "xmas-new-year",
      group: "christmas",
      title: `${year}: say yes more`,
      why: "New Year's Eve and New Year's Day, when everyone's making plans. Be the plan.",
      sticker: yes,
      steps: stepsFor(yes, [FOLLOW_UP]),
      dm: `Let's do it 🙌 ${t.days} days in ${t.destination} in ${when}, with ${v.with}. ${deposit()} holds your spot, then it's ${t.weekly}: ${t.url}`,
      spec: {
        look: "calm",
        theme: "xmas",
        photo: pick(/mountains|volcano|flag-crew|cave|sunrise/i),
        tape: ["New Year"],
        burst: "",
        head: [{ text: `${year}:` }, { text: "say yes more." }],
        pill: `${t.days} days in ${t.destination} · ${when}`,
        rows: [
          "Watch the sun come up somewhere new",
          "Come home with a crew",
          "Book it before I talk myself out of it",
        ],
        gap: 220,
        cta: "Start here ↓",
      },
    },
  ];
}

// ---------------------------------------------------------------------------
// The Christmas Trip Giveaway push (Ewan, 11 Dec 2026: "we need a big effort for the Christmas giveaway ... more footage
// and photographical evidence of people having a good time rather than just like displaying the trip"). Real people
// having a good time fill each story, with a few words on Instagram-style stickers (snap.ts) and the giveaway link on
// the link sticker. One a day in Post today from 12 December, the last call on Christmas Eve, and on Christmas Day, the
// day it's drawn, the present. The free trip is for the winner only, so nothing here says a mate comes free.

const FINE = "18+ · free to enter · T&Cs at the link · not affiliated with Instagram";

function snap(s: Snap): SlapSpec {
  return {
    look: "snap",
    theme: "xmas",
    photo: s.photos[0] ?? "",
    tape: [],
    burst: "",
    head: [{ text: "" }, { text: "" }],
    cta: "",
    fine: FINE,
    snap: s,
  };
}

/** A photo by the day, so a story posted twice has a different one. */
const byDay = <T>(list: T[], day: number) =>
  list[((day % list.length) + list.length) % list.length]!;

/** The photo and its place sticker, for one full-bleed story. `whereY`: how far down the place sticker sits. */
function full(id: string, stickers: Snap["stickers"], whereY = 0.31): Snap {
  const g = goodTime(id);
  return {
    layout: "full",
    photos: [g.src],
    ...(g.focus === undefined ? {} : { focus: [g.focus] }),
    stickers: g.where
      ? [...stickers, { text: g.where, style: "where", x: 0.5, y: whereY, tilt: -2 }]
      : stickers,
  };
}

const LINK_STEP = "Add a link sticker with your giveaway link (below) in the space at the bottom.";

/** The Christmas Trip Giveaway stories for today, while it's open, and the Christmas Day one on the day. None without
 *  a giveaway page to link to. */
export function giveawayPush(t: KitTrip, now = new Date()): KitStory[] {
  const url = t.giveawayUrl;
  if (!url) return [];
  const { m, d } = ukDay(now);
  const xmas = christmasTrip(now);
  const mates = `every mate who enters on your link is ${ENTRY_VALUES.referral} more entries for you`;
  const already = "Entered before? You're already in, nothing to do.";
  const enter = (lead: string) =>
    `${lead} Win any Mad Monkey trip you like, drawn on ${xmas?.drawn ?? "Christmas Day"}. Free, takes 10 seconds: ${url} ${already} Then send it to your mates: ${mates}.`;
  const post = (extra: string[] = []) => [
    "Save it, then post it to your story.",
    ...extra,
    LINK_STEP,
    TAG_STEP,
    "Message everyone who reacts or replies with the message below.",
  ];

  if (m === 12 && d === 25)
    return [
      {
        id: "win-day",
        group: "giveaway",
        title: "Drawn today 🎁",
        why: "Christmas Day: the Christmas Trip Giveaway is drawn today. Everyone's on their phone on the sofa. Short and warm.",
        link: url,
        steps: post(),
        dm: `Merry Christmas! 🎄 The Christmas Trip Giveaway is drawn today. Not you this time? The next free trip's already open, free to enter: ${url}`,
        spec: snap(
          full("crew-laughing", [
            { text: "merry christmas 🎄", style: "white", x: 0.5, y: 0.2, tilt: -3, size: 64 },
            {
              text: "someone's unwrapping a whole trip today 🎁",
              style: "amber",
              x: 0.5,
              y: 0.73,
              tilt: 2,
              size: 50,
            },
          ]),
        ),
      },
    ];
  if (!xmas) return [];

  const sleeps = xmas.sleeps;
  const stories: KitStory[] = [
    {
      id: "win-you",
      group: "giveaway",
      title: "You, next summer",
      why: "A real crew and a few words. It looks like your own story, so people stop on it.",
      link: url,
      steps: post(),
      dm: enter("It's free 🎁"),
      spec: snap(
        full(
          byDay(
            ["crew-laughing", "surf-camp-laugh", "waterfall-crew", "loop-smile", "crew-rock-on"],
            d,
          ),
          [
            { text: "you, next summer 👀", style: "white", x: 0.5, y: 0.2, tilt: -3, size: 66 },
            {
              text: "🎁 win a whole holiday for christmas",
              style: "amber",
              x: 0.5,
              y: 0.73,
              tilt: 2,
              size: 48,
            },
          ],
        ),
      ),
    },
    {
      id: "win-dump",
      group: "giveaway",
      title: "My Christmas list",
      why: "A photo dump of real trips, like the ones on everyone's feed in December. The prints do the talking.",
      link: url,
      steps: post(),
      dm: enter("On mine too 🎁"),
      spec: snap({
        layout: "dump",
        photos: byDay(
          [
            ["jump-in", "loop-flag", "surf-camp-laugh", "sunset-backflip"],
            ["river-dive", "crew-rock-on", "surf-first", "padar-walk"],
            ["volleyball-spike", "beach-laugh", "loop-ride", "pool-jump"],
          ],
          d,
        ).map((id) => goodTime(id).src),
        stickers: [
          { text: "my christmas list 🎁", style: "white", x: 0.5, y: 0.13, tilt: -2, size: 64 },
          { text: "win it free ↓", style: "amber", x: 0.5, y: 0.83, tilt: 2, size: 48 },
        ],
      }),
    },
    {
      id: "win-count",
      group: "giveaway",
      title: `${sleeps} ${sleeps === 1 ? "sleep" : "sleeps"} to go`,
      why: "A countdown people can tap for a reminder, over a photo that makes them want it. The number changes every day.",
      link: url,
      steps: post([
        `Add Instagram's countdown sticker under ours: call it "Christmas Trip Giveaway", ending 25 December. Anyone who taps it gets a reminder.`,
      ]),
      dm: enter("It's drawn on Christmas Day 🎄"),
      spec: snap(
        full(
          byDay(["sunset-backflip", "pool-jump", "jump-in", "river-dive"], d),
          [
            {
              text: "the christmas trip giveaway",
              style: "count",
              x: 0.5,
              y: 0.4,
              tilt: -2,
              value: String(sleeps),
              sub: `${sleeps === 1 ? "sleep" : "sleeps"} till it's drawn`,
            },
          ],
          0.56,
        ),
      ),
    },
    {
      id: "win-tag",
      group: "giveaway",
      title: "Tag the mate who needs this",
      why: "Every tag puts it in front of someone new, and every mate who enters on their link is more entries for them.",
      link: url,
      sticker: { kind: "Question box", text: "Tag them 👇" },
      steps: post(['Add a question sticker in the middle: "Tag them 👇".']),
      dm: `Send them this, it's free 🎁 ${url} Win any Mad Monkey trip, drawn on ${xmas.drawn}. Enter yourself first, then send them your own link: ${mates}.`,
      spec: snap(
        full(byDay(["surf-camp-laugh", "crew-rock-on", "loop-flag", "padar-walk"], d), [
          {
            text: "tag the mate who needs this",
            style: "white",
            x: 0.5,
            y: 0.17,
            tilt: -3,
            size: 62,
          },
          {
            text: "a free trip, drawn christmas day 🎁",
            style: "black",
            x: 0.5,
            y: 0.75,
            tilt: 2,
            size: 44,
          },
        ]),
      ),
    },
    {
      id: "win-roll",
      group: "giveaway",
      title: "POV: your summer if you win",
      why: "Six real moments at once, like a camera roll. Nothing to read, everything to want.",
      link: url,
      steps: post(),
      dm: enter("This could be your camera roll 📸"),
      spec: snap({
        layout: "grid",
        photos: [
          "crew-laughing",
          "river-dive",
          "padar-walk",
          "surf-first",
          "volleyball-spike",
          "loop-ride",
        ].map((id) => goodTime(id).src),
        stickers: [
          {
            text: "POV: your summer if you win",
            style: "white",
            x: 0.5,
            y: 0.47,
            tilt: -2,
            size: 50,
          },
          { text: "drawn christmas day 🎄", style: "black", x: 0.5, y: 0.53, tilt: 1, size: 40 },
        ],
      }),
    },
  ];
  if (m === 12 && d === 24)
    stories.unshift({
      id: "win-last",
      group: "giveaway",
      title: "Last call 🎁",
      why: "Christmas Eve: it closes at midnight. The last push is always the biggest.",
      link: url,
      steps: post(),
      dm: enter("Last call 🎁 It closes at midnight."),
      spec: snap(
        full("crew-rock-on", [
          { text: "last call 🎁", style: "white", x: 0.5, y: 0.18, tilt: -3, size: 72 },
          { text: "closes at midnight", style: "black", x: 0.5, y: 0.24, tilt: 2, size: 44 },
          {
            text: "win a whole holiday for christmas",
            style: "amber",
            x: 0.5,
            y: 0.73,
            tilt: 1,
            size: 48,
          },
        ]),
      ),
    });
  return stories;
}

/** Post today from 12 December: the giveaway, a different one each day, and the last call on Christmas Eve. */
const PUSH_DAYS = [
  "win-you",
  "win-dump",
  "win-count",
  "win-tag",
  "win-roll",
  "win-count",
  "win-you",
  "win-dump",
  "win-tag",
  "win-count",
  "win-roll",
  "win-count",
] as const;

/** The whole kit for a trip. */
export function storyKit(t: KitTrip, own: string | null, now = new Date()) {
  return {
    chat: chatStories(t).map(tagged),
    reveal: revealStories(t).map(tagged),
    live: liveStories(t, now).map(tagged),
    selfie: selfieStories(t, own).map(tagged),
    reels: reelRecipes(t),
    twelve: twelveDays(t).map(tagged),
    christmas: christmasStories(t, now).map(tagged),
    push: giveawayPush(t, now).map(tagged),
  };
}
export type Kit = ReturnType<typeof storyKit>;

/** Monday to Sunday, UK time: what to post each day. */
const WEEK = [
  "would-you-go",
  "reveal",
  "price-quiz",
  "live",
  "this-or-that",
  "ask-me",
  "how-ready",
] as const;

/** Today's pick: a different kind of story each day of the week, and the next reveal on Tuesdays. Same all day. */
export function storyOfTheDay(kit: Kit, now = new Date()): KitStory {
  const xmas = christmasPick(kit, now);
  if (xmas) return xmas;
  const uk = new Date(now.toLocaleString("en-US", { timeZone: "Europe/London" }));
  const weekday = (uk.getDay() + 6) % 7;
  const week = Math.floor(
    Date.UTC(uk.getFullYear(), uk.getMonth(), uk.getDate()) / (7 * 86_400_000),
  );
  const slot = WEEK[weekday]!;
  const all = [...kit.chat, ...kit.live];
  if (slot === "reveal" && kit.reveal.length) return kit.reveal[week % kit.reveal.length]!;
  if (slot === "live")
    return (
      (week % 2
        ? kit.live.find((s) => s.id === "weekly")
        : kit.live.find((s) => s.id === "countdown")) ??
      kit.live[0] ??
      kit.chat[0]!
    );
  return all.find((s) => s.id === slot) ?? kit.chat[0]!;
}

/**
 * Christmas days in Post today: the list on Mondays and the jumper poll on Fridays until 11 December, then the Christmas
 * Trip Giveaway every day from the 12th (Ewan, 11 Dec 2026: "we need a big effort"), the last call on Christmas Eve and
 * "drawn today" on Christmas Day. Without a giveaway page to link to, it's the 12 days of Christmas from the 13th to
 * Christmas Eve and home for Christmas on the day. New Year on the 31st and the 1st. Any other day is the usual pick.
 */
export function christmasPick(kit: Kit, now = new Date()): KitStory | null {
  const { m, d, weekday } = ukDay(now);
  const find = (id: string) => kit.christmas.find((s) => s.id === id) ?? null;
  const push = (id: string) => kit.push.find((s) => s.id === id) ?? null;
  if (kit.push.length && m === 12 && d >= 12 && d <= 25) {
    const id = d === 25 ? "win-day" : d === 24 ? "win-last" : PUSH_DAYS[d - 12]!;
    const story = push(id);
    if (story) return story;
  }
  // Thursdays to 11 December are the Christmas Trip Giveaway's (from Drop Day, 3 December), while it's on.
  if (m === 12 && d <= 12)
    return weekday === 0
      ? find("xmas-list")
      : weekday === 3
        ? find("xmas-giveaway")
        : weekday === 4
          ? find("xmas-jumper")
          : null;
  if (m === 12 && d >= 13 && d <= 24) return kit.twelve[d - 13] ?? null;
  if (m === 12 && d === 25) return find("xmas-home");
  if ((m === 12 && d === 31) || (m === 1 && d === 1)) return find("xmas-new-year");
  return null;
}
