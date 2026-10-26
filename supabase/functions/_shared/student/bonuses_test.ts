// deno test --no-lock supabase/functions/_shared/student/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { BONUS_LADDER, RACE, bonusFacts, bonusProgress, raceState } from "./bonuses.ts";

Deno.test("the ladder: free trip at 10, then $250, $500 and $1,000 at 20, 30 and 40", () => {
  assertEquals(BONUS_LADDER.map((m) => [m.spots, m.short]), [[10, "Free trip"], [20, "$250"], [30, "$500"], [40, "$1,000"]]);
  assertEquals(RACE, { spots: 20, prize: "$500", reward: "an extra $500" });
});

Deno.test("progress: what's reached, what's next, how far to go, and the free nights", () => {
  const zero = bonusProgress(0);
  assertEquals([zero.reached.length, zero.next?.spots, zero.toGo, zero.step, zero.freeNights], [0, 10, 10, 0, 0]);
  const seven = bonusProgress(7);
  assertEquals([seven.next?.spots, seven.toGo, seven.step], [10, 3, 0.7]);
  const twentyOne = bonusProgress(21);
  assertEquals(twentyOne.reached.map((m) => m.spots), [10, 20]);
  assertEquals([twentyOne.next?.spots, twentyOne.toGo, twentyOne.step, twentyOne.freeNights], [30, 9, 0.1, 21]);
  const top = bonusProgress(44);
  assertEquals([top.next, top.toGo, top.step, top.reached.length], [null, 0, 1, 4]);
});

Deno.test("the race to 20: the leader, a clear winner, and a tie for Ewan to settle", () => {
  const rows = [{ name: "Jack", uni: "Exeter", deposits: 4 }, { name: "Charlie", uni: "Loughborough", deposits: 12 }];
  const r = raceState(rows);
  assertEquals([r.leader?.name, r.winner, r.there.length], ["Charlie", null, 0]);
  assertEquals(raceState([{ name: "Jack", uni: "Exeter", deposits: 20 }, { name: "Charlie", uni: "Loughborough", deposits: 12 }]).winner?.name, "Jack");
  const tie = raceState([{ name: "Jack", uni: "Exeter", deposits: 21 }, { name: "Charlie", uni: "Loughborough", deposits: 20 }]);
  assertEquals([tie.winner, tie.there.length], [null, 2]);
  assertEquals(raceState([{ name: "Jack", uni: "Exeter", deposits: 0 }]).leader, null, "nobody leads on zero");
});

Deno.test("the facts in words carry every amount, and never a total", () => {
  const f = bonusFacts();
  for (const s of ["$250", "$500", "$1,000", "six months of free travel", "21 people booked = 21 nights"]) assert(f.includes(s), s);
  assert(!f.includes("$1,750"));
});
