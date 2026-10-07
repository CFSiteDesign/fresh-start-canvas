// deno test --no-lock supabase/functions/_shared/student/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { enter, mePage } from "./giveaway.ts";
import { itineraryFor } from "./itineraries.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE } from "./money.ts";
import { blankTrip, emptyData, MemoryStore } from "./memory.ts";
import { seedDemo } from "./seed.ts";
import { bookedPage, confirmDeposit, deskCommissions, LADDER, nextRung, refundBooking, rungFor, startBooking, tripHome, tripPage, updateTripSettings, weeklyPrice } from "./trip.ts";

const NOW = new Date("2026-10-07T12:00:00Z");

function freshStore() {
  const data = emptyData();
  data.advisors.push({ id: "adv-1", name: "Sam Turner", university_id: "u1", status: "active" });
  data.unis.push({
    id: "u1",
    name: "Loughborough University",
    short_name: "Loughborough",
    slug: "loughborough",
    giveaway_live: true,
    ...blankTrip(),
    destination: "Indonesia",
    route: "Uluwatu,Nusa Lembongan,Gili Trawangan,Kuta Lombok",
    trip_days: 12,
    departure_date: "2027-06-26",
    price_pence: 39500,
    soft_cap: 2,
    hard_cap: 3,
    trip_live: true,
    trip_ambassador_id: "adv-1",
  });
  return new MemoryStore(data);
}

let tick = 0;
async function book(store: MemoryStore, name: string, whatsapp: string, ref?: string) {
  const r = await startBooking(store, { slug: "loughborough", plan: "weekly", name, email: `${name.split(" ")[0]!.toLowerCase()}@example.com`, whatsapp, ref: ref ?? null });
  assert(r.ok && "bookingId" in r, JSON.stringify(r));
  assert((await confirmDeposit(store, r.bookingId, {}, { enforceSpots: true, now: new Date(NOW.getTime() + ++tick * 60_000) })).ok);
  return r;
}

Deno.test("Indonesia is £395 and the weekly figure is always exact", () => {
  const w = weeklyPrice({ price_pence: 39500, departure_date: "2027-06-26" }, NOW);
  // £345 balance over the weeks to 27 May 2027 (30 days before departure).
  assertEquals(w.weeks, 33);
  assertEquals(w.label, "£10.46");
  assertEquals(w.hook, "£10.46 a week");
  assert(!w.underATenner);
  const cambodia = weeklyPrice({ price_pence: 36500, departure_date: "2027-06-20" }, NOW);
  assert(cambodia.underATenner);
  assertEquals(cambodia.hook, "less than £10 a week");
  assert(/^£\d+\.\d{2}$/.test(cambodia.label), cambodia.label);
});

Deno.test("each trip carries its own hero badge", () => {
  assertEquals(itineraryFor({ destination: "Indonesia" })?.badge, { word: "SURF CAMP", line: "3 days, included" });
  assertEquals(itineraryFor({ destination: "Cambodia" })?.badge, { word: "NESTIVAL", line: "ticket included" });
  assertEquals(itineraryFor({ destination: "Vietnam" }), null);
});

Deno.test("the ladder: perks stack, cash is the highest rung reached", () => {
  assertEquals(rungFor(0), null);
  assertEquals(rungFor(3)?.cashPence, 3000);
  assertEquals(rungFor(9)?.cashPence, 6000);
  assertEquals(nextRung(2)?.mates, 3);
  assertEquals(nextRung(4), null);
  assertEquals(LADDER[3]!.you, "£60 off your trip");
});

Deno.test("a mate's link: £15 off for them, a rung for you, commission for the ambassador", async () => {
  const store = freshStore();
  const jack = await book(store, "Jack Smith", "07700900001");
  const jackCode = (await store.entrantBy("token", jack.token))!.referral_code!;
  const mia = await book(store, "Mia Jones", "07700900002", jackCode);

  const miaBooking = (await store.bookingById(mia.bookingId))!;
  assertEquals(miaBooking.friend_discount_pence, FRIEND_DISCOUNT_PENCE);
  const page = (await bookedPage(store, jack.bookingId, NOW))!;
  assertEquals(page.mates, 1);
  assertEquals(page.spot, 1);
  // Jack's balance: no cash rung at 1 mate, only the drinks voucher.
  assertEquals(page.booking!.owed_pence, 39500 - DEPOSIT_PENCE);
  assertEquals((await bookedPage(store, mia.bookingId, NOW)).booking!.owed_pence, 39500 - DEPOSIT_PENCE - FRIEND_DISCOUNT_PENCE);

  const c = await deskCommissions(store);
  assertEquals(c.commissions[0]?.earned, 2);
  assertEquals(c.commissions[0]?.usd, 100);

  // Spots: soft cap 2, both gone.
  const full = await startBooking(store, { slug: "loughborough", plan: "weekly", name: "Leo Hall", email: "leo@example.com", whatsapp: "07700900003" });
  assertEquals(full.ok, false);

  // A refund frees the spot, drops Jack's rung count and voids the commission.
  assert((await refundBooking(store, mia.bookingId, NOW)).ok);
  assertEquals((await bookedPage(store, jack.bookingId, NOW)).mates, 0);
  assertEquals((await deskCommissions(store)).commissions[0]?.earned, 1);
  assert((await startBooking(store, { slug: "loughborough", plan: "weekly", name: "Leo Hall", email: "leo@example.com", whatsapp: "07700900003" })).ok);
});

Deno.test("three mates is £30 off the booker's balance, never the deposit", async () => {
  const store = freshStore();
  await updateTripSettings(store, "u1", { soft_cap: 10, hard_cap: 12 });
  const jack = await book(store, "Jack Smith", "07700900001");
  const code = (await store.entrantBy("token", jack.token))!.referral_code!;
  for (const [i, n] of ["Ava Hill", "Leo Ward", "Isla Khan"].entries()) await book(store, n, `0770090001${i}`, code);
  const page = await bookedPage(store, jack.bookingId, NOW);
  assertEquals(page.mates, 3);
  assertEquals(page.booking!.referrer_discount_pence, 3000);
  assertEquals(page.booking!.owed_pence, 39500 - DEPOSIT_PENCE - 3000);
  assertEquals(page.booking!.paid_pence, DEPOSIT_PENCE);
});

Deno.test("booking asks only for the gaps, and never overwrites someone's details", async () => {
  const store = freshStore();
  const entered = await enter(store, { slug: "loughborough", first_name: "Zara", whatsapp: "07700900050" });
  assert(entered.ok && entered.token);
  const page = await tripPage(store, "loughborough", { token: entered.token }, NOW);
  assertEquals(page.me?.missing, { name: true, email: true, whatsapp: false });

  // Someone else types Zara's number with a different name: the booking links to her, her name stays.
  const r = await startBooking(store, { slug: "loughborough", plan: "monthly", name: "Not Zara", email: "x@example.com", whatsapp: "07700900050" });
  assert(r.ok);
  const zara = (await store.entrantBy("whatsapp", "+447700900050"))!;
  assertEquals(zara.first_name, "Zara");
  // Gaps are filled (she had no surname yet); what she gave us is kept.
  assertEquals(zara.last_name, "Zara");
  assertEquals(zara.email, "x@example.com");
});

Deno.test("a trip booker can enter the giveaway later, without anyone getting their link", async () => {
  const store = freshStore();
  const r = await startBooking(store, { slug: "loughborough", plan: "full", name: "Finn Moore", email: "finn@example.com", whatsapp: "07700900060" });
  assert(r.ok && "bookingId" in r);
  const otherPhone = await enter(store, { slug: "loughborough", first_name: "Finn", whatsapp: "07700900060" });
  assertEquals(otherPhone, { ok: true, token: null, slug: "loughborough" });
  const again = await enter(store, { slug: "loughborough", first_name: "Finn", whatsapp: "07700900060", token: r.token });
  assertEquals(again, { ok: true, token: r.token, slug: "loughborough" });
  const finn = (await store.entrantBy("whatsapp", "+447700900060"))!;
  assert(finn.entered_at);
  assertEquals(finn.last_name, "Moore");
});

Deno.test("a trip booker's link doesn't open a giveaway page until they enter", async () => {
  const store = freshStore();
  const r = await startBooking(store, { slug: "loughborough", plan: "weekly", name: "Erin Ward", email: "erin@example.com", whatsapp: "07700900070" });
  assert(r.ok);
  assertEquals((await mePage(store, r.token)).me, null);
  await enter(store, { slug: "loughborough", first_name: "Erin", whatsapp: "07700900070", token: r.token });
  assertEquals((await mePage(store, r.token)).me?.firstName, "Erin");
});

Deno.test("a trip can't go live half set up", async () => {
  const store = freshStore();
  await store.updateTrip("u1", { trip_live: false, price_pence: null });
  assertEquals((await updateTripSettings(store, "u1", { trip_live: true })).ok, false);
  assert((await updateTripSettings(store, "u1", { price_gbp: 395, trip_live: true })).ok);
  assertEquals((await updateTripSettings(store, "u1", { price_gbp: 20 })).ok, false);
});

Deno.test("the demo seed matches Ewan's trips", async () => {
  const store = new MemoryStore(await seedDemo(NOW));
  const home = await tripHome(store, NOW);
  assertEquals(home.boards.map((b) => [b.slug, b.destination]), [["exeter", "Cambodia"], ["loughborough", "Indonesia"]]);
  const lboro = (await store.tripUniBySlug("loughborough"))!;
  assertEquals(lboro.price_pence, 39500);
  assertEquals(home.boards[1]!.spots.booked, 11);
  assertEquals(home.headline?.hook, "less than £10 a week");
});
