// deno test --no-lock supabase/functions/concierge/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { blankTrip, emptyData, MemoryStore } from "../_shared/student/memory.ts";
import { uniView, type UniRow } from "./uni.ts";
import { addEvidence, check, evidenceFrom } from "./verify.ts";

const NOW = new Date("2026-10-17T12:00:00Z");
const SITE = "https://all-in-concierge.lovable.app";

function store(live = true) {
  const data = emptyData();
  data.unis.push({
    id: "u1", name: "University of Exeter", short_name: "Exeter", slug: "exeter", giveaway_live: true,
    ...blankTrip(),
    destination: "Cambodia", route: "Phnom Penh,Siem Reap,Koh Rong,Koh Sdach", trip_days: 14,
    departure_date: "2027-06-20", return_date: "2027-07-03", price_pence: 36500, soft_cap: 30, hard_cap: 40, trip_live: live,
  });
  return new MemoryStore(data);
}
const UNI: UniRow = { id: "u1", name: "University of Exeter", short_name: "Exeter", slug: "exeter", giveaway_live: true };

Deno.test("a live uni trip comes back with the page's own numbers", async () => {
  const v = await uniView(store(), UNI, SITE, true, NOW);
  assert(v.trip.live);
  const t = v.trip as Record<string, unknown>;
  assertEquals(t.destination, "Cambodia");
  assertEquals(t.price, "£365");
  assertEquals(t.departs, "20 June 2027");
  assertEquals(t.trip_page, `${SITE}/trip/exeter`);
  assertEquals((t.spots as { left: number }).left, 30);
  assert(String((t.plans as { weekly: string }).weekly).includes("a week"));
  assert(Array.isArray(t.day_by_day) && (t.day_by_day as string[]).length > 5, "Cambodia has a day-by-day plan");
  assert(String(t.ambassador_only).includes("Earnings tab") && !String(t.ambassador_only).includes("$50"));
  assertEquals(v.giveaway.live, true);
  assertEquals((v.giveaway as { link: string }).link, `${SITE}/win/exeter`);
});

Deno.test("traveller-facing view leaves out the ambassador's commission", async () => {
  const v = await uniView(store(), UNI, SITE, false, NOW);
  assertEquals((v.trip as Record<string, unknown>).ambassador_only, undefined);
});

Deno.test("a trip that isn't live is TBC, with nothing to quote", async () => {
  const v = await uniView(store(false), UNI, SITE, true, NOW);
  assertEquals(v.trip.live, false);
  assert(String((v.trip as { note: string }).note).includes("TBC"));
});

Deno.test("the honesty check accepts the uni trip's dates once the tool returned them", async () => {
  const v = await uniView(store(), UNI, SITE, true, NOW);
  const ev = evidenceFrom();
  assertEquals(check("It leaves 20 June 2027.", ev).length, 1);
  addEvidence(ev, JSON.stringify(v));
  assertEquals(check("It leaves 20 June 2027 and is paid off by 21 May.", ev).length, 0);
});

Deno.test("the ambassador's held place is a taken spot, never a booking", async () => {
  const s = store();
  s.data.unis[0]!.reserved_spots = 1;
  const v = await uniView(s, UNI, SITE, true, NOW);
  const spots = (v.trip as Record<string, unknown>).spots as Record<string, number>;
  assertEquals([spots.left, spots.of, spots.taken, spots.sold_to_students, spots.held_for_trip_ambassador], [29, 30, 1, 0, 1]);
  assert(String((v.trip as Record<string, unknown>).ambassador_only).includes("0 of 10 sold"));
});
