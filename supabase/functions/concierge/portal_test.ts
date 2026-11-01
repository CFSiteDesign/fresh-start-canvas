// deno test --no-lock supabase/functions/concierge/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { CONTENT_IDEAS, STORY_IDEAS, planWeek, weekPlan } from "../_shared/portal/content-ideas.ts";
import { LAUNCH_GRAPHICS } from "../_shared/portal/giveaway-stories.ts";
import { PLAYBOOKS } from "../_shared/portal/sales.ts";
import { contentIdeas, playbookIndex, salesPlaybook } from "./portal.ts";
import { addEvidence, check, evidenceFrom } from "./verify.ts";

const SUNDAY = new Date("2026-10-25T12:00:00Z");

Deno.test("this week's plan is the Content ideas tab's plan, Monday to Sunday with real dates", () => {
  const r = contentIdeas({ view: "week" }, "UK", SUNDAY) as { week: string; days: { day: string; idea: string; detail?: unknown }[] };
  assertEquals(r.week, "Monday 19 October 2026 to Sunday 25 October 2026");
  assertEquals(r.days.length, 7);
  assertEquals(r.days[0]!.day, "Mon 19 October 2026");
  assertEquals(r.days[6]!.day, "Sun 25 October 2026");
  // The same picks the tab shows this week.
  assertEquals(r.days.map((d) => d.idea), weekPlan(planWeek(SUNDAY.getTime()), "UK").map((d) => d.idea));
  assert(r.days.every((d) => d.detail), "every day comes with the idea in full");
  // Monday's plan starts a new week, and on a Sunday next week's is one ask away.
  const mon = contentIdeas({ view: "week" }, "UK", new Date("2026-10-26T09:00:00Z")) as { week: string; days: { idea: string }[] };
  assertEquals(mon.week, "Monday 26 October 2026 to Sunday 1 November 2026");
  const next = contentIdeas({ view: "week", next: true }, "UK", SUNDAY) as { week: string; days: { idea: string }[] };
  assertEquals(next.week, mon.week);
  assertEquals(next.days.map((d) => d.idea), mon.days.map((d) => d.idea));
});

Deno.test("the plan's dates count as evidence, so a dated plan passes the honesty check", () => {
  const r = contentIdeas({ view: "week" }, "UK", SUNDAY);
  const ev = evidenceFrom("");
  addEvidence(ev, JSON.stringify(r));
  assertEquals(check("Post the carousel on Thursday 22 October and a story on 25 October.", ev), []);
  assertEquals(check("Post it on 3 November.", ev).length, 1);
});

Deno.test("ideas filter by platform, media and search words, picks first", () => {
  const all = contentIdeas({ view: "ideas" }, "UK", SUNDAY) as { ideas: { name: string; make_this_one_first?: boolean }[]; more: number };
  assertEquals(all.ideas.length, 4);
  assert(all.ideas[0]!.make_this_one_first, "a pick comes first");
  const carousels = contentIdeas({ view: "ideas", media: "carousel" }, "UK", SUNDAY) as { ideas: { what_you_post: string }[] };
  assert(carousels.ideas.length > 0 && carousels.ideas.every((i) => i.what_you_post.includes("carousel")));
  const chat = contentIdeas({ view: "ideas", query: "group chat" }, "UK", SUNDAY) as { ideas: { id: string }[] };
  assertEquals(chat.ideas[0]!.id, "group-chat");
});

Deno.test("story sets come frame by frame with the sticker named", () => {
  const r = contentIdeas({ view: "stories" }, "UK", SUNDAY) as { story_sets: { frames: string[] }[] };
  assert(r.story_sets.length > 0);
  assert(r.story_sets.some((s) => s.frames.some((f) => f.includes("[Link sticker]"))));
});

Deno.test("one idea by id, with its Story Studio graphic by name", () => {
  const withGraphic = CONTENT_IDEAS.find((i) => i.template === "weekly")!;
  const r = contentIdeas({ id: withGraphic.id }, "UK", SUNDAY) as { idea: { graphic?: string } };
  assertEquals(r.idea.graphic, 'Content ideas → Story Studio → "Price per week"');
  const s = contentIdeas({ id: STORY_IDEAS[0]!.id }, "UK", SUNDAY) as { story_set?: unknown };
  assert(s.story_set);
  assert("error" in contentIdeas({ id: "nope" }, "UK", SUNDAY));
});

Deno.test("UK and US ambassadors each get their own ideas", () => {
  const usOnly = CONTENT_IDEAS.find((i) => i.regions?.length === 1 && i.regions[0] === "US")!;
  const ukOnly = CONTENT_IDEAS.find((i) => i.regions?.length === 1 && i.regions[0] === "UK")!;
  assert("error" in contentIdeas({ id: usOnly.id }, "UK", SUNDAY));
  assert("idea" in contentIdeas({ id: usOnly.id }, "US", SUNDAY));
  assert("error" in contentIdeas({ id: ukOnly.id }, "US", SUNDAY));
});

Deno.test("playbooks: by id, by search, and only the ambassador's own region", () => {
  const r = salesPlaybook({ id: "objections" }, "UK") as { playbook: { title: string; sections: { heading: string }[] }; where: string };
  assert(r.playbook.sections.length > 0);
  assert(r.where.startsWith("On the Sell tab"));
  const q = salesPlaybook({ query: "follow up" }, "UK") as { playbooks: { id: string }[] };
  assert(q.playbooks.length > 0);
  const usOnly = PLAYBOOKS.find((p) => p.regions?.length === 1 && p.regions[0] === "US")!;
  assert("error" in salesPlaybook({ id: usOnly.id }, "UK"));
  assert("playbook" in salesPlaybook({ id: usOnly.id }, "US"));
  assert(playbookIndex().includes("objections ("));
});

Deno.test("the launch plan: the countdown before it, today's job during it, and done after it", async () => {
  const { launchPlan } = await import("./portal.ts");
  const who = { uni: "Exeter", link: "https://all-in-concierge.lovable.app/win/exeter" };
  const before = launchPlan(new Date("2026-10-26T09:00:00Z"), who) as { where_it_is_up_to: string; today?: unknown };
  assertEquals(before.where_it_is_up_to.startsWith("The plan starts on Thursday 29 October, in 3 days"), true);
  assert(!before.today);
  const launch = launchPlan(new Date("2026-11-01T08:00:00Z"), who) as { today: { job: string; words_to_paste: { text: string }[] } };
  assertEquals(launch.today.job, "Launch day");
  assert(launch.today.words_to_paste.some((w) => w.text.includes("https://all-in-concierge.lovable.app/win/exeter")));
  assert(launch.today.words_to_paste.every((w) => !w.text.includes("{uni}") && !w.text.includes("{link}")));
  // Every line of every day is filled in, the reasons and steps too, not only the words to paste.
  const thursday = launchPlan(new Date("2026-10-29T08:00:00Z"), who) as { today: { why: string; steps: string[] } };
  assert(thursday.today.why.includes("Exeter"));
  assert(!JSON.stringify(launchPlan(new Date("2026-10-26T08:00:00Z"), who)).match(/\{uni\}|\{link\}/), "no placeholder left anywhere");
  const after = launchPlan(new Date("2026-11-08T08:00:00Z"), who) as { where_it_is_up_to: string };
  assert(after.where_it_is_up_to.startsWith("Launch week is over"));
  const noLink = launchPlan(new Date("2026-11-01T08:00:00Z"), { uni: "York", link: null }) as { no_link_yet?: string; today: { words_to_paste: { text: string }[] } };
  assert(noLink.no_link_yet);
  assert(noLink.today.words_to_paste.some((w) => w.text.includes("[your giveaway link]")));
});

Deno.test("the launch words follow the brand rules: #ad and the Instagram line on public posts, 1 to 3 emojis, no dashes", async () => {
  const { LAUNCH_DAYS, NOT_INSTAGRAM } = await import("../_shared/portal/launch.ts");
  assertEquals(LAUNCH_DAYS.length, 10);
  assertEquals(LAUNCH_DAYS[0]!.date, "2026-10-29");
  assertEquals(LAUNCH_DAYS.at(-1)!.date, "2026-11-07");
  const emoji = /\p{Extended_Pictographic}/gu;
  for (const d of LAUNCH_DAYS) {
    for (const c of d.copy) {
      const where = `${d.date} ${c.label}`;
      assert(!/[–—]/.test(c.text), `${where}: no en or em dashes`);
      const n = (c.text.match(emoji) ?? []).length;
      assert(n <= 3, `${where}: ${n} emojis`);
      // Public posts and stories about the giveaway carry the ad label; giveaway ones carry the Instagram line too.
      if (/story|post|caption/i.test(`${c.label} ${c.where}`) && c.label !== "Bio") {
        assert(c.text.includes("#ad"), `${where}: #ad`);
        if (/giveaway/i.test(c.text) || d.date >= "2026-11-01") assert(c.text.includes(NOT_INSTAGRAM), `${where}: Instagram line`);
      }
    }
  }
});

Deno.test("Ewan's group messages: the next one to send, 1 to 3 emojis, no dashes, gone after the launch", async () => {
  const { LAUNCH_GROUP_MESSAGES, nextGroupMessage } = await import("../_shared/portal/launch.ts");
  assertEquals(nextGroupMessage(new Date("2026-10-26T09:00:00Z"))?.date, "2026-10-29");
  assertEquals(nextGroupMessage(new Date("2026-11-01T08:00:00Z"))?.today, true);
  assertEquals(nextGroupMessage(new Date("2026-11-02T08:00:00Z"))?.date, "2026-11-04");
  assertEquals(nextGroupMessage(new Date("2026-11-08T08:00:00Z")), null);
  for (const m of LAUNCH_GROUP_MESSAGES) {
    assert(!/[–—]/.test(m.text), `${m.date}: no dashes`);
    const n = (m.text.match(/\p{Extended_Pictographic}/gu) ?? []).length;
    assert(n >= 1 && n <= 3, `${m.date}: ${n} emojis`);
  }
});

Deno.test("the Concierge reads the video library and the giveaway stories from the same lists as the tabs", () => {
  const uk = contentIdeas({ view: "videos" }, "UK", SUNDAY) as { videos: { title: string }[]; this_week: string[] };
  const us = contentIdeas({ view: "videos" }, "US", SUNDAY) as { videos: { title: string }[] };
  assert(uk.videos.length > us.videos.length, "US ambassadors don't get the videos with drinks in shot");
  assertEquals(uk.this_week.length, 3);
  const g = contentIdeas({ view: "giveaway_stories" }, "UK", SUNDAY) as { rows: { row: string; stories: string[] }[] };
  assert(g.rows.flatMap((r) => r.stories).length >= 40);
  assert(!("launch_week_graphics" in g), "the launch week graphics only show in launch week");
  const week = contentIdeas({ view: "giveaway_stories" }, "UK", new Date("2026-11-03T12:00:00Z")) as { launch_week_graphics: { graphics: string[] } };
  assertEquals(week.launch_week_graphics.graphics.length, LAUNCH_GRAPHICS.length);
  for (const g of LAUNCH_GRAPHICS) {
    assert(Deno.statSync(new URL(`../../../public/ambassador/launch-week/${g.id}.jpg`, import.meta.url)).size > 0, `${g.id} has its image`);
  }
});
