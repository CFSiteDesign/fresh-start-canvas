// deno test --no-lock supabase/functions/_shared/student/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { enter, mePage } from "./giveaway.ts";
import { ITINERARIES, itineraryFor } from "./itineraries.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE } from "./money.ts";
import { blankTrip, emptyData, MemoryStore } from "./memory.ts";
import { seedDemo } from "./seed.ts";
import { afterTripLine, bookedPage, confirmDeposit, crewLine, deskBookings, deskCommissions, LADDER, nextRung, refundBooking, refundQuote, refundQuotes, refundShare, rungFor, startBooking, tripBasics, tripHome, tripPage, updateTripSettings, weeklyPrice, type Payment } from "./trip.ts";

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

Deno.test("the portal's quick trip page says exactly what the trip function says", async () => {
  const store = freshStore();
  const same = async () => {
    const u = (await store.tripUniBySlug("loughborough"))!;
    const page = await tripPage(store, "loughborough", {}, NOW);
    assertEquals<unknown>(tripBasics(u, await store.paidBookingCount(u.id), NOW), {
      trip: page.trip,
      spots: page.spots,
      weekly: page.weekly,
    });
  };
  // Nobody booked, then one booked (the soft cap is 2), then a place held back and the hard cap released.
  await same();
  await book(store, "Olivia Smith", "07700900201");
  await same();
  await store.updateTrip("u1", { reserved_spots: 1, hard_cap_released: true });
  await same();
  // Switched off: no trip, from both.
  await store.updateTrip("u1", { trip_live: false });
  const off = (await store.tripUniBySlug("loughborough"))!;
  assertEquals(tripBasics(off, 1, NOW), { trip: null });
  assertEquals(await tripPage(store, "loughborough", {}, NOW), { trip: null });
});

Deno.test("each trip carries its own hero badge", () => {
  assertEquals(itineraryFor({ destination: "Indonesia" })?.badge, { word: "SURF CAMP", line: "3 days, included" });
  assertEquals(itineraryFor({ destination: "Cambodia" })?.badge, { word: "NESTIVAL", line: "ticket included" });
  assertEquals(itineraryFor({ destination: "Thailand" })?.badge, { word: "TUBING", line: "in Pai, included" });
  assertEquals(itineraryFor({ destination: "Thailand" })?.days.length, 11);
  assertEquals(itineraryFor({ destination: "Vietnam" })?.badge, { word: "HA GIANG", line: "loop, included" });
  assertEquals(itineraryFor({ destination: "Vietnam" })?.days.length, 14);
  assertEquals(itineraryFor({ destination: "Laos" }), null);
});

Deno.test("every plan's days run 1 to the last, its stops add up to one night fewer, and it has no em dashes", () => {
  for (const [key, it] of Object.entries(ITINERARIES)) {
    assertEquals(it.days.map((d) => d.day), it.days.map((_, i) => i + 1), key);
    assertEquals(it.stops.reduce((n, s) => n + s.nights, 0), it.days.length - 1, key);
    // The first four highlights are the checkout chips.
    assert(it.highlights.length >= 4, key);
    assert(!JSON.stringify(it).includes("—"), `${key} has an em dash`);
  }
});

Deno.test("the ladder: perks stack, cash is the highest rung reached, and ten mates is the trip free", () => {
  assertEquals(rungFor(0), null);
  assertEquals(rungFor(3)?.cashPence, 3000);
  assertEquals(rungFor(5)?.cashPence, 6000);
  assertEquals(rungFor(9)?.cashPence, 10000);
  assertEquals(rungFor(12)?.free, true);
  assertEquals(nextRung(2)?.mates, 3);
  assertEquals(nextRung(4)?.mates, 6);
  assertEquals(nextRung(6)?.you, "Your trip free");
  assertEquals(nextRung(10), null);
  assertEquals(LADDER[3]!.you, "£60 off your trip");
  assertEquals(LADDER.map((r) => r.mates), [1, 2, 3, 4, 6, 10]);
  assertEquals(crewLine(), "£100 off at 6 mates and your trip free at 10");
  assertEquals(afterTripLine(), "15% off beds at every Mad Monkey hostel for 60 days after the trip");
});

Deno.test("six mates takes £100 off the organiser's balance, and ten makes it free: they've paid the deposit and owe nothing", async () => {
  const store = freshStore();
  Object.assign(store.data.unis[0]!, { soft_cap: 20, hard_cap: 30 });
  const org = await book(store, "Olly Organiser", "07700900100");
  const code = (await store.entrantBy("token", org.token))!.referral_code!;
  const mates = ["Ann", "Bea", "Cal", "Dev", "Eli", "Fay", "Gus", "Hal", "Ivy", "Jon"];
  for (const [i, m] of mates.slice(0, 6).entries()) await book(store, `${m} Smith`, `0770090012${i}`, code);
  assertEquals((await bookedPage(store, org.bookingId, NOW)).booking!.owed_pence, 39500 - DEPOSIT_PENCE - 10000);
  for (const [i, m] of mates.slice(6).entries()) await book(store, `${m} Jones`, `0770090013${i}`, code);
  const page = await bookedPage(store, org.bookingId, NOW);
  assertEquals(page.mates, 10);
  assertEquals(page.booking!.owed_pence, 0);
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
  assert((await refundBooking(store, mia.bookingId, "student", NOW)).ok);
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
  const entered = await enter(store, { slug: "loughborough", instagram: "zara0050", first_name: "Zara", whatsapp: "07700900050" });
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
  const otherPhone = await enter(store, { slug: "loughborough", instagram: "finn0060", first_name: "Finn", whatsapp: "07700900060" });
  assertEquals(otherPhone, { ok: true, token: null, slug: "loughborough" });
  const again = await enter(store, { slug: "loughborough", instagram: "finn0060", first_name: "Finn", whatsapp: "07700900060", token: r.token });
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
  await enter(store, { slug: "loughborough", instagram: "erin0070", first_name: "Erin", whatsapp: "07700900070", token: r.token });
  assertEquals((await mePage(store, r.token)).me?.firstName, "Erin");
});

Deno.test("a trip can't go live half set up", async () => {
  const store = freshStore();
  await store.updateTrip("u1", { trip_live: false, price_pence: null });
  assertEquals((await updateTripSettings(store, "u1", { trip_live: true })).ok, false);
  assert((await updateTripSettings(store, "u1", { price_gbp: 395, trip_live: true })).ok);
  assertEquals((await updateTripSettings(store, "u1", { price_gbp: 20 })).ok, false);
});

Deno.test("home is the day-by-day plan's last day: a 12-day Indonesia trip from 12 June flies home on 24 June", async () => {
  const store = freshStore();
  assert((await updateTripSettings(store, "u1", { departure_date: "2027-06-12" })).ok);
  assertEquals((await store.tripUniById("u1"))!.return_date, "2027-06-24");
  // No plan for the destination: the days as given.
  assert((await updateTripSettings(store, "u1", { destination: "Thailand", trip_days: 11, departure_date: "2027-06-26" })).ok);
  assertEquals((await store.tripUniById("u1"))!.return_date, "2027-07-06");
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

// Extra payments ------------------------------------------------------------

import { applyExtra, bookedPage as bookedPageX, planExtra } from "./trip.ts";

const weeks = (n: number, amount = 500, from = "2026-11-02") =>
  Array.from({ length: n }, (_, i) => ({ id: `p${i}`, amount_pence: amount, due_date: new Date(new Date(`${from}T09:00:00Z`).getTime() + i * 7 * 86400000).toISOString() }));

Deno.test("extra: getting ahead covers the next payments in order", () => {
  const p = planExtra(weeks(30), 1500, "ahead", NOW);
  assertEquals(p.covered, 3);
  assertEquals(p.nextDue?.amount_pence, 500);
  assertEquals(p.nextDue?.due_date, weeks(30)[3]!.due_date);
  assertEquals(p.usualAfter, 500);
  // A part payment only shrinks the next one.
  const q = planExtra(weeks(30), 1200, "ahead", NOW);
  assertEquals(q.covered, 2);
  assertEquals(q.nextDue?.amount_pence, 300);
});

Deno.test("extra: lowering spreads the extra over every payment left", () => {
  const p = planExtra(weeks(30), 3000, "lower", NOW);
  assertEquals(p.covered, 0);
  assertEquals(p.owedAfter, 12000);
  assertEquals(p.usualAfter, 400);
});

Deno.test("extra: anything overdue is cleared first, whichever they pick", () => {
  const list = [{ ...weeks(1, 500, "2026-10-01")[0]!, id: "late", late: true }, ...weeks(10, 500, "2026-10-12").map((w, i) => ({ ...w, id: `n${i}` }))];
  const p = planExtra(list, 500, "lower", NOW);
  assertEquals(p.changes, [{ id: "late", amount_pence: 0 }]);
});

Deno.test("extra: can't pay more than is owed, and paying it all off covers everything", () => {
  const p = planExtra(weeks(4), 99999, "ahead", NOW);
  assertEquals(p.pay, 2000);
  assertEquals(p.owedAfter, 0);
  assertEquals(p.nextDue, null);
});

Deno.test("extra: applying it records the payment, reshapes the plan and ignores a repeat from Stripe", async () => {
  const store = freshStore();
  const r = await book(store, "Ava Smith", "07700900301");
  const before = await bookedPageX(store, r.bookingId, NOW);
  assert(before.booking);
  const owed = before.booking.owed_pence;
  const next = before.booking.upcoming[0]!.amount_pence;
  assert((await applyExtra(store, r.bookingId, next * 2, "ahead", "pi_extra_1", NOW)).ok);
  assertEquals(await applyExtra(store, r.bookingId, next * 2, "ahead", "pi_extra_1", NOW), { ok: true, result: "already" });
  const after = await bookedPageX(store, r.bookingId, NOW);
  assert(after.booking);
  assertEquals(after.booking.owed_pence, owed - next * 2);
  assertEquals(after.booking.covered_count, 2);
  assertEquals(after.booking.paid_pence + after.booking.owed_pence, before.booking.due_total_pence);
});

// Booking alert email -------------------------------------------------------

import { bookingAlertEmail } from "./notify.ts";

Deno.test("the booking alert says who, what, which spot and which ambassador", () => {
  const e = bookingAlertEmail({ who: "Ava Smith", uni: "Exeter", destination: "Cambodia", departs: "20 June 2027", plan: "weekly", totalPence: 36500, depositPence: 5000, spot: 4, of: 30, ambassador: "Jack McCallum", commissionUsd: 50, desk: "https://example.test/trips" });
  assert(e.subject.includes("Ava Smith") && e.subject.includes("Exeter Cambodia") && e.subject.includes("4 of 30"));
  for (const bit of ["£365 in total", "£50", "26 left", "Jack McCallum ($50 commission on this booking, shared with them)", "https://example.test/trips", "20 June 2027"]) assert(e.text.includes(bit), bit);
  assert(!/—/.test(e.text), "no em dashes");
  assert(!e.text.includes("@"), "no contact details in the email");
});

Deno.test("with no ambassador the alert says so", () => {
  const e = bookingAlertEmail({ who: "Sam", uni: "Loughborough", destination: "Indonesia", departs: null, plan: "full", totalPence: 39500, depositPence: 5000, spot: 1, of: 30, ambassador: null, commissionUsd: null, desk: null });
  assert(e.text.includes("No trip ambassador set"));
});

Deno.test("the alert flags a booking that went over the cap", () => {
  const e = bookingAlertEmail({ who: "Zac", uni: "Exeter", destination: "Cambodia", departs: null, plan: "weekly", totalPence: 36500, depositPence: 5000, spot: 31, of: 30, ambassador: null, commissionUsd: null, desk: null });
  assert(e.subject.startsWith("Over the cap!"));
  assert(e.text.includes("past its 30 spots"));
  assert(e.text.includes("0 left"));
  const fine = bookingAlertEmail({ who: "Zac", uni: "Exeter", destination: "Cambodia", departs: null, plan: "weekly", totalPence: 36500, depositPence: 5000, spot: 30, of: 30, ambassador: null, commissionUsd: null, desk: null });
  assert(!fine.subject.includes("Over the cap") && !fine.text.includes("past its"));
});

// Refunds -------------------------------------------------------------------

const DEPARTS = new Date("2027-06-26T00:00:00Z");
const DAY = 86_400_000;
function paid(kind: Payment["kind"], amount: number, pi: string | null, extra: Partial<Payment> = {}): Payment {
  return { id: crypto.randomUUID(), booking_id: "b1", kind, amount_pence: amount, due_date: NOW.toISOString(), paid_at: NOW.toISOString(), status: "paid", stripe_payment_intent_id: pi, attempts: 0, last_error: null, created_at: NOW.toISOString(), ...extra };
}

Deno.test("refunds follow the terms: balance payments back in full until 35% of the trip's paid or 30 days out, and the deposit is kept", () => {
  assertEquals([refundShare(200), refundShare(60), refundShare(30), refundShare(29), refundShare(0)], [1, 1, 1, 0, 0]);
  // 35% of a £400 trip is £140, deposit included.
  assertEquals([refundShare(90, 13999, 40000), refundShare(90, 14000, 40000)], [1, 0]);
  const payments = [
    paid("deposit", 5000, "pi_dep"),
    paid("instalment", 1046, "pi_w1"),
    paid("instalment", 1047, "pi_w2"),
    paid("instalment", 1046, null, { paid_at: null, status: "scheduled" }), // not paid yet: nothing to give back
    paid("instalment", 1046, "pi_w4", { status: "cancelled" }), // covered by an extra, never paid on its own
  ];
  const early = refundQuote(payments, DEPARTS, "student", new Date(DEPARTS.getTime() - 90 * DAY));
  assertEquals(early.amount_pence, 2093);
  assertEquals(early.paid_pence, 7093);
  assertEquals(early.lines, [{ payment_intent_id: "pi_w1", amount_pence: 1046 }, { payment_intent_id: "pi_w2", amount_pence: 1047 }]);
  // £70.93 paid on a £400 trip is under 35%: still all back 45 days out (there's no half-refund band any more).
  const middle = refundQuote(payments, DEPARTS, "student", new Date(DEPARTS.getTime() - 45 * DAY), 40000);
  assertEquals([middle.share, middle.amount_pence], [1, 2093]);
  // The same payments on a £200 trip are past 35% (£70): nothing back, however early.
  assertEquals(refundQuote(payments, DEPARTS, "student", new Date(DEPARTS.getTime() - 90 * DAY), 20000).amount_pence, 0);
  assertEquals(refundQuote(payments, DEPARTS, "student", new Date(DEPARTS.getTime() - 10 * DAY), 40000).amount_pence, 0);
  // Mad Monkey calls it off: everything back, the deposit too, whenever it is.
  const ours = refundQuote(payments, DEPARTS, "mad_monkey", new Date(DEPARTS.getTime() - 10 * DAY));
  assertEquals(ours.amount_pence, 7093);
  assertEquals(ours.lines.length, 3);
});

Deno.test("paid in full is one Stripe payment: past 35% straight away, so only Mad Monkey cancelling refunds it, once", () => {
  const payments = [paid("deposit", 5000, "pi_full"), paid("instalment", 34500, "pi_full")];
  assertEquals(refundQuote(payments, DEPARTS, "student", new Date(DEPARTS.getTime() - 100 * DAY), 39500).lines, []);
  assertEquals(refundQuote(payments, DEPARTS, "mad_monkey", NOW, 39500).lines, [{ payment_intent_id: "pi_full", amount_pence: 39500 }]);
});

Deno.test("a refund records what went back and who cancelled, and the desk shows it", async () => {
  const store = freshStore();
  const started = await startBooking(store, { slug: "loughborough", plan: "weekly", name: "Ava Brown", email: "ava@example.com", whatsapp: "07700900090" });
  assert(started.ok && "bookingId" in started);
  const ava = { bookingId: started.bookingId };
  assert((await confirmDeposit(store, ava.bookingId, { paymentIntentId: "pi_ava_dep", customerId: "cus_ava", paymentMethodId: "pm_ava" }, { now: NOW })).ok);
  const quotes = await refundQuotes(store, ava.bookingId, NOW);
  assert(quotes.ok);
  assertEquals(quotes.student.amount_pence, 0); // only the deposit's been paid
  assertEquals(quotes.mad_monkey.amount_pence, DEPOSIT_PENCE);
  const r = await refundBooking(store, ava.bookingId, "mad_monkey", NOW);
  assertEquals(r, { ok: true, result: "£50.00" });
  const b = (await store.bookingById(ava.bookingId))!;
  assertEquals([b.status, b.refunded_pence, b.refund_reason], ["refunded", DEPOSIT_PENCE, "mad_monkey"]);
  assertEquals((await deskBookings(store)).bookings[0]?.refunded_pence, DEPOSIT_PENCE);
  assertEquals((await refundQuotes(store, ava.bookingId, NOW)).ok, false);
  assertEquals((await refundBooking(store, ava.bookingId, "student", NOW)).ok, false);
});

Deno.test("the booked page never hands out the private token", async () => {
  const store = freshStore();
  const ava = await book(store, "Ava Green", "07700900091");
  const page = await bookedPage(store, ava.bookingId, NOW);
  assert(page.booking);
  assert(!("token" in page.me!), "token must not be in the booked page");
  assertEquals(page.me!.firstName, "Ava");
});

// Payments through the ALL IN site ---------------------------------------------

import { keyMatches } from "./rail.ts";

Deno.test("the relay only accepts the shared key, exactly", () => {
  assert(keyMatches("s3cret-key", "s3cret-key"));
  assert(keyMatches(" s3cret-key ", "s3cret-key"));
  assert(!keyMatches("s3cret-kez", "s3cret-key"));
  assert(!keyMatches(null, "s3cret-key"));
  assert(!keyMatches("", ""));
  assert(!keyMatches("s3cret", null));
});
