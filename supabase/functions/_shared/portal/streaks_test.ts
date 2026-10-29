// deno test --no-lock supabase/functions/_shared/portal/
import { assertEquals } from "jsr:@std/assert@1";

import { localDay, streak, streakView } from "./streaks.ts";

Deno.test("a streak counts days in a row, and stays alive until the end of today", () => {
  const days = ["2026-10-25", "2026-10-27", "2026-10-28", "2026-10-29"];
  // Friday 30 October, not posted yet: three days running up to yesterday.
  const s = streak(days, "2026-10-30");
  assertEquals([s.current, s.best, s.postedToday, s.total], [3, 3, false, 4]);
  assertEquals(streak([...days, "2026-10-30"], "2026-10-30").current, 4);
  // Miss a whole day and it's back to zero, but the best stays.
  assertEquals(streak(days, "2026-10-31").current, 0);
  assertEquals(streak(days, "2026-10-31").best, 3);
});

Deno.test("this week runs Monday to Sunday", () => {
  // Monday 26 October to Sunday 1 November 2026.
  assertEquals(streak(["2026-10-25", "2026-10-26", "2026-10-28", "2026-11-01"], "2026-10-30").week, [true, false, true, false, false, false, true]);
  assertEquals(streak(["2026-11-02"], "2026-11-02").week, [true, false, false, false, false, false, false]);
});

Deno.test("duplicates and junk don't count twice", () => {
  assertEquals(streak(["2026-10-30", "2026-10-30", "nope", ""], "2026-10-30"), { current: 1, best: 1, postedToday: true, week: [false, false, false, false, true, false, false], total: 1 });
  assertEquals(streak([], "2026-10-30").current, 0);
});

Deno.test("the Concierge gets a nudge only while a streak is at risk", () => {
  assertEquals(streakView(["2026-10-29"], "2026-10-30").nudge, "Post today to keep the 1-day streak going.");
  assertEquals("nudge" in streakView(["2026-10-30"], "2026-10-30"), false);
  assertEquals(localDay(new Date(2026, 9, 30, 23, 59)), "2026-10-30");
});
