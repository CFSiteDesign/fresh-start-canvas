// deno test --no-lock --allow-read supabase/functions/_shared/student/pack-email_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";

import { enter } from "./giveaway.ts";
import { MemoryStore, blankTrip, emptyData } from "./memory.ts";
import { packEmail, packHours, sendPackEmails, tripDates } from "./pack-email.ts";
import type { OutgoingEmail } from "./welcome-email.ts";

const NOW = new Date("2026-11-07T12:00:00Z");
const INDO = { trip_live: true, destination: "Indonesia", route: "Uluwatu,Nusa Lembongan,Gili Trawangan,Kuta Lombok", trip_days: 12, price_pence: 39500 };

function store() {
  const data = emptyData();
  data.unis.push({ id: "u7", name: "University of Liverpool", short_name: "Liverpool", slug: "liverpool", giveaway_live: true, ...blankTrip(), ...INDO, departure_date: "2027-06-12", return_date: "2027-06-24", trip_ambassador_id: "a1" } as never);
  data.unis.push({ id: "u9", name: "Queen's University Belfast", short_name: "Queen's Belfast", slug: "queens", giveaway_live: true, ...blankTrip(), trip_live: true, destination: "Thailand", route: "Bangkok,Chiang Mai,Pai", trip_days: 11, departure_date: "2027-06-26", price_pence: 40000 } as never);
  data.advisors.push({ id: "a1", name: "Eva Kruger", university_id: "u7", status: "active", ig_username: "evakrugerxx" });
  return new MemoryStore(data);
}

async function signUp(s: MemoryStore, slug: string, first: string, n: number, email: string | null, hoursAgo: number) {
  const r = await enter(s, { slug, first_name: first, whatsapp: `07700900${String(n).padStart(3, "0")}`, ...(email ? { email } : {}) });
  assert(r.ok && r.token, `${first} signed up`);
  const e = s.data.entrants.find((x) => x.token === r.token)!;
  e.entered_at = new Date(NOW.getTime() - hoursAgo * 3_600_000).toISOString();
  return e;
}

const outbox = () => {
  const sent: OutgoingEmail[] = [];
  return { sent, send: async (m: OutgoingEmail) => (sent.push(m), { sent: true }) };
};

Deno.test("trip dates read the way people say them", () => {
  assertEquals(tripDates("2027-06-12", "2027-06-24"), "12–24 June 2027");
  assertEquals(tripDates("2027-06-26", "2027-07-08"), "26 June to 8 July 2027");
  assertEquals(tripDates("2027-06-26", null), "from 26 June 2027");
});

Deno.test("the pack email: the PDF, the live dates and price, today's weekly price, a button to book and their ambassador", async () => {
  const s = store();
  await signUp(s, "liverpool", "Laura", 1, "laura@example.com", 30);
  const { sent, send } = outbox();
  const r = await sendPackEmails(s, { site: "https://x", limit: 5, now: NOW, send });
  assertEquals(r.map((x) => x.sent), [true]);
  const m = sent[0]!;
  assertEquals(m.to, "laura@example.com");
  assertEquals(m.subject, "Liverpool's Indonesia trip, all in one place 🌴");
  for (const t of [m.html, m.text]) {
    assert(t.includes("https://x/packs/liverpool.pdf"), "the pack");
    assert(t.includes("12–24 June 2027"), "the dates");
    assert(t.includes("£395 all in") && t.includes("£50 holds your spot"), "the price");
    assert(/£\d+\.\d\d a week if you book now/.test(t), "today's weekly price");
    assert(t.includes("https://x/trip/liverpool?src=pack-email"), "book");
    assert(t.includes("evakrugerxx") && t.includes("Eva"), "the ambassador");
    assert(t.includes("https://x/win/liverpool/me?t="), "their entries");
    assert(!t.includes("—"));
  }
  assert(m.html.includes("https://x/email/indonesia.jpg"));
  assert(s.data.entrants[0]!.pack_emailed_at);
});

Deno.test("it goes once, a day after signing up, oldest first, a few at a time, and never to a uni without a pack", async () => {
  const s = store();
  const old = await signUp(s, "liverpool", "Amy", 1, "amy@example.com", 72);
  const mid = await signUp(s, "liverpool", "Ben", 2, "ben@example.com", 48);
  await signUp(s, "liverpool", "Cat", 3, "cat@example.com", 30);
  const fresh = await signUp(s, "liverpool", "Dan", 4, "dan@example.com", 2);
  await signUp(s, "liverpool", "Eve", 5, null, 50);
  const thai = await signUp(s, "queens", "Fin", 6, "fin@example.com", 50);
  const { sent, send } = outbox();

  await sendPackEmails(s, { site: "https://x", limit: 2, now: NOW, send });
  assertEquals(sent.map((m) => m.to), ["amy@example.com", "ben@example.com"]);
  assert(old.pack_emailed_at && mid.pack_emailed_at);

  await sendPackEmails(s, { site: "https://x", limit: 2, now: NOW, send });
  assertEquals(sent.map((m) => m.to), ["amy@example.com", "ben@example.com", "cat@example.com"]);
  // Signed up 2 hours ago: tomorrow. No email: never. Thailand: private sale, no pack.
  assert(!fresh.pack_emailed_at && !thai.pack_emailed_at);
  assertEquals((await sendPackEmails(s, { site: "https://x", limit: 2, now: new Date(NOW.getTime() + 20 * 3_600_000), send })).map((r) => r.sent), [true]);
  assertEquals(sent.at(-1)!.to, "dan@example.com");
});

Deno.test("a failed send stops the run and is tried again, and anyone who's booked is left out", async () => {
  const s = store();
  const a = await signUp(s, "liverpool", "Amy", 1, "amy@example.com", 72);
  const b = await signUp(s, "liverpool", "Ben", 2, "ben@example.com", 48);
  s.data.bookings.push({ id: "b1", entrant_id: a.id, university_id: "u7", status: "active" } as never);
  let tries = 0;
  const failing = async () => (tries++, { sent: false, reason: "Gmail said 429" });
  const r = await sendPackEmails(s, { site: "https://x", limit: 5, now: NOW, send: failing });
  assertEquals(r.map((x) => [x.sent, x.reason]), [[false, "already booked"], [false, "Gmail said 429"]]);
  assertEquals(tries, 1);
  assert(!b.pack_emailed_at, "Ben's goes next time");
  const { sent, send } = outbox();
  await sendPackEmails(s, { site: "https://x", limit: 5, now: NOW, send });
  assertEquals(sent.map((m) => m.to), ["ben@example.com"]);
});

Deno.test("only in UK daytime", () => {
  assertEquals(packHours(new Date("2026-11-07T08:30:00Z")), false);
  assertEquals(packHours(new Date("2026-11-07T09:00:00Z")), true);
  assertEquals(packHours(new Date("2026-11-07T20:59:00Z")), true);
  assertEquals(packHours(new Date("2026-11-07T21:00:00Z")), false);
  // British Summer Time: 9am in the UK is 8am UTC.
  assertEquals(packHours(new Date("2027-06-01T08:00:00Z")), true);
});

Deno.test("a name can't break the page", () => {
  const m = packEmail({
    firstName: "<b>Jo</b>",
    uni: "Exeter",
    site: "https://x",
    me: "m",
    trip: { destination: "Cambodia", days: 14, route: ["Phnom Penh"], when: "17 June to 1 July 2027", price: "£365", weekly: "£11.67 a week", url: "u", pack: "p" },
    ambassador: null,
  });
  assert(!m.html.includes("<b>Jo</b>") && m.html.includes("&lt;b&gt;Jo&lt;/b&gt;"));
  assert(!m.text.includes("Questions?"));
});
