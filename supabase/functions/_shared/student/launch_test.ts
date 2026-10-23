// deno test supabase/functions/_shared/student/
import { assertEquals } from "jsr:@std/assert@1";

import { inLaunchWeek } from "./dates.ts";
import { enter, monthlyPrize, referralValue, standings, tally } from "./giveaway.ts";
import { MemoryStore, blankTrip, emptyData } from "./memory.ts";

function store() {
  const data = emptyData();
  data.unis.push({ id: "u1", name: "University of Exeter", short_name: "Exeter", slug: "exeter", giveaway_live: true, ...blankTrip() });
  data.unis.push({ id: "u2", name: "University of Bath", short_name: "Bath", slug: "bath", giveaway_live: true, ...blankTrip() });
  return new MemoryStore(data);
}

Deno.test("launch week is 1 to 7 November, UK time", () => {
  assertEquals(inLaunchWeek(new Date("2026-10-31T23:30:00Z")), false); // 31 Oct 23:30 UK (clocks go back on the 25th)
  assertEquals(inLaunchWeek(new Date("2026-11-01T00:30:00Z")), true);
  assertEquals(inLaunchWeek(new Date("2026-11-07T23:30:00Z")), true);
  assertEquals(inLaunchWeek(new Date("2026-11-08T00:30:00Z")), false);
});

Deno.test("a mate is worth 10 in launch week and 5 after", async () => {
  assertEquals(referralValue(new Date("2026-11-03T12:00:00Z")), 10);
  assertEquals(referralValue(new Date("2026-11-20T12:00:00Z")), 5);

  const s = store();
  const jack = await enter(s, { slug: "exeter", instagram: "jack0001", first_name: "Jack", whatsapp: "07700900001" }, { ip: "1.1.1.1", now: new Date("2026-11-02T10:00:00Z") });
  const row = (await s.entrantBy("token", jack.ok ? jack.token! : ""))!;
  await enter(s, { slug: "exeter", instagram: "mia0002", first_name: "Mia", whatsapp: "07700900002", ref: row.referral_code! }, { ip: "2.2.2.2", now: new Date("2026-11-03T10:00:00Z") });
  await enter(s, { slug: "exeter", instagram: "zoe0003", first_name: "Zoe", whatsapp: "07700900003", ref: row.referral_code! }, { ip: "3.3.3.3", now: new Date("2026-11-12T10:00:00Z") });
  assertEquals(tally(await s.liveEntries(row.id), "2026-11", "2026-autumn").month.referral, 15);
});

Deno.test("November's monthly prize is for two", () => {
  assertEquals(monthlyPrize("2026-11"), "7 free nights at Mad Monkey, for you and a mate");
  assertEquals(monthlyPrize("2026-12"), "7 free nights at Mad Monkey");
});

Deno.test("uni standings rank by sign-ups this month and list quiet unis too", async () => {
  const s = store();
  const now = new Date("2026-11-04T10:00:00Z");
  await enter(s, { slug: "bath", instagram: "al0011", first_name: "Al", whatsapp: "07700900011" }, { ip: "1.1.1.1", now });
  await enter(s, { slug: "bath", instagram: "bo0012", first_name: "Bo", whatsapp: "07700900012" }, { ip: "2.2.2.2", now });
  await enter(s, { slug: "exeter", instagram: "cy0013", first_name: "Cy", whatsapp: "07700900013" }, { ip: "3.3.3.3", now });
  const r = await standings(s, now);
  assertEquals(r.rows.map((x) => [x.short, x.signups]), [["Bath", 2], ["Exeter", 1]]);
  assertEquals(r.monthName, "November");
});
