// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { LIBRARY } from "./library.ts";
import { autoPushes, livePushes, pushesView, type Push } from "./pushes.ts";

const p = (id: string, extra: Partial<Push> = {}): Push => ({ id, kind: "video", item: "edit-win-a-trip", title: id, note: "", destination: null, starts_on: "2026-10-26", ends_on: "2026-11-02", sort: 0, ...extra });
const NOW = new Date("2026-10-30T09:00:00Z");

Deno.test("pushes run between their dates, for everyone or one destination, in Ewan's order", () => {
  const rows = [p("later", { sort: 2 }), p("first", { sort: 1 }), p("ended", { ends_on: "2026-10-29" }), p("soon", { starts_on: "2026-11-01" }), p("cambodia", { destination: "Cambodia" })];
  assertEquals(livePushes(rows, "Indonesia", NOW).map((x) => x.id), ["first", "later"]);
  assert(!livePushes(rows, "Indonesia", NOW).some((x) => ["ended", "soon", "cambodia"].includes(x.id)));
  assert(livePushes(rows, "Cambodia", NOW).some((x) => x.id === "cambodia"));
  assertEquals(pushesView(rows, "Indonesia", NOW).ewan_is_pushing.length, 2);
});

Deno.test("with nothing pushed: this week's edit, their spots, a giveaway story and a clip from their country", () => {
  const auto = autoPushes("Cambodia", 40);
  assertEquals(auto[0]!.kind, "video");
  assert(auto.some((x) => x.item === "spots"));
  const clip = auto.find((x) => x.kind === "video" && x !== auto[0]);
  assert(clip && LIBRARY.find((i) => i.id === clip.item)?.dest === "Cambodia");
  assert(autoPushes("Cambodia", 40, true).every((x) => !LIBRARY.find((i) => i.id === x.item)?.drinks));
});
