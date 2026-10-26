// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { quickReplies, type QuickData } from "./quick-replies.ts";

const TRIP: NonNullable<QuickData["trip"]> = {
  destination: "Cambodia", days: 14, route: ["Phnom Penh", "Siem Reap", "Koh Rong"], price: "£395", deposit: "£50", weeklyHook: "£10.87 a week",
  departs: "20 June 2027", finalDate: "21 May 2027", flights: false, left: 24, of: 25, sold: 0, pitch: null,
  included: ["Dorm beds at Mad Monkey, every night", "24/7 local crew"], notIncluded: ["Flights", "Travel insurance"], url: "https://x/trip/exeter",
};

Deno.test("quick replies use the live trip and the terms: the 35% refund rule, 18 by departure, flights", () => {
  const r = quickReplies({ uni: "Exeter", trip: TRIP, giveaway: { url: "https://x/win/exeter" } });
  const a = (id: string) => r.find((x) => x.id === id)!.a;
  assert(a("price").includes("£395") && a("price").includes("£10.87 a week") && a("price").includes("Flights aren't included"));
  assert(a("refund").includes("35%") && a("refund").includes("isn't refundable"));
  assert(a("age").includes("20 June 2027"));
  assert(a("flights").includes("Phnom Penh"));
  assert(!a("solo").includes("booked already"), "no 'booked already' while nobody has");
  assertEquals(r.at(-1)!.id, "giveaway");
});

Deno.test("no trip yet: just the giveaway answer, and nothing at all without one", () => {
  assertEquals(quickReplies({ uni: "Exeter", trip: null, giveaway: { url: "u" } }).map((x) => x.id), ["giveaway"]);
  assertEquals(quickReplies({ uni: "Exeter", trip: null, giveaway: null }), []);
});
