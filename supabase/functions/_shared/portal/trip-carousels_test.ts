// deno test --no-lock --allow-read supabase/functions/_shared/portal/trip-carousels_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";

import { CAROUSELS, TRIP_CAROUSELS, carouselOfTheWeek, tripCarouselsFor, tripReelsFor } from "./trip-carousels.ts";

const exeter = { slug: "exeter", destination: "Cambodia", days: 14, price_pence: 36500, route: ["Phnom Penh", "Siem Reap", "Koh Rong", "Koh Sdach"], flights_included: false };
const liverpool = { slug: "liverpool", destination: "Indonesia", days: 12, price_pence: 39500, route: ["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"], flights_included: false };

Deno.test("every slide of every carousel is in the public folder, and no more, for unis and for creators", async () => {
  for (const [trip, set] of Object.entries(TRIP_CAROUSELS)) for (const folder of [trip.toLowerCase(), `${trip.toLowerCase()}-creator`]) {
    const dir = new URL(`../../../../public/ambassador/carousels/${folder}/`, import.meta.url);
    const files = [];
    for await (const f of Deno.readDir(dir)) files.push(f.name);
    for (const c of CAROUSELS) {
      assertEquals(files.filter((f) => f.startsWith(`${c.id}-`)).length, set.slides[c.id], `${folder} ${c.id}`);
      for (let i = 1; i <= set.slides[c.id]; i++) assert((await Deno.stat(new URL(`${c.id}-${i}.jpg`, dir))).size > 0);
    }
  }
});

Deno.test("unis going to the same place share a set, and a changed trip hides it", () => {
  assertEquals(tripCarouselsFor(exeter)!.slides("why")[0], "/ambassador/carousels/cambodia/why-1.jpg");
  assertEquals(tripCarouselsFor({ ...exeter, slug: "ambers-crew" })!.slides("route").length, 8);
  // A creator gets the set made without the uni wording.
  assertEquals(tripCarouselsFor({ ...exeter, slug: "ambers-crew" })!.slides("why")[0], "/ambassador/carousels/cambodia-creator/why-1.jpg");
  assertEquals(tripCarouselsFor(liverpool)!.slides("how").at(-1), "/ambassador/carousels/indonesia/how-6.jpg");
  assertEquals(tripCarouselsFor({ ...liverpool, price_pence: 41500 }), null);
  const nottingham = { slug: "nottingham", destination: "Vietnam", days: 14, price_pence: 49500, route: ["Hanoi", "Lan Ha Bay", "Ha Giang", "Ninh Binh", "Hoi An"], flights_included: false };
  assertEquals(tripCarouselsFor(nottingham)!.slides("route").at(-1), "/ambassador/carousels/vietnam/route-8.jpg");
  assert(tripCarouselsFor(nottingham)!.caption("route", "Nottingham", "u").includes("Nottingham's Vietnam trip 🗺️ Hanoi → Lan Ha Bay → Ha Giang → Ninh Binh → Hoi An. 14 days"));
  assertEquals(tripReelsFor(nottingham)!.file("adventure"), "/ambassador/reels/vietnam-adventure.mp4");
  assertEquals(tripCarouselsFor({ ...liverpool, destination: "Thailand", route: ["Bangkok", "Chiang Mai", "Pai"], days: 11, price_pence: 40000 }), null);
});

Deno.test("the caption has their uni, their link, the live price and #ad", () => {
  const c = tripCarouselsFor(liverpool)!.caption("route", "Liverpool", "https://x/trip/liverpool");
  assert(c.includes("Liverpool's Indonesia trip") && c.includes("£395") && c.includes("12 days"));
  assert(c.includes("Book: https://x/trip/liverpool") && c.endsWith("#ad @madmonkeyhostels ambassador"));
  assert(!/\{|\}/.test(c));
  for (const id of CAROUSELS.map((x) => x.id)) assert(!/\{|\}/.test(tripCarouselsFor(exeter)!.caption(id, "Exeter", "u")), id);
});

Deno.test("a creator's captions are in their own voice: my trip, never a uni", () => {
  const amber = tripCarouselsFor({ ...exeter, slug: "ambers-crew" })!;
  assert(amber.caption("why", "Amber's Crew", "u").startsWith("5 reasons my Cambodia trip is THE trip"));
  assert(amber.caption("nightlife", "Amber's Crew", "u").includes("All on my trip, 14 days."));
  for (const id of CAROUSELS.map((x) => x.id)) {
    const c = amber.caption(id, "Amber's Crew", "u");
    assert(!/\{|\}|uni\b|Amber's Crew/i.test(c), `${id}: ${c}`);
  }
});

Deno.test("a new carousel every Monday, round all five", () => {
  assertEquals(carouselOfTheWeek(new Date("2026-11-11T12:00:00Z")).id, "why");
  assertEquals(carouselOfTheWeek(new Date("2026-11-16T09:00:00Z")).id, "adventure");
  assertEquals(carouselOfTheWeek(new Date("2026-11-23T09:00:00Z")).id, "nightlife");
  assertEquals(carouselOfTheWeek(new Date("2026-12-14T09:00:00Z")).id, "why");
});

Deno.test("each trip has its nightlife and adventure reels, with the live price in the caption", async () => {
  const { REELS, TRIP_REELS, tripReelsFor } = await import("./trip-carousels.ts");
  for (const trip of TRIP_REELS) {
    for (const r of REELS) {
      for (const ext of ["mp4", "jpg"]) for (const name of [trip.toLowerCase(), `${trip.toLowerCase()}-creator`]) {
        assert((await Deno.stat(new URL(`../../../../public/ambassador/reels/${name}-${r.kind}.${ext}`, import.meta.url))).size > 0, `${name} ${r.kind}.${ext}`);
      }
    }
  }
  assertEquals(tripReelsFor(exeter)!.file("nightlife"), "/ambassador/reels/cambodia-nightlife.mp4");
  const c = tripReelsFor(liverpool)!.caption("adventure", "Liverpool", "https://x/trip/liverpool");
  assert(c.includes("Liverpool's Indonesia trip") && c.includes("£395") && c.endsWith("#ad @madmonkeyhostels ambassador") && !/\{|\}/.test(c));
  assertEquals(tripReelsFor({ ...exeter, days: 15 }), null);
  const amber = tripReelsFor({ ...exeter, slug: "ambers-crew" })!;
  assertEquals(amber.file("adventure"), "/ambassador/reels/cambodia-creator-adventure.mp4");
  assert(amber.caption("adventure", "Amber's Crew", "u").startsWith("Not just a party trip 👀 14 days on my Cambodia trip, £365 all in"));
});
