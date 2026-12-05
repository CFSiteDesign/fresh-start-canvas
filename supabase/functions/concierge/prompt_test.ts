// deno test --no-lock supabase/functions/concierge/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { buildContext, buildSystem, type Who } from "./prompt.ts";

const FACTS = [
  { key: "voice", label: "Brand voice", body: "Friendly." },
  { key: "ambassador_only", label: "Ambassador-only information", body: "Never in a draft." },
];
const AMB: Who = { mode: "ambassador", name: "Charlie Smith", university: "University of Exeter", isTeamTest: false };
const EWAN: Who = { mode: "direct", name: "Ewan", university: null, isTeamTest: false };

Deno.test("ambassadors get the whole job: content, numbers, screenshots, the portal and COPY blocks", () => {
  const s = buildSystem(FACTS, [], AMB, true);
  for (const part of ["Content and marketing", "## Screenshots", "## Their numbers", "THE PORTAL", "COPY blocks", "content_ideas", "my_stats", "sales_playbook", "## Bonuses", "$1,000 bonus", "six months of free travel"]) {
    assert(s.includes(part), `missing: ${part}`);
  }
  assert(s.includes("Ambassador-only information"), "ambassadors keep their own facts");
});

Deno.test("asked what to post today, the Concierge starts with Post today, then this week's plan", () => {
  const s = buildSystem(FACTS, [], AMB, true);
  assert(s.includes("When they ask what to post today, start with **Post today**"));
  assert(s.indexOf("start with **Post today**") < s.indexOf("Then today's post on this week's plan"));
  assert(s.includes("**The Reveal**"), "the page guide knows the new sections");
});

Deno.test("Ewan's direct mode keeps its format, gets COPY blocks, and not the portal map", () => {
  const s = buildSystem(FACTS, [], EWAN, true);
  assert(s.includes("DIRECT MODE") && s.includes("COPY blocks"));
  assert(!s.includes("THE PORTAL") && !s.includes("Ambassador-only information"));
  assert(!s.includes("## Bonuses"), "the bonus ladder is for ambassadors");
});

Deno.test("the coach still reads the room", () => {
  assert(buildSystem(FACTS, [], AMB, true, true).includes("DEAL COACH MODE"));
  assert(!buildSystem(FACTS, [], AMB, true, false).includes("DEAL COACH MODE"));
});

Deno.test("the context line: today in UK time, who's asking, their code, their screenshots", () => {
  // 23:30 on Sunday in London is already Monday in UTC+8 but still Sunday here.
  const c = buildContext(AMB, { now: new Date("2026-10-25T23:30:00Z"), region: "UK", code: "CHARLIE10", images: 2 });
  assertEquals(c.split("\n"), [
    "# RIGHT NOW",
    "Today is Sunday 25 October 2026 (UK time).",
    "Charlie Smith is a UK ambassador at University of Exeter.",
    "Their booking code is CHARLIE10, and booking links carry it.",
    "The giveaway opens on Sunday 1 November. Its launch plan (content_ideas, view launch) starts on Thursday 29 October, in 4 days: help them get ready.",
    "They've added 2 screenshots to this message.",
  ]);
  const e = buildContext(EWAN, { now: new Date("2026-10-26T09:00:00Z"), region: "UK", code: null, images: 0 });
  assertEquals(e, "# RIGHT NOW\nToday is Monday 26 October 2026 (UK time).");
});

Deno.test("in launch week the context names today's job, and after it, nothing", () => {
  const on = buildContext(AMB, { now: new Date("2026-11-01T10:00:00Z"), region: "UK", code: null, images: 0 });
  assert(on.includes('day 4 of 10, and today\'s job is "Launch day"'));
  const over = buildContext(AMB, { now: new Date("2026-11-08T10:00:00Z"), region: "UK", code: null, images: 0 });
  assert(!over.includes("launch"));
});

Deno.test("an ambassador's context carries last month's winners on their page; Ewan's never does", () => {
  const brief = "Liverpool's November giveaway winner:\n- Maisie (@maisie.b): this page's own draw";
  assert(buildContext(AMB, { now: new Date("2026-12-05T10:00:00Z"), region: "UK", code: null, images: 0, winners: brief }).includes(brief));
  assert(!buildContext(EWAN, { now: new Date("2026-12-05T10:00:00Z"), region: "UK", code: null, images: 0, winners: brief }).includes("Maisie"));
});
