// The Marketing tab's video library: Mad Monkey's brand films (Cai's Brand Films folder on Drive, made by and for
// Mad Monkey), cut into short silent clips for stories, Reels and TikTok, the whole films with their own sound, and
// a few edits of our own that mix the best moments with words on screen. The files are in
// public/ambassador/library; how they were cut is in docs/student-sites/library. Shared with the Concierge, so it
// can point an ambassador at the right video.

import { planWeek } from "./content-ideas.ts";

export type LibraryKind = "edit" | "clip" | "film";
export type LibraryFor = "giveaway" | "trip" | "allin" | "any";

export type LibraryItem = {
  id: string;
  kind: LibraryKind;
  title: string;
  seconds: number;
  /** 9:16 for stories, Reels and TikTok; 4:5 for the feed. */
  shape: "9:16" | "4:5";
  /** Films keep their own sound. Clips and edits are silent: add a trending sound in the app. */
  sound: boolean;
  /** Words already on screen. */
  words: boolean;
  dest: "Indonesia" | "Vietnam" | "Cambodia" | "Philippines" | "Laos" | "Any";
  /** Alcohol in shot: hidden for US ambassadors by default, like the Story Studio's photos. */
  drinks: boolean;
  for: LibraryFor[];
  /** Words to put on screen in Instagram or TikTok, and a line to open the caption with. */
  onScreen: string;
  hook: string;
};

const clip = (
  id: string,
  title: string,
  seconds: number,
  dest: LibraryItem["dest"],
  onScreen: string,
  hook: string,
  o: { words?: boolean; drinks?: boolean } = {},
): LibraryItem => ({
  id,
  kind: "clip",
  title,
  seconds,
  shape: "9:16",
  sound: false,
  words: !!o.words,
  dest,
  drinks: !!o.drinks,
  for: ["any"],
  onScreen,
  hook,
});

export const LIBRARY: LibraryItem[] = [
  // Our own edits: several films cut together, words on screen and an end card. Silent.
  { id: "edit-win-a-trip", kind: "edit", title: "Win a free trip", seconds: 13, shape: "9:16", sound: false, words: true, dest: "Any", drinks: false, for: ["giveaway"], onScreen: "", hook: "Free trip to Southeast Asia, and it's free to enter 🌴" },
  { id: "edit-uni-trip", kind: "edit", title: "POV: you said yes to the uni trip", seconds: 12, shape: "9:16", sound: false, words: true, dest: "Any", drinks: false, for: ["trip"], onScreen: "", hook: "POV: you said yes to the uni trip 🌴" },
  // Eleven moments of real people having a good time, no words (Ewan, 11 Dec 2026), for the Christmas Trip Giveaway.
  // Every frame checked: no drinks, cups or bar signs.
  { id: "edit-christmas-good-times", kind: "edit", title: "10 seconds of good times", seconds: 10, shape: "9:16", sound: false, words: false, dest: "Any", drinks: false, for: ["giveaway", "any"], onScreen: "win this for christmas 🎁", hook: "This could be your summer 🎁" },
  { id: "edit-strangers-to-mates", kind: "edit", title: "Day 1 strangers, day 3 best mates", seconds: 11, shape: "9:16", sound: false, words: true, dest: "Any", drinks: false, for: ["trip", "allin", "any"], onScreen: "", hook: "Day one: strangers. Day three: best mates 🫶" },

  // Mini clips: one film each, silent, 9:16.
  clip("brb-escaping", "BRB, escaping to Southeast Asia", 3, "Any", "", "BRB 🏃", { words: true }),
  clip("five-countries", "Thailand, Laos, Cambodia, Philippines, Vietnam", 5, "Any", "Which one first?", "Pick one 👇", { words: true, drinks: true }),
  clip("vietnam-hook", "Vietnam in eight seconds", 8, "Vietnam", "Vietnam in 8 seconds", "Vietnam, but make it eight seconds 🇻🇳"),
  clip("ha-giang-ride", "Riding the Ha Giang Loop", 6, "Vietnam", "Bucket list: the Ha Giang Loop", "The Ha Giang Loop 🏍️", { words: true }),
  clip("ha-giang-crew", "Ha Giang with the crew", 5, "Vietnam", "We made it to the top", "Made it to the top ⛰️"),
  clip("ha-giang-dinner", "The long-table dinner", 4, "Vietnam", "Dinner with the whole crew", "Dinner with the whole crew 🍜"),
  clip("foam-and-lanterns", "Foam party chaos", 4, "Vietnam", "Foam party > library", "Foam party > library 🫧"),
  clip("vietnam-boat-sunset", "Boat to sunset", 6, "Vietnam", "Main character energy", "Main character energy 🌅", { drinks: true }),
  clip("indonesia-paradise", "Waterfalls, kayaks and sunsets", 6, "Indonesia", "Where I'd spend 7 free nights", "Where I'd spend 7 free nights 🌴", { drinks: true }),
  clip("indonesia-water", "Boats, snorkels and waves", 4, "Indonesia", "Your sign to say yes", "Your sign to say yes 🌊"),
  clip("fire-horse-pool", "Fire, food and pools", 5, "Indonesia", "Things I didn't expect from a hostel", "Things I didn't expect from a hostel 🔥", { drinks: true }),
  clip("get-offline", "Get offline. See the world.", 3, "Indonesia", "", "Get offline. See the world 🌏", { words: true }),
  clip("pool-day", "Pool day", 3, "Indonesia", "Pool day > lecture day", "Pool day > lecture day 🏊"),
  clip("karaoke-night", "Karaoke night", 3, "Indonesia", "Hostel karaoke hits different", "Hostel karaoke hits different 🎤"),
  clip("waterfall-lads", "Waterfall with the lads", 2, "Indonesia", "The lads trip, but make it Southeast Asia", "The lads trip, but make it Southeast Asia 🌿"),
  clip("sunset-backflip", "Sunset backflips and pool jumps", 4, "Any", "POV: it's 6pm on a Tuesday", "POV: it's 6pm on a Tuesday 🌅"),
  clip("cliff-jump", "Jungle, boats and a sax solo", 4, "Any", "Things you don't get in a lecture hall", "Things you don't get in a lecture hall 🎷"),
  clip("crew-on-the-water", "Waterfalls, lads and a monkey", 4, "Any", "Strangers on day one. Family by day three.", "Strangers on day one, family by day three 🐒", { drinks: true }),
  clip("fire-letters", "Mad Monkey in flames", 3, "Any", "It's official 🔥", "It's official 🔥", { words: true }),
  clip("check-in-montage", "Check in, then go", 4, "Any", "Checking in. Checking out of uni.", "Checking in, checking out of uni ✌️"),
  clip("boat-backflips", "Boat day backflips", 7, "Philippines", "Boat days only", "Boat days only 🛥️", { drinks: true }),
  clip("sunrise-run", "Sunrise run, then an ice bath", 4, "Cambodia", "Not every day is a party", "Not every day is a party 🧘"),
  clip("wellness-day", "Gym, juice and island views", 6, "Cambodia", "Ice baths, gym and island views", "Ice baths, gym and island views 💪"),
  clip("pov-beach-run", "POV: straight into the sea", 8, "Cambodia", "POV: day one of the trip", "POV: day one of the trip 🏝️"),

  // Activity shorts (Ewan, 5 Dec 2026: "Mad Monkey looking sick ... activity focus ... something to post every single
  // day"): the best moments from several films, cut together by what's happening. Water, sport, summits, the crew.
  // No drinks in any of them. How they're cut: docs/student-sites/library/shorts.
  clip("send-it", "Send it: cliffs, waterfalls, boats", 5, "Any", "Send it.", "Cliffs. Waterfalls. Boats. Send it 🌊"),
  clip("crew", "Come solo, leave with a crew", 3, "Any", "Come solo. Leave with a crew.", "Come solo. Leave with a crew 🫶"),
  clip("laos-in-five", "Laos in five seconds", 4, "Laos", "Laos in 5 seconds.", "Balloons, waterfalls, tubing. Laos in five seconds 🇱🇦"),
  clip("ha-giang-loop", "The Ha Giang Loop", 5, "Vietnam", "4 days. 1 loop. No signal.", "The Ha Giang Loop. Four days you'll talk about forever 🏍️"),
  clip("underwater", "Turtles and statues, underwater", 3, "Indonesia", "Swimming with turtles.", "Swimming with turtles. Just a Tuesday 🐢"),
  clip("golden-hour", "Golden hour, every day", 3, "Any", "Golden hour. Every day.", "Golden hour, every single day ☀️"),
  clip("game-on", "Football with the locals", 3, "Vietnam", "Sunday league, upgraded.", "Sunday league, but make it Vietnam ⚽"),
  clip("boat-day", "Boat day", 3, "Any", "Phone off. Boat day.", "Phone off. Boat on. Sea everywhere 🛥️"),
  clip("summits", "Made it to the top", 4, "Any", "Earn the view.", "Earn it. Live it. Frame it 🏔️"),
  clip("ha-giang-river", "The view, then the jump", 4, "Vietnam", "The view. Then the jump.", "The view. Then the jump 🇻🇳"),
  clip("locals", "The people you meet", 3, "Vietnam", "The people you meet.", "The best bit? The people you meet 🇻🇳"),
  clip("pool-hop", "Mad Monkey pools", 3, "Any", "Which pool first?", "Mad Monkey pools. Pick one 🏊"),
  clip("laos-sky", "Balloons over Laos at sunrise", 4, "Laos", "POV: sunrise over Laos.", "Hot air balloons at sunrise. Yes, really 🎈"),
  clip("vietnam-river-dive", "Dive in, Vietnam", 4, "Vietnam", "Vietnam hits different.", "Dive in. Vietnam hits different 🇻🇳"),
  clip("fire-shows", "Fire shows on the beach", 2, "Cambodia", "Nights like this.", "Fire shows on the beach. Nights like this 🔥"),
  // A can in someone's hand at 1.7 seconds (seen 11 Dec 2026).
  clip("beach-days", "Beach days", 3, "Any", "Out of office.", "Out of office. Indefinitely 🌴", { drinks: true }),
  clip("sunset-boat", "Sunset from the boat", 4, "Vietnam", "POV: sunset from the boat.", "Sunset from the boat. No notes 🌅"),
  clip("not-just-beaches", "Temples, train street, city nights", 2, "Any", "Not just beaches.", "Temples, train street, city nights. Not just beaches 🛕"),
  clip("foam-party", "Foam party", 2, "Vietnam", "Foam party > group project.", "Foam party > group project 🫧"),

  // More activity shorts, from the films Cai added in December: Lombok surf camp, Komodo, the new Indonesia film,
  // Mad Monkey Panglao and north Vietnam. Two are slowed down from 60fps footage. No drinks in any of them.
  clip("never-surfed", "Never surfed? Perfect.", 6, "Indonesia", "Never surfed? Perfect.", "Never surfed? Perfect. Day one's on the sand, then you're on the wave 🏄"),
  clip("slow-mo-surf", "Surf, in slow motion", 5, "Indonesia", "This one deserved the slow-mo.", "Lombok waves, in slow-mo. It deserved it 🌊"),
  clip("jump-in", "Jump in, in slow motion", 6, "Indonesia", "Don't overthink it. Jump.", "Don't overthink it. Jump 🌊"),
  clip("indonesia-in-five", "Indonesia in five seconds", 5, "Indonesia", "Indonesia in 5 seconds.", "Waterfalls, Padar, surf, turtles, sunsets. Indonesia in five seconds 🇮🇩"),
  clip("new-mates", "Monkeys, turtles, horses, beach dogs", 2, "Any", "Meet your new mates.", "Monkeys, turtles, horses, beach dogs. Meet your new mates 🐒"),
  clip("volleyball", "Beach volleyball", 3, "Indonesia", "Beach volleyball > 9am lecture.", "Beach volleyball, then straight in the sea 🏐"),
  clip("north-vietnam", "North Vietnam: karsts, boats, mountain roads", 4, "Vietnam", "North Vietnam. No filter.", "Karst rivers, rowing boats, mountain passes. North Vietnam 🇻🇳"),
  clip("waterfalls", "Chasing waterfalls", 3, "Any", "Chasing waterfalls, not deadlines.", "Chasing waterfalls, not deadlines 💦"),
  clip("panglao", "Mad Monkey Panglao: pool, court, islands", 5, "Philippines", "Pool. Court. Islands next door.", "A pool, a court and islands next door. Mad Monkey Panglao 🇵🇭"),
  clip("surf-camp-day", "POV: a day at surf camp", 7, "Indonesia", "POV: a day at surf camp.", "Check the forecast. Paddle out. Laugh the whole way. Surf camp in Lombok 🏄"),
  clip("group-chat", "The group chat after this trip", 4, "Indonesia", "The group chat after this trip.", "The group chat after this trip is unmatched 📸"),

  // The whole films, with their own sound.
  { id: "allin-film", kind: "film", title: "ALL IN trips: the film", seconds: 27, shape: "9:16", sound: true, words: true, dest: "Any", drinks: false, for: ["allin"], onScreen: "", hook: "ALL IN trips: everything's in, you just turn up 🙌" },
  { id: "allin-film-clean", kind: "film", title: "ALL IN, no words", seconds: 27, shape: "9:16", sound: true, words: false, dest: "Any", drinks: false, for: ["allin", "any"], onScreen: "Your next trip 👀", hook: "Your next trip 👀" },
  { id: "check-in-film", kind: "film", title: "Checking in", seconds: 13, shape: "9:16", sound: true, words: false, dest: "Any", drinks: false, for: ["any"], onScreen: "POV: checking in at Mad Monkey", hook: "POV: checking in at Mad Monkey 🐒" },
  { id: "mad-monkey-film", kind: "film", title: "Mad Monkey in 16 seconds", seconds: 16, shape: "9:16", sound: true, words: false, dest: "Indonesia", drinks: true, for: ["any"], onScreen: "This is a hostel??", hook: "This is a hostel?? 🤯" },
  { id: "koh-sdach-film", kind: "film", title: "Koh Sdach wellness", seconds: 26, shape: "9:16", sound: true, words: false, dest: "Cambodia", drinks: false, for: ["any"], onScreen: "Island reset", hook: "An island reset in Cambodia 🏝️" },
  { id: "indonesia-film", kind: "film", title: "Indonesia ALL IN (feed post)", seconds: 45, shape: "4:5", sound: true, words: true, dest: "Indonesia", drinks: true, for: ["allin"], onScreen: "", hook: "Strangers become friends become stories 🇮🇩" },
];

export const libraryFile = (i: Pick<LibraryItem, "id" | "kind">) => `/ambassador/library/${i.kind}s/${i.id}.mp4`;
export const libraryPoster = (i: Pick<LibraryItem, "id" | "kind">) => `/ambassador/library/${i.kind}s/${i.id}.jpg`;

/** This week's three: an edit and two clips, new every Monday (the Content ideas plan's week). */
export function weeklyPicks(week = planWeek(), avoidDrinks = false) {
  const pool = LIBRARY.filter((i) => !(avoidDrinks && i.drinks));
  const edits = pool.filter((i) => i.kind === "edit");
  const clips = pool.filter((i) => i.kind === "clip");
  const at = <T>(list: T[], n: number) => list[((n % list.length) + list.length) % list.length]!;
  return [at(edits, week), at(clips, week * 2), at(clips, week * 2 + 1)];
}

/** Today's short, one a day in this order: the activity shorts first, then the best of the older clips, with no two
 *  shorts that share a shot close together. None has drinks in shot, so it's the same list for every ambassador.
 *  Starts again from the top when it runs out. */
export const DAILY: string[] = [
  "send-it", "never-surfed", "crew", "north-vietnam", "laos-in-five", "jump-in", "ha-giang-loop", "underwater",
  "volleyball", "golden-hour", "panglao", "game-on", "waterfalls", "boat-day", "new-mates", "summits", "surf-camp-day",
  "cliff-jump", "indonesia-in-five", "ha-giang-river", "group-chat", "locals", "slow-mo-surf", "pool-hop",
  "sunset-backflip", "laos-sky", "vietnam-river-dive", "fire-shows", "indonesia-water", "edit-uni-trip", "sunset-boat",
  "waterfall-lads", "not-just-beaches", "ha-giang-crew", "pov-beach-run", "foam-party", "sunrise-run", "vietnam-hook",
  "ha-giang-ride", "wellness-day", "check-in-montage", "get-offline", "pool-day", "foam-and-lanterns", "ha-giang-dinner",
  "brb-escaping", "edit-strangers-to-mates",
];

// 3 Jan 2027 was Beach days, until a can turned up in it (11 Dec 2026): now the uni trip edit, so no other day moves.

/** Day one of DAILY (5 Dec 2026). */
const DAILY_START = Date.UTC(2026, 11, 5) / 86_400_000;

/** Which day it is in the UK, as a day count, so everyone's on the same short all day. */
function ukDay(now: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" })
      .formatToParts(now)
      .map((x) => [x.type, x.value]),
  );
  return Date.UTC(Number(p["year"]), Number(p["month"]) - 1, Number(p["day"])) / 86_400_000;
}

/** Today's short and the next few, so an ambassador always has something to post. */
export function dailyShorts(now = new Date(), ahead = 3) {
  const items = DAILY.map((id) => LIBRARY.find((i) => i.id === id)!);
  const n = items.length;
  const k = (((ukDay(now) - DAILY_START) % n) + n) % n;
  return { today: items[k]!, next: Array.from({ length: ahead }, (_, j) => items[(k + j + 1) % n]!) };
}

/** The library in a few lines, for the Concierge. */
export function libraryIndex(avoidDrinks = false) {
  const pool = LIBRARY.filter((i) => !(avoidDrinks && i.drinks));
  const today = dailyShorts().today;
  return {
    where: "The Marketing tab's Video library: tap one, save it to the phone, post it with the words and caption shown.",
    sound: "Clips and our edits have no sound: add a trending sound in Instagram or TikTok, which helps them get seen. Films keep their own sound.",
    today: { title: today.title, words_to_add: today.onScreen, note: "Today's short, near the top of the Marketing tab, under Post today: a new one every day." },
    this_week: weeklyPicks(planWeek(), avoidDrinks).map((i) => i.title),
    videos: pool.map((i) => ({
      title: i.title,
      kind: i.kind === "edit" ? "our edit" : i.kind,
      seconds: i.seconds,
      shape: i.shape,
      ...(i.words ? { words_on_screen: true } : { words_to_add: i.onScreen }),
      where: i.dest,
      best_for: i.for.join(", "),
    })),
  };
}
