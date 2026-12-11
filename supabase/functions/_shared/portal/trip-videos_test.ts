// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { TRIP_PACKS, TRIP_PLANS, TRIP_VIDEOS, tripPackFor, tripPlanFor, tripVideoCaption, tripVideoFor, TRIP_POSTERS, tripPosterFor } from "./trip-videos.ts";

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

const nottingham = { slug: "nottingham", destination: "Vietnam", days: 14, price_pence: 49500, route: ["Hanoi", "Lan Ha Bay", "Ha Giang", "Ninh Binh", "Hoi An"], flights_included: false };

Deno.test("each uni gets its own files", () => {
  assertEquals(tripVideoFor(exeter)!.file("story"), "/ambassador/trip/exeter-story.mp4");
  assertEquals(tripVideoFor(nottingham)!.file("story"), "/ambassador/trip/nottingham-story.mp4");
  assertEquals(tripVideoFor(nottingham)!.flag, "🇻🇳");
  assertEquals(tripVideoFor({ ...nottingham, price_pence: 49000 }), null);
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
  assert(caption.includes("#ad @madmonkeyhostels ambassador"));
  assert(!/20\d\d|June|July|January/.test(caption));
  // Vietnam's route has five stops, and the caption counts them from the live trip.
  assert(tripVideoCaption({ ...nottingham, short: "Nottingham", weeklyHook: "£17.12 a week" }, "🇻🇳").startsWith("Nottingham is going to Vietnam 🇻🇳 14 days, 5 stops, zero planning."));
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

Deno.test("a campus poster shows while its trip and month still match, and every poster has its files", async () => {
  for (const slug of Object.keys(TRIP_POSTERS)) {
    for (const ext of ["pdf", "jpg"]) {
      const path = new URL(`../../../../public/posters/${slug}.${ext}`, import.meta.url);
      assert((await Deno.stat(path)).size > 0, `${slug}.${ext}`);
    }
  }
  const june = { ...liverpool, departs: "2027-06-12" };
  assertEquals(tripPosterFor(june), { pdf: "/posters/liverpool.pdf", preview: "/posters/liverpool.jpg" });
  assertEquals(tripPosterFor({ ...june, departs: "2027-07-03" }), null);
  assertEquals(tripPosterFor({ ...june, price_pence: 41000 }), null);
  assertEquals(tripPosterFor({ ...exeter, departs: "2027-06-17" }), null);
});
