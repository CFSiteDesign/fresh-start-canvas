// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";

import { GIVEAWAY_KINDS, GIVEAWAY_STORY_INFO, giveawayStoriesIndex } from "./giveaway-stories.ts";
import { DAILY, LIBRARY, dailyShorts, libraryFile, libraryIndex, libraryPoster, weeklyPicks } from "./library.ts";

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

Deno.test("every video and poster is in public", () => {
  for (const i of LIBRARY) {
    for (const f of [libraryFile(i), libraryPoster(i)]) {
      assert(Deno.statSync(new URL(`../../../../public${f}`, import.meta.url)).size > 0, `${f} is missing`);
    }
  }
});

Deno.test("today's short: six weeks and more of them, no repeats, no drinks, the same one all UK day", () => {
  // Ewan, 5 Dec 2026: "something to post every single day, so like 30, 45 clips".
  assert(DAILY.length >= 45, `only ${DAILY.length} days`);
  assertEquals(new Set(DAILY).size, DAILY.length);
  for (const id of DAILY) {
    const i = LIBRARY.find((x) => x.id === id);
    assert(i, `${id} isn't in the library`);
    assert(!i.drinks, `${id} has drinks in shot`);
    assert(i.kind !== "film", `${id} is a whole film, not a short`);
  }
  // 5 Dec 2026 is day one; 00:30 and 23:30 UK are the same day, the next morning is the next short.
  assertEquals(dailyShorts(new Date("2026-12-05T00:30:00Z")).today.id, DAILY[0]);
  assertEquals(dailyShorts(new Date("2026-12-05T23:30:00Z")).today.id, DAILY[0]);
  assertEquals(dailyShorts(new Date("2026-12-06T08:00:00Z")).today.id, DAILY[1]);
  // British Summer Time: 23:30 UTC on 1 June is already 2 June in the UK.
  const june1 = dailyShorts(new Date("2027-06-01T12:00:00Z")).today.id;
  assertNotEquals(dailyShorts(new Date("2027-06-01T23:30:00Z")).today.id, june1);
  // Next up follows on, and the list starts again when it runs out.
  const d = dailyShorts(new Date("2026-12-05T12:00:00Z"));
  assertEquals(d.next.map((i) => i.id), DAILY.slice(1, 4));
  assertEquals(dailyShorts(new Date(Date.UTC(2026, 11, 5 + DAILY.length, 12))).today.id, DAILY[0]);
  assertEquals(libraryIndex().today.note.length > 0, true);
});
