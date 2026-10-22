import { assertEquals } from "jsr:@std/assert@1";

import { spotsState } from "./spots.ts";

Deno.test("a reserved place counts as booked: 25 spots with the ambassador's place shows 24 left", () => {
  const s = spotsState({ soft_cap: 25, hard_cap: 40, hard_cap_released: false, reserved_spots: 1 }, 0);
  assertEquals([s.remaining, s.tiles, s.booked, s.sold], [24, 25, 1, 0]);
});

Deno.test("reserved places add to paid bookings, and none reserved changes nothing", () => {
  assertEquals(spotsState({ soft_cap: 25, hard_cap: 40, hard_cap_released: false, reserved_spots: 1 }, 3).remaining, 21);
  // The free-trip bar counts only what students have bought.
  assertEquals(spotsState({ soft_cap: 25, hard_cap: 40, hard_cap_released: false, reserved_spots: 1 }, 3).sold, 3);
  assertEquals(spotsState({ soft_cap: 25, hard_cap: 40, hard_cap_released: false }, 3).remaining, 22);
});
