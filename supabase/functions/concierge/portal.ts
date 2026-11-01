// What the portal teaches, for the Concierge: the Content ideas library (ideas, story sets,
// this week's plan and the giveaway's launch plan) and the Sell tab's playbooks. Read from the
// same files the tabs read (../_shared/portal), so the Concierge never suggests something the
// portal doesn't show.

import { CONTENT_IDEAS, STICKER_LABEL, STORY_IDEAS, planWeek, weekPlan, type ContentIdea, type StoryIdea } from "../_shared/portal/content-ideas.ts";
import { giveawayStoriesIndex } from "../_shared/portal/giveaway-stories.ts";
import { LAUNCH_DAYS, fillLaunch, launchDayLabel, launchState } from "../_shared/portal/launch.ts";
import { libraryIndex } from "../_shared/portal/library.ts";
import { kitFor } from "../_shared/portal/post-kit.ts";
import { PLAYBOOKS, type Playbook } from "../_shared/portal/sales.ts";
import { forRegion, type Region } from "../_shared/portal/region.ts";
import { longDate } from "../_shared/student/dates.ts";

export const CONTENT_VIEWS = ["launch", "week", "ideas", "stories", "one", "videos", "giveaway_stories", "trends", "pushes"] as const;

// Story Studio's designs (src/lib/story-templates.ts), by the name the ambassador sees on the button.
const STUDIO: Record<string, string> = {
  "trip-live": "The trip is live",
  spots: "Spots left",
  countdown: "Days to go",
  weekly: "Price per week",
  day: "Itinerary day card",
  mates: "Bring your mates",
  giveaway: "Win a free trip",
  draw: "Draw countdown",
  enter: "How to enter",
  "this-or-that": "This or that",
  question: "Ask me anything",
  quote: "Real traveller quote",
  squad: "Squad Leader deal",
  allin: "ALL IN trip spotlight",
  "winter-break": "Winter break: A or B",
};
const studio = (id?: string) => (id ? `Content ideas → Story Studio → "${STUDIO[id] ?? id}"` : undefined);
/** The video and design that come with an idea on its page (and in Swipe), made for them and ready to save. */
function readyToPost(id: string, region: Region) {
  const k = kitFor(id, { avoidDrinks: region === "US" });
  return {
    video: k.videos[0]?.title,
    design: STUDIO[k.designs[0]!] ?? k.designs[0],
    where: "On the idea's page and in Swipe, under Ready to post: the video and the design with their uni, link and trip in, each with a Save button. If a design needs something that isn't live yet (their trip on sale, their giveaway), the next one is used.",
  };
}

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9£$]+/).filter((w) => w.length > 2);

/** How well a text matches the search words: one point per word found. */
function score(text: string, query: string): number {
  const hay = text.toLowerCase();
  return words(query).filter((w) => hay.includes(w)).length;
}

function ideaText(i: ContentIdea) {
  return [i.name, i.why_it_works, ...i.hooks, i.caption, i.hashtags, ...i.angles.map((a) => `${a.niche} ${a.how}`), i.for.join(" "), i.media, i.platforms.join(" ")].join(" ");
}
function storyText(s: StoryIdea) {
  return [s.name, s.goal, s.when, s.tip, ...s.frames.map((f) => f.text), s.for.join(" ")].join(" ");
}

function ideaView(i: ContentIdea, region: Region) {
  return {
    id: i.id,
    name: i.name,
    kind: i.kind,
    for: i.for,
    what_you_post: i.media === "video" ? "a video (TikTok, or an Instagram Reel)" : i.media === "carousel" ? "a carousel (slides)" : "one photo post",
    platforms: i.platforms,
    ...(i.is_pick ? { make_this_one_first: true } : {}),
    why_it_works: i.why_it_works,
    hooks: i.hooks,
    steps: i.steps,
    angles: i.angles.map((a) => `${a.niche}: ${a.how}`),
    caption: i.caption,
    hashtags: i.hashtags,
    effort: i.effort_tags,
    ...(i.tt ? { on_tiktok: i.tt } : {}),
    ...(i.ig ? { on_instagram: i.ig } : {}),
    ...(i.template ? { graphic: studio(i.template) } : {}),
    ready_to_post: readyToPost(i.id, region),
  };
}

function storyView(s: StoryIdea, region: Region) {
  return {
    id: s.id,
    name: s.name,
    goal: s.goal,
    when_to_post: s.when,
    for: s.for,
    ...(s.is_pick ? { make_this_one_first: true } : {}),
    frames: s.frames.map((f, n) => `${n + 1}. ${f.text}${f.sticker ? ` [${STICKER_LABEL[f.sticker]}]` : ""}${f.note ? ` (${f.note})` : ""}`),
    tip: s.tip,
    ...(s.template ? { graphic: studio(s.template) } : {}),
    ready_to_post: readyToPost(s.id, region),
  };
}

type ContentInput = { view?: string; id?: string; for?: string; platform?: string; media?: string; query?: string; next?: boolean };

/** The giveaway's launch plan: where it's up to, today's job, and every day, with their uni and link in. */
export function launchPlan(now: Date, who: { uni: string; link: string | null }) {
  const state = launchState(now);
  const fill = (t: string) => fillLaunch(t, who);
  const view = (d: (typeof LAUNCH_DAYS)[number]) => ({
    day: launchDayLabel(d.date),
    job: d.title,
    why: fill(d.why),
    steps: d.steps.map(fill),
    words_to_paste: d.copy.map((c) => ({ label: c.label, where: c.where, text: fill(c.text) })),
    ...(d.template ? { graphic: studio(d.template) } : {}),
    ...(d.idea ? { content_idea: d.idea } : {}),
  });
  return {
    giveaway_opens: "Sunday 1 November 2026. Every entry counts double from 1 to 7 November: +2 to get in, +10 a mate, +2 to follow, +6 to share the post.",
    where_it_is_up_to:
      state.phase === "on"
        ? `Day ${state.index + 1} of ${LAUNCH_DAYS.length}: ${launchDayLabel(state.day.date)}, "${state.day.title}".`
        : state.phase === "before"
          ? `The plan starts on ${launchDayLabel(LAUNCH_DAYS[0]!.date)}, in ${state.days_to_go} day${state.days_to_go === 1 ? "" : "s"}. Before then: get ready (link in bio, posters printed, group chats lined up).`
          : "Launch week is over: use this week's plan instead (view week).",
    ...(who.link ? {} : { no_link_yet: "Their uni's giveaway isn't open yet, so the words show [your giveaway link]. Tell them Ewan will switch it on; don't make a link up." }),
    ...(state.phase === "on" ? { today: view(state.day) } : {}),
    days: LAUNCH_DAYS.map((d) => (state.phase === "on" && d.date === state.day.date ? { day: launchDayLabel(d.date), job: d.title, today: true } : view(d))),
    where: "The same plan is on their Content ideas tab, under Launch week, with a Copy button on every piece.",
  };
}

/** The Content ideas tab, as data: the launch plan, this week's plan, feed ideas, story sets, or one of them in full. */
export function contentIdeas(input: ContentInput, region: Region, now = new Date(), who: { uni: string; link: string | null } = { uni: "your uni", link: null }) {
  const ideas = forRegion(CONTENT_IDEAS, region);
  const stories = forRegion(STORY_IDEAS, region);
  const view = CONTENT_VIEWS.includes(input.view as (typeof CONTENT_VIEWS)[number]) ? input.view : input.id ? "one" : input.query ? "ideas" : "week";

  if (view === "launch") return launchPlan(now, who);
  // The Marketing tab's videos (US ambassadors don't get the ones with drinks in shot) and the Giveaway tab's stories.
  if (view === "videos") return libraryIndex(region === "US");
  if (view === "giveaway_stories") return giveawayStoriesIndex(now);

  if (view === "one" || input.id) {
    const id = String(input.id ?? "");
    const idea = ideas.find((i) => i.id === id);
    if (idea) return { idea: ideaView(idea, region) };
    const story = stories.find((s) => s.id === id);
    if (story) return { story_set: storyView(story, region) };
    return { error: "No idea with that id. Call content_ideas with view ideas or stories to see what there is." };
  }

  if (view === "week") {
    // The week runs Monday to Sunday, like the plan on the Content ideas tab. Next week's is there from Friday on.
    const week = planWeek(now.getTime()) + (input.next ? 1 : 0);
    const monday = new Date(Date.UTC(2026, 0, 5) + week * 7 * 86_400_000);
    const plan = weekPlan(week, region);
    return {
      week: `Monday ${longDate(monday)} to Sunday ${longDate(new Date(monday.getTime() + 6 * 86_400_000))}`,
      where: input.next
        ? "Next week's plan. Their Content ideas tab shows it from Monday, under This week."
        : "The same plan is on their Content ideas tab, under This week, where they can tick off what they've posted.",
      days: plan.map((d, n) => {
        const date = new Date(monday.getTime() + n * 86_400_000);
        const full = d.story ? stories.find((s) => s.id === d.id) : ideas.find((i) => i.id === d.id);
        const detail = full && "frames" in full ? storyView(full, region) : full ? ideaView(full as ContentIdea, region) : null;
        return { day: `${d.day} ${longDate(date)}`, post: d.label, idea: d.idea, ...(detail ? { detail } : {}) };
      }),
      rhythm: "Stories on Monday, Wednesday, Friday and Sunday; a TikTok or Reel on Tuesday and Saturday; a carousel or post on Thursday.",
    };
  }

  const filtered = <T extends { for: string[] }>(list: T[], text: (x: T) => string) => {
    let out = list;
    if (input.for) out = out.filter((x) => x.for.some((f) => f.toLowerCase() === String(input.for).toLowerCase()));
    if (input.query) {
      const ranked = out.map((x) => ({ x, s: score(text(x), input.query!) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s);
      out = ranked.length ? ranked.map((r) => r.x) : out;
    }
    return out;
  };

  if (view === "stories") {
    const list = filtered(stories, storyText);
    return { story_sets: list.slice(0, 4).map((x) => storyView(x, region)), more: Math.max(0, list.length - 4), where: "All of them are on the Content ideas tab, under Instagram stories." };
  }

  let list = filtered(ideas, ideaText);
  if (input.platform) list = list.filter((i) => i.platforms.includes(input.platform!.toLowerCase() as ContentIdea["platforms"][number]));
  if (input.media) list = list.filter((i) => i.media === input.media);
  // The picks first when nothing narrows it down: they're the ones to make first.
  if (!input.query) list = [...list].sort((a, b) => Number(!!b.is_pick) - Number(!!a.is_pick));
  return { ideas: list.slice(0, 4).map((x) => ideaView(x, region)), more: Math.max(0, list.length - 4), where: "All of them are on the Content ideas tab, with a filter for TikTok and Instagram." };
}

function playbookView(p: Playbook) {
  return { id: p.id, title: p.title, sub: p.sub, group: p.group, sections: p.sections.map((s) => ({ heading: s.heading, points: s.points, ...(s.say ? { say_it_like_this: s.say } : {}) })) };
}

/** The ids and titles, for the tool description. */
export function playbookIndex(): string {
  return PLAYBOOKS.map((p) => `${p.id} (${p.title}${p.regions?.length === 1 ? `, ${p.regions[0]} only` : ""})`).join(", ");
}

/** The Sell tab's playbooks: one by id, or the best two for a search. */
export function salesPlaybook(input: { id?: string; query?: string }, region: Region) {
  const books = forRegion(PLAYBOOKS, region);
  if (input.id) {
    const p = books.find((b) => b.id === input.id);
    return p ? { playbook: playbookView(p), where: `On the Sell tab: ${p.group}, "${p.title}".` } : { error: "No playbook with that id for this ambassador. Search with query instead." };
  }
  const q = String(input.query ?? "");
  const ranked = books
    .map((b) => ({ b, s: score([b.title, b.sub, ...b.sections.flatMap((s) => [s.heading, ...s.points, s.say ?? ""])].join(" "), q) }))
    .filter((r) => r.s > 0)
    .sort((a, b) => b.s - a.s);
  if (!ranked.length) return { error: "Nothing matched. Pass an id from the list in the tool description." };
  return { playbooks: ranked.slice(0, 2).map((r) => playbookView(r.b)), where: "On the Sell tab." };
}
