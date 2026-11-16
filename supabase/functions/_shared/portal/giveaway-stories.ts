// The giveaway's ready-made stories, by name: what each one is, its row in the gallery, the Instagram sticker to
// add and when it works best. The designs themselves are drawn in the browser (src/lib/giveaway-stories.ts);
// this list is shared so the Giveaway tab and the Concierge name them the same way.

import { inLaunchWeek } from "../student/dates.ts";

/** The gallery's rows, in order. */
export const GIVEAWAY_KINDS = [
  "Launch & announce",
  "The prizes",
  "How to enter",
  "Countdowns",
  "Mates & tags",
  "Polls & quizzes",
  "Just for fun",
  "Seasonal",
  "Proof it's working",
] as const;
export type GiveawayKind = (typeof GIVEAWAY_KINDS)[number];

const LINK = "Link sticker with your giveaway link";

export type GiveawayStoryInfo = { id: string; label: string; kind: GiveawayKind; sticker: string; when: string; desc: string };

export const GIVEAWAY_STORY_INFO: GiveawayStoryInfo[] = [
  { id: "gw-its-live", label: "It's live", kind: "Launch & announce", sticker: LINK, when: "Launch day, then any time",
    desc: "The big announcement: both prizes and the price (free)." },
  { id: "gw-boarding-pass", label: "Boarding pass", kind: "Launch & announce", sticker: LINK, when: "Any time",
    desc: "A boarding pass from your uni to Southeast Asia. Fare: £0." },
  { id: "gw-launch-week", label: "Double entries", kind: "Launch & announce", sticker: LINK, when: "Your double week only (your giveaway's first week open)",
    desc: "Double week only: every entry counts double, and every mate who gets in on your link is worth 10." },
  { id: "gw-two-draws", label: "Two draws", kind: "The prizes", sticker: LINK, when: "Any time",
    desc: "Two draws, two chances: 7 free nights every month, a free trip every term." },
  { id: "gw-seven-nights", label: "7 free nights", kind: "The prizes", sticker: LINK, when: "The second half of each month",
    desc: "A giant 7: a dorm bed at any Mad Monkey hostel, drawn every month." },
  { id: "gw-any-trip", label: "Any trip you like", kind: "The prizes", sticker: LINK, when: "Any time",
    desc: "The termly prize: any Mad Monkey trip. Four destinations on a grid." },
  { id: "gw-plus-one", label: "You + a mate", kind: "The prizes", sticker: "Mention sticker: tag who you'd take", when: "November only",
    desc: "November's prize is for two. Tag who you'd take." },
  { id: "gw-swap", label: "Or $75 off", kind: "The prizes", sticker: LINK, when: "Any time",
    desc: "Win 7 free nights, or swap them for $75 off an ALL IN trip." },
  { id: "gw-three-steps", label: "3 steps", kind: "How to enter", sticker: LINK, when: "Any time",
    desc: "Tap, fill in three boxes, you're in both draws." },
  { id: "gw-max-entries", label: "Max your entries", kind: "How to enter", sticker: LINK, when: "A few days after launch",
    desc: "An entries meter: get in, follow, share, three mates." },
  { id: "gw-checklist", label: "Checklist", kind: "How to enter", sticker: LINK, when: "Any time",
    desc: "Four boxes to tick, with what each one's worth." },
  { id: "gw-is-it-legit", label: "Is it legit?", kind: "How to enter", sticker: "Question sticker: 'Ask me about the giveaway'", when: "Any time",
    desc: "The questions everyone asks, answered on one card." },
  { id: "gw-myth-fact", label: "Myth vs fact", kind: "How to enter", sticker: LINK, when: "Any time",
    desc: "Three myths, three facts. Kills the 'what's the catch?'." },
  { id: "gw-calendar", label: "Draw day calendar", kind: "Countdowns", sticker: "Countdown sticker set to the draw", when: "Any time in the month",
    desc: "This month's calendar with the draw day circled." },
  { id: "gw-ticker", label: "Draw closes ticker", kind: "Countdowns", sticker: "Countdown sticker set to the draw", when: "The last week before a draw",
    desc: "Days left, between two scrolling 'draw closes' bands." },
  { id: "gw-last-chance", label: "Last chance", kind: "Countdowns", sticker: "Countdown sticker set to the draw", when: "The last three days of the month",
    desc: "The final push: shows in the last three days before a draw." },
  { id: "gw-trip-countdown", label: "Free trip countdown", kind: "Countdowns", sticker: "Countdown sticker set to the term draw", when: "Any time in term",
    desc: "Days until this term's free trip draw." },
  { id: "gw-tag-crew", label: "Tag your crew", kind: "Mates & tags", sticker: "Mention sticker, or 'Add yours': 'Tag your travel crew'", when: "Any time",
    desc: "Get people tagging their travel crew. Every mate on your link is more entries." },
  { id: "gw-you-and-who", label: "You + who?", kind: "Mates & tags", sticker: "Mention sticker", when: "Any time",
    desc: "Two photos: you, and a question mark. Tag them." },
  { id: "gw-flat", label: "Get your flat in", kind: "Mates & tags", sticker: LINK, when: "Evenings, when everyone's home",
    desc: "The maths of mates: 1, 3, 6 and what they're worth." },
  { id: "gw-beach-or-mountains", label: "Beach or mountains?", kind: "Polls & quizzes", sticker: "Poll sticker: Beach / Mountains", when: "Any time",
    desc: "If you won: beach or mountains? A poll everyone answers." },
  { id: "gw-first-stop", label: "Pick your first stop", kind: "Polls & quizzes", sticker: "Quiz or poll sticker: A, B, C, D", when: "Any time",
    desc: "Four destinations, A to D. Works with a quiz or poll sticker." },
  { id: "gw-guess-where", label: "Guess where", kind: "Polls & quizzes", sticker: "Quiz sticker: the right answer is in the caption", when: "Any time",
    desc: "A photo and three guesses. Set the quiz sticker's answer to the country." },
  { id: "gw-rate-view", label: "Rate this view", kind: "Polls & quizzes", sticker: "Emoji slider sticker 😍", when: "Any time",
    desc: "One big view and a slider. Easy taps, lots of replies." },
  { id: "gw-would-you-rather", label: "Would you rather", kind: "Polls & quizzes", sticker: "Poll sticker: A / B", when: "Exam season, or any time",
    desc: "A week in the library, or 7 free nights in Southeast Asia?" },
  { id: "gw-ask-me", label: "Ask me anything", kind: "Polls & quizzes", sticker: "Question sticker: 'Ask me about the giveaway'", when: "A day or two after launch",
    desc: "Room for a question sticker. Answer the best ones as follow-up stories." },
  { id: "gw-notes", label: "Notes app", kind: "Just for fun", sticker: LINK, when: "Any time",
    desc: "A Notes-app wishlist: where you'd spend 7 free nights." },
  { id: "gw-search", label: "Search bar", kind: "Just for fun", sticker: LINK, when: "Any time",
    desc: "'How to get a free trip to Asia as a student', searched for them." },
  { id: "gw-group-chat", label: "Group chat", kind: "Just for fun", sticker: LINK, when: "Any time",
    desc: "The flat group chat finding out about it." },
  { id: "gw-receipt", label: "The receipt", kind: "Just for fun", sticker: LINK, when: "Any time",
    desc: "A till receipt for entering. Total: £0.00." },
  { id: "gw-pov", label: "POV", kind: "Just for fun", sticker: LINK, when: "Any time",
    desc: "POV: you're the one who actually entered." },
  { id: "gw-brb", label: "BRB", kind: "Just for fun", sticker: LINK, when: "Any time",
    desc: "BRB, entering a giveaway." },
  { id: "gw-green-flags", label: "Green flags", kind: "Just for fun", sticker: LINK, when: "Any time",
    desc: "A Notes-app list of the giveaway's green flags." },
  { id: "gw-hostel-dog", label: "Do it for him", kind: "Just for fun", sticker: LINK, when: "Any time",
    desc: "The hostel dog wants you to enter." },
  { id: "gw-breaking", label: "Breaking news", kind: "Just for fun", sticker: LINK, when: "Launch week",
    desc: "A breaking-news style announcement for your uni." },
  { id: "gw-lecture", label: "Boring lecture?", kind: "Just for fun", sticker: LINK, when: "Weekday mornings",
    desc: "For the 9am lecture: enter a giveaway instead." },
  { id: "gw-revision", label: "Revision break", kind: "Seasonal", sticker: LINK, when: "Exam season",
    desc: "A 10-second revision break." },
  { id: "gw-christmas", label: "All I want for Christmas", kind: "Seasonal", sticker: LINK, when: "November and December",
    desc: "All I want for Christmas is a free trip. With the term draw date." },
  { id: "gw-new-year", label: "New year, new stamps", kind: "Seasonal", sticker: LINK, when: "December and January",
    desc: "New year, new passport stamps." },
  { id: "gw-signups", label: "Students already in", kind: "Proof it's working", sticker: LINK, when: "Once 10 or more are in",
    desc: "How many students at your uni are already in. Shows from 10 sign-ups." },
  { id: "gw-uni-vs-uni", label: "Uni vs uni", kind: "Proof it's working", sticker: LINK, when: "Once three unis have sign-ups",
    desc: "This month's sign-ups, uni against uni, with yours highlighted." },
  { id: "gw-traveller", label: "Real traveller", kind: "Proof it's working", sticker: LINK, when: "Any time",
    desc: "A real Mad Monkey traveller's words, with the giveaway link." },
];

/**
 * Ewan's launch week graphics (2 Nov 2026): finished images in public/ambassador/launch-week, with no uni or link on
 * them, so one set works for everyone and all they add is a link sticker. On the Giveaway tab from 1 to 7 November.
 */
export const LAUNCH_GRAPHICS = [
  { id: "double-entries", label: "Double Entries", when: "Post first", desc: "All four doubled entries: +2 to get in, +2 to follow, +6 to share the post and +10 a mate." },
  { id: "bring-mates", label: "Bring Mates", when: "Midweek", desc: "+10 a mate, up to +100 for 10 mates." },
  { id: "stack-it-up", label: "Stack It Up", when: "Midweek", desc: "How to reach 40 entries this week." },
  { id: "seven-free-nights", label: "7 Free Nights", when: "Any day", desc: "November's prize for the winner and a mate, drawn on 30 November." },
  { id: "last-chance", label: "Last Chance", when: "Friday and Saturday", desc: "Double entries end at midnight on Saturday 7 November." },
] as const;

/** The stories in a few lines, for the Concierge. Some only show when their facts hold (launch week, the last three days). */
export function giveawayStoriesIndex(now = new Date()) {
  return {
    ...(inLaunchWeek(now)
      ? {
          launch_week_graphics: {
            where: "The Giveaway tab, at the top, under Launch week graphics: tap Save, then post it with a link sticker that has their giveaway link. They have no uni or link on them.",
            graphics: LAUNCH_GRAPHICS.map((g) => `${g.label} (${g.desc} Best: ${g.when}.)`),
          },
        }
      : {}),
    where: "The Giveaway tab, under Stories for your giveaway: tap one, save it, post it with the sticker it says. Each is filled in with their uni, link and the draw dates.",
    rows: GIVEAWAY_KINDS.map((k) => ({
      row: k,
      stories: GIVEAWAY_STORY_INFO.filter((s) => s.kind === k).map((s) => `${s.label} (${s.desc} Sticker: ${s.sticker}. Best: ${s.when}.)`),
    })),
  };
}
