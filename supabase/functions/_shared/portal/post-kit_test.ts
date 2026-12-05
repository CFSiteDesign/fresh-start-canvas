// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { CONTENT_IDEAS, STORY_IDEAS } from "./content-ideas.ts";
import { LIBRARY } from "./library.ts";
import { hookPool, kitFor, tripHooks, type HookInput } from "./post-kit.ts";

// The Story Studio's designs (src/lib/story-templates.ts): the kit may only name these.
const DESIGNS = ["trip-live", "spots", "countdown", "weekly", "day", "mates", "giveaway", "draw", "enter", "this-or-that", "question", "quote", "squad", "allin", "winter-break"];

Deno.test("every idea and story set gets a real video and designs that exist, ending on ones that need nothing live", () => {
  for (const i of [...CONTENT_IDEAS, ...STORY_IDEAS]) {
    for (const avoidDrinks of [false, true]) {
      const k = kitFor(i.id, { destination: "Laos", avoidDrinks });
      assert(k.videos.length > 0, `${i.id} has no video`);
      assert(k.videos.every((v) => LIBRARY.includes(v) && !(avoidDrinks && v.drinks)), `${i.id} breaks the drinks rule`);
      assert(k.designs.every((d) => DESIGNS.includes(d)), `${i.id} names a design that doesn't exist: ${k.designs}`);
      assert(k.designs.includes("question"));
    }
  }
});

Deno.test("an idea's own Story Studio design comes first", () => {
  for (const i of [...CONTENT_IDEAS, ...STORY_IDEAS]) if (i.template) assertEquals(kitFor(i.id).designs[0], i.template, i.id);
});

Deno.test("@dest is a clip from their trip's country, and drops out when there isn't one", () => {
  const vietnam = kitFor("day-by-day", { destination: "Vietnam", week: 3 });
  assertEquals(vietnam.videos[0]!.dest, "Vietnam");
  assertEquals(vietnam.videos[0]!.kind, "clip");
  // No Thailand clips (it's private sale), so it falls back to the uni-trip edit.
  assertEquals(kitFor("day-by-day", { destination: "Thailand" }).videos[0]!.id, "edit-uni-trip");
});

const exeter: HookInput = {
  uni: "Exeter",
  region: "UK",
  trip: { destination: "Vietnam", days: 14, weekly: "£38.20 a week", route: ["Hanoi", "Ha Giang", "Hoi An", "Ho Chi Minh City"], departs: new Date("2027-06-20T00:00:00Z"), spotsLeft: 9 },
  giveaway: true,
};

Deno.test("ten hooks, all with something real in, and a new ten on every press until the pool runs out", () => {
  const a = tripHooks(exeter, 0);
  const b = tripHooks(exeter, 1);
  assertEquals(a.length, 10);
  assertEquals(new Set(a).size, 10);
  assertEquals(a.filter((x) => b.includes(x)), []);
  assertEquals(tripHooks(exeter, 0), a);
  const pool = hookPool(exeter);
  assert(pool.length >= 30, `only ${pool.length}`);
  assert(pool.some((x) => x.includes("June")));
  assert(pool.some((x) => x.includes("£38.20 a week")));
  assert(pool.some((x) => x === "Only 9 spots left on the Exeter trip"));
  assert(pool.some((x) => x.startsWith("Hanoi to Ho Chi Minh City")));
  assert(pool.every((x) => !x.includes("undefined") && !x.includes("null") && !x.includes("—")));
});

Deno.test("hooks without a trip on sale, and for a US ambassador, don't mention a trip or pounds", () => {
  const us = tripHooks({ uni: "Penn State", region: "US", trip: null, giveaway: false }, 0);
  assertEquals(us.length, 10);
  assert(us.every((x) => !x.includes("£") && !x.includes("free trip")));
  // A round past the end of the pool still gives ten different lines.
  assertEquals(new Set(tripHooks(exeter, 7)).size, 10);
});
