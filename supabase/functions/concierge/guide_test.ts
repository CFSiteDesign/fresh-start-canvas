// deno test --no-lock supabase/functions/concierge/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { findPlace, guide } from "./guide.ts";
import { addEvidence, check, evidenceFrom } from "./verify.ts";

Deno.test("places are found by what people call them", () => {
  assertEquals(findPlace("Hanoi")?.id, "hanoi");
  assertEquals(findPlace("bali")?.id, "uluwatu");
  assertEquals(findPlace("Gili T")?.id, "gili-trawangan");
  assertEquals(findPlace("koh rong")?.id, "koh-rong");
  assertEquals(findPlace("nowhere"), null);
});

Deno.test("a place comes back with its hostel, tours, transport and seasons", () => {
  const r = guide({ topic: "place", place: "Pai" })  as unknown as { place: { name: string; seasons: Record<string, string> }; tours: unknown[] };
  assertEquals(r.place.name, "Pai");
  assertEquals(Object.keys(r.place.seasons).length, 12);
  assert(r.tours.length > 0);
});

Deno.test("getting around: direct legs, or the fastest route when there isn't one", () => {
  const direct = guide({ topic: "getting_around", from: "Bangkok", to: "Chiang Mai" })  as unknown as { direct_options: unknown[] };
  assert(direct.direct_options.length > 0);
  const far = guide({ topic: "getting_around", from: "Pai", to: "Koh Rong" })  as unknown as { direct_options: unknown[]; fastest_route: { legs: unknown[] } | null };
  assertEquals(far.direct_options.length, 0);
  assert(far.fastest_route && far.fastest_route.legs.length >= 2, "routes over several legs");
});

Deno.test("visas for a passport come with the official link", () => {
  const r = guide({ topic: "visas", country: "Vietnam", passport: "USA" })  as unknown as { official_link: string; for_their_passport: Record<string, string> };
  assert(r.official_link.startsWith("https://"));
  assert(Object.values(r.for_their_passport)[0]!.length > 5);
});

Deno.test("tour and hostel prices from the guide pass the honesty check", () => {
  const r = guide({ topic: "place", place: "Hanoi" });
  const ev = evidenceFrom();
  addEvidence(ev, JSON.stringify(r));
  const tour = (r  as unknown as { tours: { tour_price_usd: number | null }[] }).tours.find((t) => t.tour_price_usd)!;
  assertEquals(check(`It's $${tour.tour_price_usd}.`, ev).length, 0);
  assertEquals(check("It's $9999.", ev).length, 1);
});
