// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";

import { GIVEAWAY_KINDS, GIVEAWAY_STORY_INFO, giveawayStoriesIndex } from "./giveaway-stories.ts";
import { LIBRARY, libraryFile, libraryIndex, libraryPoster, weeklyPicks } from "./library.ts";

Deno.test("every video has its own id, a file and a poster next to it", () => {
  assertEquals(new Set(LIBRARY.map((i) => i.id)).size, LIBRARY.length);
  for (const i of LIBRARY) {
    assertEquals(libraryFile(i), `/ambassador/library/${i.kind}s/${i.id}.mp4`);
    assertEquals(libraryPoster(i), `/ambassador/library/${i.kind}s/${i.id}.jpg`);
    // A clip with no words on it says what to add; clips and edits are silent, films keep their sound.
    if (i.kind === "clip" && !i.words) assert(i.onScreen, `${i.id} needs words to put on screen`);
    assertEquals(i.sound, i.kind === "film", `${i.id}: only the films have sound`);
  }
});

Deno.test("this week's picks: an edit and two different clips, new each week, none with drinks for the US", () => {
  const a = weeklyPicks(40);
  assertEquals(a.map((i) => i.kind), ["edit", "clip", "clip"]);
  assertNotEquals(a[1]!.id, a[2]!.id);
  assertNotEquals(weeklyPicks(41).map((i) => i.id).join(), a.map((i) => i.id).join());
  for (let w = 0; w < 30; w++) assert(weeklyPicks(w, true).every((i) => !i.drinks));
  assert(libraryIndex(true).videos.length < LIBRARY.length, "the US list leaves out drinks");
});

Deno.test("giveaway stories: forty-plus, each in a gallery row, all with a sticker and a time to post", () => {
  assert(GIVEAWAY_STORY_INFO.length >= 40, `only ${GIVEAWAY_STORY_INFO.length}`);
  assertEquals(new Set(GIVEAWAY_STORY_INFO.map((s) => s.id)).size, GIVEAWAY_STORY_INFO.length);
  for (const s of GIVEAWAY_STORY_INFO) {
    assert((GIVEAWAY_KINDS as readonly string[]).includes(s.kind), `${s.id} is in an unknown row`);
    assert(s.sticker && s.when && s.desc && s.label);
  }
  const rows = giveawayStoriesIndex().rows;
  assertEquals(rows.length, GIVEAWAY_KINDS.length);
  assert(rows.every((r) => r.stories.length > 0), "every row has stories");
});
