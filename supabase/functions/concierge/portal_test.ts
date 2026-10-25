// deno test --no-lock supabase/functions/concierge/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { CONTENT_IDEAS, STORY_IDEAS, planWeek, weekPlan } from "../_shared/portal/content-ideas.ts";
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
