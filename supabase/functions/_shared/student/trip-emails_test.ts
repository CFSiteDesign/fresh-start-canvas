// deno test --no-lock --allow-read supabase/functions/_shared/student/trip-emails_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";

import { deskAction } from "./actions.ts";
import { enter } from "./giveaway.ts";
import { MemoryStore, blankTrip, emptyData } from "./memory.ts";
import { gapFor, sendTripEmails, tripEmail } from "./trip-emails.ts";
import type { OutgoingEmail } from "./welcome-email.ts";

const NOW = new Date("2026-11-20T12:00:00Z");
const DAY = 86_400_000;
const INDO = { trip_live: true, destination: "Indonesia", route: "Uluwatu,Nusa Lembongan,Gili Trawangan,Kuta Lombok", trip_days: 12, price_pence: 39500 };

function store() {
  const data = emptyData();
  data.unis.push({ id: "u7", name: "University of Liverpool", short_name: "Liverpool", slug: "liverpool", giveaway_live: true, ...blankTrip(), ...INDO, departure_date: "2027-06-12", return_date: "2027-06-24", soft_cap: 25 } as never);
  data.unis.push({ id: "u8", name: "Nottingham Trent University", short_name: "NTU", slug: "ntu", giveaway_live: true, ...blankTrip() } as never);
  return new MemoryStore(data);
}

async function signUp(s: MemoryStore, slug: string, first: string, n: number, packDaysAgo: number | null) {
  const r = await enter(s, { slug, first_name: first, whatsapp: `07700900${String(n).padStart(3, "0")}`, email: `${first.toLowerCase()}@example.com` });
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
  dates: "12–24 June 2027",
  month: "June",
  price: "£395",
  weekly: "£13.27 a week",
  spots: 25,
  url: "https://x/trip/liverpool",
  pack: "https://x/packs/liverpool.pdf",
};

Deno.test("the four emails: personal, about the trip, the live facts in, and a way out on every one", () => {
  const subjects = [1, 2, 3, 4].map((n) => tripEmail(n, input).subject);
  assertEquals(subjects, ["Amy, the summer you'll still talk about", "Amy, nobody remembers revision week", "Amy, who are you taking?", "Amy, last one from me on this"]);
  const one = tripEmail(1, input).text;
  assert(one.startsWith("Hi Amy,") && one.includes("Liverpool's Indonesia trip, 12–24 June 2027") && one.includes("£50 holds your spot, then it's £13.27 a week if you book now: https://x/trip/liverpool"));
  const two = tripEmail(2, input).text;
  assert(two.includes("Picture June.") && two.includes("- Snorkelling with manta rays off Nusa Penida") && two.includes("All in for £395") && two.includes("https://x/packs/liverpool.pdf"));
  const three = tripEmail(3, input).text;
  assert(three.includes("gets £15 off") && three.includes("Three mates gets you £30 off your trip, four gets you £60 off, and whoever brings the most mates at Liverpool goes free."));
  const four = tripEmail(4, input).text;
  assert(four.includes("there are 25 spots") && four.includes("as June gets closer"));
  for (const n of [1, 2, 3, 4]) {
    const m = tripEmail(n, input);
    assert(m.text.includes('Reply "no thanks"') && m.text.includes("Ewan\nMad Monkey"), `${n}`);
    assert(m.html.includes('<a href="https://x/trip/liverpool">https://x/trip/liverpool</a>'), `${n}: the link works`);
    assert(!m.text.includes("—"));
  }
  // A creator's own trip (Amber's): never a uni, revision or exams.
  const amber = { ...input, uni: "Amber", creator: true, destination: "Cambodia" };
  assertEquals(tripEmail(2, amber).subject, "Amy, nobody remembers a summer at home");
  for (const n of [1, 2, 3, 4]) {
    const m = tripEmail(n, amber);
    assert(!/\buni\b|lecture|revision|Exams|students/i.test(m.subject + m.text), `${n}: ${m.text}`);
  }
  assert(tripEmail(3, amber).text.includes("When you book your spot on Amber's Cambodia trip") && tripEmail(3, amber).text.includes("whoever brings the most mates on the trip goes free."));
  // No first name: still reads right. A name can't break the page.
  assertEquals(tripEmail(1, { ...input, firstName: null }).subject, "The summer you'll still talk about");
  assert(tripEmail(1, { ...input, firstName: "<b>Jo</b>" }).html.includes("&lt;b&gt;Jo&lt;/b&gt;"));
});

Deno.test("the first goes 4 to 5 days after the info pack, then one every 4 to 5 days, four in all", async () => {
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

  // Nothing more for Amy the next day; her next one comes 4 to 5 days on.
  await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date(NOW.getTime() + DAY), send });
  assertEquals(sent.length, 1);
  let t = NOW.getTime();
  for (let step = 2; step <= 4; step++) {
    t += gapFor(amy.id) + 60_000;
    await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date(t), send });
    assertEquals(amy.trip_emails_sent, step);
  }
  const amys = sent.filter((m) => m.to === "amy@example.com").map((m) => m.subject);
  assertEquals(amys, ["Amy, the summer you'll still talk about", "Amy, nobody remembers revision week", "Amy, who are you taking?", "Amy, last one from me on this"]);
  await sendTripEmails(s, { site: "https://x", limit: 10, now: new Date(t + 10 * DAY), send });
  assertEquals(sent.filter((m) => m.to === "amy@example.com").length, 4);
  assert(gapFor("a") >= 4 * DAY && gapFor("a") < 5 * DAY);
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
