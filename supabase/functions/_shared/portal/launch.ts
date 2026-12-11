// The giveaway's launch, one job a day (Ewan, 22 Oct 2026: the giveaway opens on 1 November and
// starts with a bang). From the Friday before it opens to the last day entries count double, each
// day has its job, why it works, the steps and the words to paste. {uni} is the ambassador's uni
// and {link} their uni's giveaway link. Content ideas and the Concierge tab show it, and the
// Concierge reads the same days, so "what do I post today?" gets today's job.
// The words follow the brand voice: short lines, 1 to 3 emojis, and "#ad" plus the Instagram
// line on anything public about the giveaway.

import { LAUNCH_WEEK } from "../student/dates.ts";

export type LaunchCopy = { label: string; where: string; text: string };
export type LaunchDay = {
  date: string;
  title: string;
  why: string;
  steps: string[];
  copy: LaunchCopy[];
  /** A Story Studio design that makes the picture. */
  template?: string;
  /** A Content ideas idea to follow, by id. */
  idea?: string;
};

export const NOT_INSTAGRAM = "This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.";
const AD = "#ad @madmonkeyhostels ambassador · 18+, T&Cs at the link";

/** The Thursday before the giveaway opens: the first day of the plan. */
export const LAUNCH_PLAN_START = "2026-10-29";

/** "I'm a Mad Monkey ambassador": the words for Owen's video (Marketing tab), for anyone's first day. */
export const ANNOUNCE_CAPTION =
  "Officially a Mad Monkey ambassador at {uni} 🐒 Group trips round Southeast Asia that actually make it out of the group chat. Got questions about the trips? Ask me anything 🌴\n#ad @madmonkeyhostels ambassador";
export const ANNOUNCE_STORY = "Big news: I'm a Mad Monkey ambassador at {uni} 🐒\nAsk me anything about the trips 👇\n#ad @madmonkeyhostels ambassador";

export const LAUNCH_DAYS: LaunchDay[] = [
  {
    date: "2026-10-29",
    title: "Announce you're an ambassador",
    why: "People need to know you're the Mad Monkey person at {uni} before the giveaway lands. Mad Monkey made the video, so it's yours to post.",
    steps: [
      "On your Marketing tab, download the announcement video: the story version and the post version.",
      "Post the post version on your Instagram feed, and on TikTok if you use it, with the caption below.",
      "Put the story version on your story with a question box: 'Ask me anything about the trips'.",
      "Tag @madmonkeyhostels in both.",
    ],
    copy: [
      { label: "Caption", where: "Instagram post or TikTok caption", text: ANNOUNCE_CAPTION },
      { label: "Story", where: "Instagram story, with a question box", text: ANNOUNCE_STORY },
    ],
  },
  {
    date: "2026-10-30",
    title: "Tease it",
    why: "People need to know it's coming before it lands. A countdown gets them waiting for it.",
    steps: [
      "Post a story with a countdown sticker that ends on Sunday 1 November. Call it 'Mad Monkey giveaway'.",
      "Use the Win a free trip graphic from Story Studio, or your best travel photo.",
      "Anyone who asks what it is: 'Sunday 👀'.",
    ],
    copy: [{ label: "Story", where: "Instagram story, with a countdown sticker", text: `Something big lands for {uni} students on Sunday 👀\nTap the countdown so you don't miss it\n${AD}` }],
    template: "giveaway",
  },
  {
    date: "2026-10-31",
    title: "Halloween: say it out loud",
    why: "Everyone's out tonight. Telling people face to face beats any post.",
    steps: [
      "Share your countdown story again: it's tomorrow.",
      "On the night out, tell your mates there's a free trip giveaway tomorrow and you'll send them the link.",
      "Make sure you're in the group chats you'll want to send it to in the morning.",
    ],
    copy: [{ label: "Story", where: "Instagram story, with your countdown sticker", text: `Tomorrow 🎃\n{uni}'s free trip giveaway goes live. Free to enter.\n${AD}\n${NOT_INSTAGRAM}` }],
  },
  {
    date: "2026-11-01",
    title: "Launch day",
    why: "From today until Saturday, every entry counts double: getting in, following, story shares and mates. Everything you share this week works twice as hard.",
    steps: [
      "Put your giveaway link in your Instagram and TikTok bio.",
      "Post the launch post with the Win a free trip graphic from Story Studio.",
      "Story it with a link sticker in the morning, and again in the evening.",
      "Send it to every group chat you're in: flat, course, societies, mates at {uni}.",
      "Tell everyone all entries count double this week.",
    ],
    copy: [
      { label: "Bio", where: "Instagram and TikTok bio", text: "Win a free trip to Southeast Asia 🌴 Free to enter ↓\n{link}" },
      {
        label: "Launch post",
        where: "Instagram post or TikTok caption",
        text: `It's live 🚨 Mad Monkey are giving {uni} students a free trip to Southeast Asia every term, plus 7 free nights every month. November's winner takes a mate. Free to enter: link in bio. Share this to your story for +3 entries 🔁\n#ad #madmonkey · 18+, T&Cs at the link\n${NOT_INSTAGRAM}`,
      },
      { label: "Story", where: "Instagram story, with a link sticker", text: `The Mad Monkey giveaway is LIVE at {uni} 🌴\nA free trip every term, 7 free nights every month. Takes 10 seconds 👇\n${AD}\n${NOT_INSTAGRAM}` },
      {
        label: "Group chat",
        where: "WhatsApp, flat, course and society chats",
        text: "It's live!! Mad Monkey are giving {uni} students a free trip to SE Asia every term + 7 free nights every month 🌴 Takes 10 seconds: first name, WhatsApp and email: {link}\nEvery entry counts double this week, and every mate who gets in on your link is +10 for you 👀",
      },
    ],
    template: "giveaway",
  },
  {
    date: "2026-11-02",
    title: "Posters up",
    why: "Posters work all week while you're in lectures, and each spot's QR code shows you which one brings people in.",
    steps: [
      "On your Giveaway tab, print the poster for each spot: library, SU, halls, gym.",
      "Check with the SU or the building before you put anything up.",
      "Snap each poster once it's up and put it on your story.",
    ],
    copy: [{ label: "Story", where: "Instagram story, a photo of your poster", text: `Spotted around {uni} 👀 Scan it, or tap here, to win a free trip\n${AD}\n${NOT_INSTAGRAM}` }],
  },
  {
    date: "2026-11-03",
    title: "Your first video",
    why: "Videos reach people who don't follow you yet. This one is easy, and everyone has the group chat.",
    steps: [
      "Screen-record a scroll through a group chat full of 'we should go travelling' messages (no real names or numbers).",
      "Cut to the giveaway page on your phone.",
      "Text on screen: the hook, then 'free trip giveaway for {uni} students'.",
      "Post it on TikTok and as a Reel, then send it to your group chats.",
    ],
    copy: [
      {
        label: "Caption",
        where: "TikTok or Reel caption",
        text: `POV: the trip actually made it out of the group chat 🌴 Free trip giveaway for {uni} students: link in bio\n#ad #madmonkey · 18+, T&Cs at the link\n${NOT_INSTAGRAM}`,
      },
    ],
    idea: "group-chat",
  },
  {
    date: "2026-11-04",
    title: "Who are you taking?",
    why: "November's winner takes a mate, so people tag the friend they'd bring. Every tag is someone new.",
    steps: [
      "Story with a question box: 'Who are you taking?'",
      "Share the best answers, but only if the person's happy for you to.",
      "Reply to every DM today, even if it's just the link.",
    ],
    copy: [{ label: "Story", where: "Instagram story, with a question box", text: `November's winner takes a mate 👯 7 free nights for two at Mad Monkey. Who are you taking? 👇\n${AD}\n${NOT_INSTAGRAM}` }],
    template: "question",
  },
  {
    date: "2026-11-05",
    title: "Societies",
    why: "One society chat can reach a hundred people, and the committee can share it for you.",
    steps: [
      "Pick three societies you're in or know: a sports team, a travel society, your course.",
      "Message someone on each committee with the words below.",
      "Offer to come along to a social and tell people about it.",
    ],
    copy: [
      {
        label: "Message to a committee",
        where: "Instagram DM or WhatsApp",
        text: "Hey! I'm the Mad Monkey ambassador at {uni} 🐒 They're giving {uni} students a free trip to SE Asia every term + 7 free nights every month, and it's free to enter. Would you mind sharing it in the society chat? {link}\nHappy to come to a social and tell people about it too.",
      },
    ],
  },
  {
    date: "2026-11-06",
    title: "Two days of double entries left",
    why: "A deadline gets people moving. After Saturday, entries go back to normal.",
    steps: [
      "Story: 48 hours of double entries left.",
      "Send the link round your group chats again.",
      "Message anyone who said 'later'.",
    ],
    copy: [
      { label: "Story", where: "Instagram story, with a link sticker", text: `48 hours left 🔥 Every entry counts double until midnight on Saturday. Not in yet? 👇\n${AD}\n${NOT_INSTAGRAM}` },
      { label: "Group chat", where: "WhatsApp and group chats", text: "2 days left to get double entries, and +10 for every mate you bring in 👀 Free trip to SE Asia for {uni} students: {link}" },
    ],
  },
  {
    date: "2026-11-07",
    title: "Last day of double entries",
    why: "Last call. From tomorrow, entries are back to normal.",
    steps: [
      "Story first thing: it's the last day.",
      "One more push in your group chats.",
      "Check your Giveaway tab: see which posters brought people in, and put more up there next week.",
    ],
    copy: [
      { label: "Story", where: "Instagram story, with a link sticker", text: `Last day 🚨 Entries count double until midnight. Free trip giveaway for {uni} students 👇\n${AD}\n${NOT_INSTAGRAM}` },
      { label: "Group chat", where: "WhatsApp and group chats", text: "Last day for double entries 🚨 Every mate who gets in on your link today is +10. Free trip to SE Asia: {link}" },
    ],
  },
];

const ukDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);

/** Where the launch is up to: before it, on a day of it, or over. */
export function launchState(now = new Date()) {
  const today = ukDay(now);
  const day = LAUNCH_DAYS.findIndex((d) => d.date === today);
  if (today > LAUNCH_WEEK.end) return { phase: "over" as const, today };
  if (day >= 0) return { phase: "on" as const, today, day: LAUNCH_DAYS[day]!, index: day };
  const days = Math.round((Date.parse(`${LAUNCH_PLAN_START}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86_400_000);
  return { phase: "before" as const, today, days_to_go: days };
}

/** The words, with the ambassador's uni and link in. Without a link, the link line says to add it. */
export function fillLaunch(text: string, o: { uni: string; link: string | null }) {
  return text.replaceAll("{uni}", o.uni).replaceAll("{link}", o.link ?? "[your giveaway link]");
}

/** "Sunday 1 November" from "2026-11-01". */
export function launchDayLabel(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/London" }).replace(",", "");
}

/** Ewan's messages to the ambassador WhatsApp group through the launch, on the day to send each. */
export const LAUNCH_GROUP_MESSAGES: { date: string; when: string; text: string }[] = [
  {
    date: "2026-10-29",
    when: "Thursday morning",
    text: "Morning team 🐒 The giveaway goes live this Sunday, 1 November!\nYour launch plan is in the portal now: Content ideas → Launch week. One job a day, with the words ready to copy and your link already in.\nToday's job: announce you're a Mad Monkey ambassador. The video's on your Marketing tab. Stuck on anything? Ask the Concierge.",
  },
  {
    date: "2026-10-31",
    when: "Saturday afternoon",
    text: "Tomorrow's the big one 🎃 Share your countdown story again, and tonight tell everyone you're out with: free trip giveaway tomorrow, you'll send them the link. Get your group chats ready for the morning.",
  },
  {
    date: "2026-11-01",
    when: "Sunday, around 9am",
    text: "WE'RE LIVE 🚨 The Mad Monkey giveaway is open!\nToday: giveaway link in your bio, launch post up, story with a link sticker, and the link in every group chat. The words are all in Content ideas → Launch week.\nAll week, every entry counts double, and every mate who gets in on someone's link is +10. And the League starts today 🏆",
  },
  {
    date: "2026-11-04",
    when: "Wednesday",
    text: "Halfway through launch week 🔥 Have a look at the League to see where you're at.\nToday's job: November's winner takes a mate, so ask people who they'd take. Posters up yet? Each spot's QR code shows you which one's working.",
  },
  {
    date: "2026-11-07",
    when: "Saturday morning",
    text: "Last day of double entries 🚨 Every entry counts double today and every mate on a link is +10. Tomorrow it's back to normal.\nOne last story, one last push in your group chats. Proud of you lot 🐒",
  },
];

/** Today's message for the group, or the next one coming up. Null once the launch is over. */
export function nextGroupMessage(now = new Date()) {
  const today = ukDay(now);
  const m = LAUNCH_GROUP_MESSAGES.find((x) => x.date >= today);
  return m ? { ...m, today: m.date === today } : null;
}
