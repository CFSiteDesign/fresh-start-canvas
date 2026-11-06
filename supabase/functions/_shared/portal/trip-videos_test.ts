// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { TRIP_PACKS, TRIP_PLANS, TRIP_VIDEOS, tripPackFor, tripPlanFor, tripVideoCaption, tripVideoFor } from "./trip-videos.ts";

const exeter = { slug: "exeter", destination: "Cambodia", days: 14, price_pence: 36500, route: ["Phnom Penh", "Siem Reap", "Koh Rong", "Koh Sdach"], flights_included: false };
const liverpool = { slug: "liverpool", destination: "Indonesia", days: 12, price_pence: 39500, route: ["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"], flights_included: false };

Deno.test("every uni with a video has its files in the public folder", async () => {
  for (const slug of Object.keys(TRIP_VIDEOS)) {
    for (const kind of ["story", "bio"]) {
      for (const ext of ["mp4", "jpg"]) {
        const path = new URL(`../../../../public/ambassador/trip/${slug}-${kind}.${ext}`, import.meta.url);
        assert((await Deno.stat(path)).size > 0, `${slug}-${kind}.${ext}`);
      }
    }
  }
});

Deno.test("each uni gets its own files", () => {
  assertEquals(tripVideoFor(exeter)!.file("story"), "/ambassador/trip/exeter-story.mp4");
  assertEquals(tripVideoFor(liverpool)!.file("bio"), "/ambassador/trip/liverpool-bio.mp4");
  assertEquals(tripVideoFor(exeter)!.poster("bio"), "/ambassador/trip/exeter-bio.jpg");
  assertEquals(tripVideoFor({ ...exeter, slug: "bristol" }), null);
});

Deno.test("the video goes away if the trip no longer says what's on it", () => {
  assertEquals(tripVideoFor({ ...exeter, price_pence: 37500 }), null);
  assertEquals(tripVideoFor({ ...exeter, days: 15 }), null);
  assertEquals(tripVideoFor({ ...exeter, destination: "Indonesia" }), null);
  assertEquals(tripVideoFor({ ...exeter, route: ["Phnom Penh", "Siem Reap", "Koh Rong"] }), null);
  assertEquals(tripVideoFor({ ...exeter, flights_included: true }), null);
});

Deno.test("the caption has the live price, says flights aren't in, carries #ad and has no dates", () => {
  const caption = tripVideoCaption({ ...exeter, short: "Exeter", weeklyHook: "£11.25 a week" }, "🇰🇭");
  assert(caption.startsWith("Exeter is going to Cambodia 🇰🇭 14 days, 4 stops, zero planning."));
  assert(caption.includes("£50 holds your spot, the rest is £11.25 a week."));
  assert(caption.includes("Flights not included."));
  assert(caption.includes("#ad Mad Monkey ambassador"));
  assert(!/20\d\d|June|July|January/.test(caption));
});

Deno.test("every uni with a trip plan has its PDF, and the link only goes out while the trip still matches it", async () => {
  for (const slug of Object.keys(TRIP_PLANS)) {
    const path = new URL(`../../../../public/plans/${slug}.pdf`, import.meta.url);
    assert((await Deno.stat(path)).size > 0, `${slug}.pdf`);
  }
  assertEquals(tripPlanFor(liverpool), "/plans/liverpool.pdf");
  assertEquals(tripPlanFor({ ...liverpool, days: 13 }), null);
  assertEquals(tripPlanFor({ ...exeter, slug: "ambers-crew" }), null);
});

Deno.test("every uni with an info pack has its PDF, each on its own trip, shown only while the trip still matches it", async () => {
  for (const slug of Object.keys(TRIP_PACKS)) {
    const path = new URL(`../../../../public/packs/${slug}.pdf`, import.meta.url);
    assert((await Deno.stat(path)).size > 0, `${slug}.pdf`);
  }
  assertEquals(TRIP_PACKS["exeter"], "Cambodia");
  assertEquals(TRIP_PACKS["ambers-crew"], "Cambodia");
  assertEquals(TRIP_PACKS["liverpool"], "Indonesia");
  assertEquals(tripPackFor(liverpool), "/packs/liverpool.pdf");
  assertEquals(tripPackFor({ ...exeter, slug: "ambers-crew" }), "/packs/ambers-crew.pdf");
  // A Cambodia pack never goes out on an Indonesia trip, and a changed price takes it down.
  assertEquals(tripPackFor({ ...liverpool, slug: "exeter" }), null);
  assertEquals(tripPackFor({ ...liverpool, price_pence: 41500 }), null);
  assertEquals(tripPackFor({ ...exeter, slug: "bristol" }), null);
});
