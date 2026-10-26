// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { LIBRARY } from "./library.ts";
import { EVERGREEN, MAX_TRENDS, cleanTrends, currentTrends } from "./trends.ts";

Deno.test("trends are cleaned before they're stored or shown: known formats, no blanks, a cap", () => {
  const out = cleanTrends([
    { title: "  Photo   dump ", format: "Carousel", what: "x", how: "Post ten photos", clip: "" },
    { title: "No how", format: "TikTok", what: "x", how: "" },
    { title: "Odd format", format: "Snapchat", what: "x", how: "Do it" },
  ]);
  assertEquals(out.map((t) => [t.title, t.format]), [["Photo dump", "Carousel"], ["Odd format", "Any"]]);
  assert(!("clip" in out[0]!), "an empty video is left off");
  assertEquals(cleanTrends(Array.from({ length: 20 }, (_, i) => ({ title: `T${i}`, how: "h" }))).length, MAX_TRENDS);
  assertEquals(cleanTrends("nonsense"), []);
});

Deno.test("ambassadors see the published list for three weeks, then formats that always work", () => {
  const row = { items: [{ title: "A", format: "Reel", what: "w", how: "h" }], published_at: "2026-10-26T09:00:00Z" };
  assertEquals(currentTrends(row, new Date("2026-11-10T09:00:00Z")).fresh, true);
  const stale = currentTrends(row, new Date("2026-11-20T09:00:00Z"));
  assertEquals([stale.fresh, stale.items], [false, EVERGREEN]);
  assertEquals(currentTrends(null).fresh, false);
});

Deno.test("every always-works format that names a video names one in the library", () => {
  for (const t of EVERGREEN) if (t.clip) assert(LIBRARY.some((i) => i.id === t.clip), `${t.title}: no video ${t.clip}`);
});
