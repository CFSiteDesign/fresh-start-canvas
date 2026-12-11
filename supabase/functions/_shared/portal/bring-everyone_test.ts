// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals, assertStringIncludes } from "jsr:@std/assert@1";

import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE } from "../student/money.ts";
import { LADDER } from "../student/trip.ts";
import {
  BAKED_DEPOSIT_PENCE,
  BAKED_FRIEND_DISCOUNT_PENCE,
  BAKED_LADDER,
  BRING_EVERYONE,
  BRING_EVERYONE_STORIES,
  bringEveryoneCaption,
  bringEveryoneFor,
} from "./bring-everyone.ts";

const exeter = { slug: "exeter", destination: "Cambodia", days: 14, price_pence: 36500, route: ["Phnom Penh", "Siem Reap", "Koh Rong", "Koh Sdach"], flights_included: false };
const liverpool = { slug: "liverpool", destination: "Indonesia", days: 12, price_pence: 39500, route: ["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"], flights_included: false };
const queens = { slug: "queens", destination: "Thailand", days: 11, price_pence: 55000, route: ["Bangkok", "Chiang Mai", "Pai"], flights_included: false };

Deno.test("every uni with a set has its three images in the public folder", async () => {
  for (const slug of Object.keys(BRING_EVERYONE)) {
    for (const s of BRING_EVERYONE_STORIES) {
      const path = new URL(`../../../../public/ambassador/uni-trip/${slug}-${s.id}.jpg`, import.meta.url);
      assert((await Deno.stat(path)).size > 0, `${slug}-${s.id}.jpg`);
    }
  }
});

Deno.test("the ladder and discounts on the images still match the live ones", () => {
  assertEquals(LADDER.map((r) => r.you), BAKED_LADDER);
  assertEquals(FRIEND_DISCOUNT_PENCE, BAKED_FRIEND_DISCOUNT_PENCE);
  assertEquals(DEPOSIT_PENCE, BAKED_DEPOSIT_PENCE);
});

Deno.test("a set shows only while the trip still matches it", () => {
  assertEquals(bringEveryoneFor(exeter)!.stories.map((s) => s.file), [
    "/ambassador/uni-trip/exeter-friends.jpg",
    "/ambassador/uni-trip/exeter-flatmates.jpg",
    "/ambassador/uni-trip/exeter-everyone.jpg",
  ]);
  assertEquals(bringEveryoneFor(liverpool)!.flag, "🇮🇩");
  const nottingham = { slug: "nottingham", destination: "Vietnam", days: 14, price_pence: 49500, route: ["Hanoi", "Lan Ha Bay", "Ha Giang", "Ninh Binh", "Hoi An"], flights_included: false };
  assertEquals(bringEveryoneFor(nottingham)!.flag, "🇻🇳");
  assertEquals(bringEveryoneFor(nottingham)!.stories[2].file, "/ambassador/uni-trip/nottingham-everyone.jpg");
  assertEquals(bringEveryoneFor({ ...nottingham, route: ["Hanoi", "Ha Giang", "Hoi An"] }), null);
  assertEquals(bringEveryoneFor({ ...exeter, slug: "bristol" }), null);
  assertEquals(bringEveryoneFor({ ...exeter, price_pence: 37500 }), null);
  assertEquals(bringEveryoneFor({ ...exeter, flights_included: true }), null);
});

Deno.test("captions carry the link, the ad label and no em dashes", () => {
  const t = { ...exeter, short: "Exeter", weeklyHook: "£11.25 a week", url: "https://example.com/trip/exeter" };
  for (const s of BRING_EVERYONE_STORIES) {
    const c = bringEveryoneCaption(s.id, t, "🇰🇭");
    assertStringIncludes(c, t.url);
    assert(c.endsWith("#ad @madmonkeyhostels ambassador"));
    assert(!c.includes("—"));
  }
  assertStringIncludes(bringEveryoneCaption("friends", t, "🇰🇭"), "£15 off");
  assertStringIncludes(bringEveryoneCaption("everyone", t, "🇰🇭"), "£365 all in on the ground");
});

Deno.test("a private-sale trip's stories stay off the Marketing tab until it can be advertised", () => {
  assertEquals(bringEveryoneFor(queens), null);
});
