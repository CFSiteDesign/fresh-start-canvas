// deno test --no-lock --allow-read supabase/functions/_shared/student/trip-emails_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";

import { deskAction, tripDeskAction } from "./actions.ts";
import { enter } from "./giveaway.ts";
import { MemoryStore, blankTrip, emptyData } from "./memory.ts";
import { deskSales, hotMessage, LIVE_SETTING } from "./sales-board.ts";
import { crewEmail, gapFor, nudgeEmail, sendBookingEmails, sendTripEmails, tripEmail } from "./trip-emails.ts";
import { tripPage } from "./trip.ts";
import type { OutgoingEmail } from "./welcome-email.ts";

const NOW = new Date("2026-11-20T12:00:00Z");
const DAY = 86_400_000;
const INDO = { trip_live: true, destination: "Indonesia", route: "Uluwatu,Nusa Lembongan,Gili Trawangan,Kuta Lombok", trip_days: 12, price_pence: 39500 };

function store(live = true) {
  const data = emptyData();
  data.unis.push({ id: "u7", name: "University of Liverpool", short_name: "Liverpool", slug: "liverpool", giveaway_live: true, ...blankTrip(), ...INDO, departure_date: "2027-06-12", return_date: "2027-06-24", soft_cap: 25 } as never);
  data.unis.push({ id: "u8", name: "Nottingham Trent University", short_name: "NTU", slug: "ntu", giveaway_live: true, ...blankTrip() } as never);
  data.settings = { [LIVE_SETTING]: live };
  return new MemoryStore(data);
}

async function signUp(s: MemoryStore, slug: string, first: string, n: number, packDaysAgo: number | null, ref?: string) {
  const r = await enter(s, { slug, first_name: first, whatsapp: `07700900${String(n).padStart(3, "0")}`, email: `${first.toLowerCase()}@example.com`, ref: ref ?? null });
  assert(r.ok && r.token);
  const e = s.data.entrants.find((x) => x.token === r.token)!;
  e.entered_at = new Date(NOW.getTime() - 30 * DAY).toISOString();
  e.pack_emailed_at = packDaysAgo === null ? null : new Date(NOW.getTime() - packDaysAgo * DAY).toISOString();
  return e;
}

const outbox = () => {
  const sent: OutgoingEmail[] = [];
  return { sent, send: async (m: OutgoingEmail) => (sent.push(m), { sent: true }) };
};

const input = {
  firstName: "Amy",
  uni: "Liverpool",
  destination: "Indonesia",
  days: 12,
  dates: "12–24 June 2027",
  month: "June",
  price: "£395",
  weekly: "£13.27 a week",
  spots: 25,
  spotsLeft: 24,
  url: "https://x/trip/liverpool?t=tok",
  pack: "https://x/packs/liverpool.pdf",
};

Deno.test("the five emails: personal, about the trip, the live facts in, and a way out on every one", () => {
  const subjects = [1, 2, 3, 4, 5].map((n) => tripEmail(n, input).subject);
  assertEquals(subjects, [
    "Amy, this summer: Indonesia. 25 spots.",
    "Amy, nobody remembers revision week",
    "Amy, who are you taking?",
    "Amy, the trip's just the start",
    "Amy, now's the cheapest it'll be",
  ]);
  const one = tripEmail(1, input).text;
  assert(one.startsWith("Hi Amy,") && one.includes("Liverpool has its own trip. 12 days in Indonesia. 12–24 June 2027. 25 spots, and that's it."));
  assert(one.includes("The plan: a sunrise hike up a volcano") && one.includes("Come solo. Leave with a crew."));
  assert(one.includes("£50 today holds your spot. Then it's £13.27 a week, all paid off before you fly.") && one.includes("Grab yours: https://x/trip/liverpool?t=tok"));
  assert(!one.includes("Christmas"), "no Christmas lines outside December");
  assert(!one.includes("brought you"));
  const two = tripEmail(2, input).text;
  assert(two.includes("Picture June.") && two.includes("- Snorkelling with manta rays off Nusa Penida") && two.includes("£395 all in.") && two.includes("24 of 25 spots left.") && two.includes("https://x/packs/liverpool.pdf"));
  const three = tripEmail(3, input).text;
  assert(three.includes("Get six or ten of you on Liverpool's Indonesia trip.") && three.includes("Every mate who books on your link gets £15 off. You get £100 off at 6 mates and your trip free at 10. Whoever brings the most mates at Liverpool goes free too."));
  const four = tripEmail(4, input).text;
  assert(four.includes("is where your summer starts. Not where it ends.") && four.includes("15% off beds at every Mad Monkey hostel for 60 days after the trip") && four.includes("Hanoi and Hoi An"));
  const five = tripEmail(5, input).text;
  assert(five.includes("24 of 25 spots left.") && five.includes("as June gets closer") && five.includes("Today's the cheapest it'll ever be."));
  for (const n of [1, 2, 3, 4, 5]) {
    const m = tripEmail(n, input);
    assert(m.text.includes('Reply "no thanks"') && m.text.includes("Ewan\nMad Monkey"), `${n}`);
    assert(m.html.includes('<a href="https://x/trip/liverpool?t=tok">https://x/trip/liverpool?t=tok</a>'), `${n}: the link works`);
    assert(!m.text.includes("—"), `${n}: no em dashes`);
  }
  // No first name: still reads right. A name can't break the page.
  assertEquals(tripEmail(1, { ...input, firstName: null }).subject, "This summer: Indonesia. 25 spots.");
  assert(tripEmail(1, { ...input, firstName: "<b>Jo</b>" }).html.includes("&lt;b&gt;Jo&lt;/b&gt;"));
});

Deno.test("December: the Christmas Trip Giveaway can't be a reason to wait, and the Christmas list line stops when the Christmas pause starts", async () => {
  const xmas = tripEmail(1, { ...input, christmasDraw: "Christmas Day", christmasList: true });
  assert(xmas.text.includes("P.S. Waiting on the Christmas Trip Giveaway first? No need. It's drawn on Christmas Day. Already booked? If you win, we refund you."));
  assert(xmas.text.includes('P.P.S. Not for you? Reply "no thanks"') && xmas.text.includes("Or stick it on your Christmas list."));
  assert(!/entr(y|ies)|more chances/i.test(xmas.text), "booking never adds entries, and the email never says it does");
  assert(tripEmail(5, { ...input, christmasList: true }).text.includes("A trip beats socks."));
  // From the job: on 5 Dec both show; on 2 Dec (before the giveaway's Christmas name) neither does the P.S.
  const s = store();
  const amy = await signUp(s, "liverpool", "Amy", 1, 6);
  const { sent, send } = outbox();
  await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date("2026-12-05T12:00:00Z"), send });
  assert(sent[0]!.text.includes("drawn on Christmas Day") && sent[0]!.text.includes("Christmas list"));
  amy.trip_emails_sent = 0;
  amy.trip_emailed_at = null;
  await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date("2026-12-02T12:00:00Z"), send });
  assert(!sent[1]!.text.includes("Christmas Trip Giveaway") && sent[1]!.text.includes("Christmas list"));
});

Deno.test("organisers hear they've already got a crew, and a mate hears who brought them and that it's £15 off", () => {
  const org = tripEmail(3, { ...input, brought: 4 });
  assertEquals(org.subject, "Amy, you've already got a crew");
  assert(org.text.includes("You've brought 4 mates into the giveaway. That's a crew already.") && org.text.includes("The 4 mates you've already brought count too") && org.text.includes("£100 off at 6 mates and your trip free at 10"));
  assert(tripEmail(3, { ...input, brought: 1 }).text.includes("The mate you've already brought counts too"));
  const mate = tripEmail(1, { ...input, invitedBy: "Sam" });
  assert(mate.text.includes("Sam brought you in, so you're £15 off already."));
  assert(tripEmail(3, { ...input, invitedBy: "Sam" }).text.includes("Sam brought you in, so you're £15 off already. Book together."));
});

Deno.test("a creator's own trip (Amber's) never says uni, revision or exams", () => {
  const amber = { ...input, uni: "Amber", creator: true, destination: "Cambodia" };
  assertEquals(tripEmail(2, amber).subject, "Amy, nobody remembers a summer at home");
  assert(tripEmail(1, amber).text.includes("Amber is taking a crew to Cambodia. 12 days. 12–24 June 2027. 25 spots, and that's it."));
  assert(tripEmail(3, amber).text.includes("Whoever brings the most mates on the trip goes free too."));
  for (const n of [1, 2, 3, 4, 5]) {
    const m = tripEmail(n, amber);
    assert(!/\buni\b|lecture|revision|Exams|students/i.test(m.subject + m.text), `${n}: ${m.text}`);
  }
});

Deno.test("the booking one-offs: a nudge back to their spot, and their own link once they're in", () => {
  const n = nudgeEmail(input);
  assertEquals(n.subject, "Amy, your spot isn't held yet");
  assert(n.text.includes("didn't get as far as the £50 deposit") && n.text.includes("24 of the 25 are still open") && n.text.includes("https://x/trip/liverpool?t=tok"));
  const c = crewEmail({ ...input, share: "https://x/trip/liverpool?r=AMY7" });
  assertEquals(c.subject, "Amy, you're in. Now get your crew");
  assert(c.text.includes("This is your own link: https://x/trip/liverpool?r=AMY7") && c.text.includes("- 6 mates: £100 off your trip") && c.text.includes("- 10 mates: your trip free"));
  assert(c.text.includes("15% off beds at every Mad Monkey hostel for 60 days after the trip. We send your code before you fly."));
  assert(!n.text.includes("—") && !c.text.includes("—"));
});

Deno.test("nothing goes while the desk's switch is off", async () => {
  const s = store(false);
  await signUp(s, "liverpool", "Amy", 1, 6);
  const { sent, send } = outbox();
  assertEquals(await sendTripEmails(s, { site: "https://x", limit: 10, now: NOW, send }), []);
  assertEquals(await sendBookingEmails(s, { site: "https://x", limit: 10, now: NOW, send }), []);
  assertEquals(sent.length, 0);
  // The desk turns it on.
  assertEquals(await tripDeskAction(s, "sales_live", { on: true }), { ok: true });
  await sendTripEmails(s, { site: "https://x", limit: 10, now: NOW, send });
  assertEquals(sent.length, 1);
});

Deno.test("the first goes 4 to 5 days after the info pack, then one every 4 to 5 days, five in all, each with their own link", async () => {
  const s = store();
  const amy = await signUp(s, "liverpool", "Amy", 1, 6);
  const ben = await signUp(s, "liverpool", "Ben", 2, 1);
  await signUp(s, "liverpool", "Cat", 3, null);
  await signUp(s, "ntu", "Dan", 4, 9);
  const { sent, send } = outbox();

  await sendTripEmails(s, { site: "https://x", limit: 10, now: NOW, send });
  // Ben's pack was yesterday, Cat hasn't had hers, NTU has no trip.
  assertEquals(sent.map((m) => m.to), ["amy@example.com"]);
  assertEquals([amy.trip_emails_sent, ben.trip_emails_sent ?? 0], [1, 0]);
  assert(sent[0]!.text.includes(`https://x/trip/liverpool?t=${amy.token}`));

  // Nothing more for Amy the next day; her next one comes 4 to 5 days on.
  await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date(NOW.getTime() + DAY), send });
  assertEquals(sent.length, 1);
  let t = NOW.getTime();
  for (let step = 2; step <= 5; step++) {
    t += gapFor(amy.id) + 60_000;
    await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date(t), send });
    assertEquals(amy.trip_emails_sent, step);
  }
  const amys = sent.filter((m) => m.to === "amy@example.com").map((m) => m.subject);
  assertEquals(amys, ["Amy, this summer: Indonesia. 25 spots.", "Amy, nobody remembers revision week", "Amy, who are you taking?", "Amy, the trip's just the start", "Amy, now's the cheapest it'll be"]);
  await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date(t + 10 * DAY), send });
  assertEquals(sent.filter((m) => m.to === "amy@example.com").length, 5);
  assert(gapFor("a") >= 4 * DAY && gapFor("a") < 5 * DAY);
});

Deno.test("who brought who: the organiser's third email is about their crew, and their mate hears who brought them", async () => {
  const s = store();
  const amy = await signUp(s, "liverpool", "Amy", 1, 6);
  const ben = await signUp(s, "liverpool", "Ben", 2, 6, amy.referral_code!);
  assertEquals(ben.referred_by, amy.id);
  const { sent, send } = outbox();
  await sendTripEmails(s, { site: "https://x", limit: 10, now: NOW, send });
  assert(sent.find((m) => m.to === "ben@example.com")!.text.includes("Amy brought you in, so you're £15 off already."));
  amy.trip_emails_sent = 2;
  amy.trip_emailed_at = new Date(NOW.getTime() - 6 * DAY).toISOString();
  await sendTripEmails(s, { site: "https://x", limit: 10, now: NOW, send });
  assertEquals(sent.at(-1)!.subject, "Amy, you've already got a crew");
  assert(sent.at(-1)!.text.includes("You've brought 1 mate into the giveaway."));
});

Deno.test("a 'no thanks' switched off on the desk, or a booking, stops them; a failed send stops the run", async () => {
  const s = store();
  const amy = await signUp(s, "liverpool", "Amy", 1, 6);
  const ben = await signUp(s, "liverpool", "Ben", 2, 6);
  const cat = await signUp(s, "liverpool", "Cat", 3, 6);
  assertEquals(await deskAction(s, "trip_emails", { id: amy.id, on: false }), { ok: true });
  s.data.bookings.push({ id: "b1", entrant_id: ben.id, university_id: "u7", status: "active" } as never);
  let tries = 0;
  const r = await sendTripEmails(s, { site: "https://x", limit: 10, now: NOW, send: async () => (tries++, { sent: false, reason: "Gmail said 429" }) });
  assertEquals(r.map((x) => [x.entrant, x.sent, x.reason]), [[ben.id, false, "booked"], [cat.id, false, "Gmail said 429"]]);
  assertEquals(tries, 1);
  assertEquals([amy.trip_emails_off, ben.trip_emails_off, cat.trip_emails_sent ?? 0], [true, true, 0]);
  const { sent, send } = outbox();
  await sendTripEmails(s, { site: "https://x", limit: 10, now: NOW, send });
  assertEquals(sent.map((m) => m.to), ["cat@example.com"]);
});

function booking(s: MemoryStore, id: string, entrant: string, at: Date, paid: boolean) {
  s.data.bookings.push({
    id,
    entrant_id: entrant,
    university_id: "u7",
    plan: "weekly",
    total_pence: 39500,
    friend_discount_pence: 0,
    referrer_discount_pence: 0,
    status: paid ? "active" : "pending",
    deposit_paid_at: paid ? at.toISOString() : null,
    stripe_customer_id: null,
    stripe_payment_method_id: null,
    stripe_checkout_session_id: null,
    referred_by_booking_id: null,
    refunded_pence: 0,
    refund_reason: null,
    created_at: at.toISOString(),
  });
}

Deno.test("booking emails: 'now get your crew' once, and one nudge the day after a booking stops before the deposit", async () => {
  const s = store();
  const amy = await signUp(s, "liverpool", "Amy", 1, 6);
  const ben = await signUp(s, "liverpool", "Ben", 2, 6);
  const cat = await signUp(s, "liverpool", "Cat", 3, 6);
  const dan = await signUp(s, "liverpool", "Dan", 4, 6);
  booking(s, "b-amy", amy.id, new Date(NOW.getTime() - 2 * 3_600_000), true);
  booking(s, "b-ben", ben.id, new Date(NOW.getTime() - DAY), false); // stopped yesterday: nudge
  booking(s, "b-cat", cat.id, new Date(NOW.getTime() - 3_600_000), false); // an hour ago: too soon
  booking(s, "b-dan", dan.id, new Date(NOW.getTime() - 20 * DAY), false); // weeks ago: leave it
  const { sent, send } = outbox();
  await sendBookingEmails(s, { site: "https://x", limit: 10, now: NOW, send });
  assertEquals(sent.map((m) => [m.to, m.subject]), [
    ["amy@example.com", "Amy, you're in. Now get your crew"],
    ["ben@example.com", "Ben, your spot isn't held yet"],
  ]);
  assert(sent[0]!.text.includes(`https://x/trip/liverpool?r=${amy.referral_code}`));
  assert(sent[1]!.text.includes(`https://x/trip/liverpool?t=${ben.token}`));
  // Each goes once.
  await sendBookingEmails(s, { site: "https://x", limit: 10, now: new Date(NOW.getTime() + 3_600_000), send });
  assertEquals(sent.length, 2);
});

Deno.test("the sales board: each uni's funnel, and who to WhatsApp, started-booking first, with a ready message", async () => {
  const s = store();
  const amy = await signUp(s, "liverpool", "Amy", 1, 6);
  const ben = await signUp(s, "liverpool", "Ben", 2, 6, amy.referral_code!);
  const cat = await signUp(s, "liverpool", "Cat", 3, 6);
  const dan = await signUp(s, "liverpool", "Dan", 4, 6);
  amy.trip_emails_sent = 2;
  // Ben opens his trip from an email link; Cat started booking; Dan said no thanks.
  await tripPage(s, "liverpool", { token: ben.token }, NOW);
  assertEquals(ben.trip_viewed_at, NOW.toISOString());
  await tripPage(s, "liverpool", { token: amy.token }, new Date(NOW.getTime() - 30 * DAY));
  booking(s, "b-cat", cat.id, new Date(NOW.getTime() - DAY), false);
  dan.trip_emails_off = true;
  await tripPage(s, "liverpool", { token: dan.token }, NOW);

  const board = await deskSales(s, "https://x", NOW);
  assertEquals(board.live, true);
  const u = board.unis.find((x) => x.uni === "Liverpool")!;
  assertEquals([u.signups, u.emailed, u.opened, u.started, u.booked], [4, 1, 3, 1, 0]);
  // Cat (started booking) first, then Ben (opened this fortnight). Amy opened a month ago; Dan said no thanks.
  assertEquals(board.hot.map((p) => [p.name, p.stage]), [["Cat", "started"], ["Ben", "opened"]]);
  assert(board.hot[0]!.whatsapp!.startsWith("https://wa.me/447700900003?text="));
  assert(decodeURIComponent(board.hot[0]!.whatsapp!).includes(`booking for Liverpool's Indonesia trip didn't quite finish`));
  assert(decodeURIComponent(board.hot[1]!.whatsapp!).includes(`https://x/trip/liverpool?t=${ben.token}`));
  assertEquals(board.hot.find((p) => p.name === "Amy"), undefined);
  assert(!hotMessage({ firstName: "Jo", stage: "opened", uni: "Liverpool", destination: "Indonesia", url: "u" }).includes("—"));
});

Deno.test("Christmas: no email for their parents, and the five pause from 18 December till the 28th", async () => {
  // Ewan, 11 Dec 2026: the Christmas email for their parents was taken out before it sent ("take it out").
  const s = store();
  const cat = await signUp(s, "liverpool", "Cat", 3, 30);
  cat.pack_emailed_at = "2026-12-01T10:00:00Z";
  const { sent, send } = outbox();
  const five = (when: string) => sendTripEmails(s, { site: "https://x", limit: 10, now: new Date(when), send });
  assertEquals(await five("2026-12-18T10:00:00Z"), []);
  assertEquals(await five("2026-12-22T10:00:00Z"), []);
  assertEquals(await five("2026-12-27T20:00:00Z"), []);
  assertEquals(sent, []);
  await five("2026-12-28T10:00:00Z");
  assertEquals(sent.map((m) => m.subject), ["Cat, this summer: Indonesia. 25 spots."]);
  assert(!sent.some((m) => /parents/i.test(m.subject)));
});

Deno.test("Vietnam: a Nottingham sign-up gets the five, with the boat party, the White Party and the Loop, and its own info pack", async () => {
  const data = emptyData();
  const VIET = { trip_live: true, destination: "Vietnam", route: "Hanoi,Lan Ha Bay,Ha Giang,Ninh Binh,Hoi An", trip_days: 14, price_pence: 49500 };
  data.unis.push({ id: "u9", name: "University of Nottingham", short_name: "Nottingham", slug: "nottingham", giveaway_live: true, ...blankTrip(), ...VIET, departure_date: "2027-06-23", return_date: "2027-07-06", soft_cap: 25 } as never);
  data.settings = { [LIVE_SETTING]: true };
  const s = new MemoryStore(data);
  const amy = await signUp(s, "nottingham", "Amy", 1, 6);
  const { sent, send } = outbox();
  await sendTripEmails(s, { site: "https://x", limit: 10, now: NOW, send });
  assertEquals(sent.map((m) => m.subject), ["Amy, this summer: Vietnam. 25 spots."]);
  assert(sent[0]!.text.includes("The plan: a boat party on Lan Ha Bay, the White Party in Hanoi, four days riding the Ha Giang Loop and a sunset pool party in Hoi An. Every bed, boat, bus and transfer sorted."));
  await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date(NOW.getTime() + gapFor(amy.id) + 60_000), send });
  const two = sent[1]!.text;
  assert(two.includes("you're riding the Ma Pi Leng Pass on the Ha Giang Loop with people from Nottingham"));
  assert(two.includes("- Four days on the Ha Giang Loop, staying with local families") && two.includes("£495 all in.") && two.includes("https://x/packs/nottingham.pdf"));
  for (const m of sent) assert(!m.text.includes("—"), "no em dashes");
});
