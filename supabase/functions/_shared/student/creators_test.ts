// deno test --no-lock --allow-read supabase/functions/_shared/student/creators_test.ts
// A creator's own giveaway and trip (Amber: not at a uni), and every new giveaway's double first week.
import { assert, assertEquals } from "jsr:@std/assert@1";

import { creatorFor } from "./creators.ts";
import { doubleEntries, doubleWeek, doubleWeekEnd } from "./dates.ts";
import { deskUnis, updateUni, welcomeMessage, welcomeTripFor } from "./desk.ts";
import { claimStory, addInstagram, enter, entryValue, home, mePage, referralValue, standings, tally, uniPage } from "./giveaway.ts";
import { MemoryStore, blankTrip, emptyData } from "./memory.ts";
import { packEmail } from "./pack-email.ts";
import { tripHome, tripPage } from "./trip.ts";
import { welcomeEmail } from "./welcome-email.ts";

const CAMBODIA = { trip_live: true, destination: "Cambodia", route: "Phnom Penh,Siem Reap,Koh Rong,Koh Sdach", trip_days: 14, price_pence: 36500, departure_date: "2027-06-17", return_date: "2027-06-30", soft_cap: 20 };

function store() {
  const data = emptyData();
  data.unis.push({ id: "u1", name: "University of Exeter", short_name: "Exeter", slug: "exeter", giveaway_live: true, giveaway_opened_at: "2026-11-01T00:00:00Z", ...blankTrip(), ...CAMBODIA });
  data.unis.push({ id: "u2", name: "Amber's Crew", short_name: null, slug: "ambers-crew", giveaway_live: true, giveaway_opened_at: "2026-11-17T10:00:00Z", ...blankTrip(), ...CAMBODIA });
  data.unis.push({ id: "u3", name: "University of Nottingham", short_name: "Nottingham", slug: "nottingham", giveaway_live: false, ...blankTrip() });
  return new MemoryStore(data);
}

Deno.test("Amber's giveaway is hers: her name, not a uni, and left out of the uni picker, the league and the trip list", async () => {
  const s = store();
  assertEquals(creatorFor("ambers-crew"), { name: "Amber" });
  assertEquals(creatorFor("exeter"), null);
  const page = await uniPage(s, "ambers-crew");
  assertEquals(page.uni?.creator, "Amber");
  assertEquals((await uniPage(s, "exeter")).uni?.creator, null);
  assertEquals((await home(s)).unis.map((u) => u.slug), ["exeter"]);
  assertEquals((await standings(s)).rows.map((r) => r.slug), ["exeter"]);
  assertEquals((await tripHome(s)).boards.map((b) => b.slug), ["exeter"]);
  // Her trip page still works from her own link, with her name on it.
  assertEquals((await tripPage(s, "ambers-crew")).trip?.creator, "Amber");
});

Deno.test("Amber's sign-ups get emails about Amber's trip, never a uni", () => {
  const trip = welcomeTripFor({ ...emptyUni("ambers-crew") }, "https://x")!;
  assertEquals([trip.short, trip.creator], ["Amber", true]);
  const msg = welcomeMessage({ firstName: "Jo" }, { me: "m", share: "s" }, "Ewan", new Date("2026-12-01T12:00:00Z"), "whatsapp", trip);
  assert(msg.includes("Amber's Cambodia trip is on sale too: 14 days, and £50 holds your spot: https://x/trip/ambers-crew"), msg);
  const w = welcomeEmail({ firstName: "Jo", uni: "Amber", creator: true, me: "m", share: "s", site: "https://x", trip, ambassador: { name: "Amber", instagram: "ambergronbach" }, now: new Date("2026-12-01T12:00:00Z") });
  assert(w.text.includes("Questions? Just message Amber on Instagram, @ambergronbach."), w.text);
  assert(w.text.includes("entered the Mad Monkey giveaway with Amber."));
  assert(!/\buni\b|students|Amber's Crew/.test(w.text + w.html), w.text);
  const p = packEmail({
    firstName: "Jo",
    uni: "Amber",
    creator: true,
    site: "https://x",
    me: "m",
    trip: { destination: "Cambodia", days: 14, route: ["Phnom Penh"], when: "17 to 30 June 2027", price: "£365", weekly: "£11.67 a week", url: "u", pack: "p" },
    ambassador: { name: "Amber", instagram: "ambergronbach" },
  });
  assertEquals(p.subject, "Amber's Cambodia trip, all in one place 🌴");
  assert(p.text.includes("As well as the giveaway, Amber is taking a crew to Cambodia: 14 days, 17 to 30 June 2027."), p.text);
  assert(!/\buni\b|students/.test(p.text + p.html), p.text);
});

function emptyUni(slug: string) {
  return { id: "x", name: "Amber's Crew", short_name: null, slug, giveaway_live: true, ...blankTrip(), ...CAMBODIA };
}

Deno.test("a giveaway's double week: from the moment it opens to the end of the UK day a week later", () => {
  // Opened Monday 16 Nov 2026 at 17:40 UK (GMT): double until 23:59 on Monday 23 Nov.
  const opened = "2026-11-16T17:40:00Z";
  assertEquals(doubleWeekEnd(opened), "2026-11-23");
  assertEquals(doubleWeek(opened, new Date("2026-11-16T17:30:00Z")), null); // not open yet
  assertEquals(doubleWeek(opened, new Date("2026-11-17T09:00:00Z"))?.label, "Monday 23 November");
  assertEquals(doubleWeek(opened, new Date("2026-11-17T09:00:00Z"))?.daysLeft, 7);
  assertEquals(doubleWeek(opened, new Date("2026-11-23T23:30:00Z"))?.daysLeft, 1);
  assertEquals(doubleWeek(opened, new Date("2026-11-24T00:00:30Z")), null);
  // In summer the UK day runs an hour ahead: 23:30 UTC on the 8th is already the 9th.
  assertEquals(doubleWeekEnd("2027-06-01T23:30:00Z"), "2027-06-09");
  // Never opened: no double week. Launch week still doubles everyone.
  assertEquals(doubleWeek(null), null);
  assert(doubleEntries(new Date("2026-11-03T12:00:00Z"), null));
  assertEquals(entryValue("referral", new Date("2026-11-20T12:00:00Z"), opened), 10);
  assertEquals(referralValue(new Date("2026-11-25T12:00:00Z"), opened), 5);
  assertEquals(entryValue("story", new Date("2026-11-20T12:00:00Z")), 3);
});

Deno.test("entries made in a giveaway's double week count double, and only on that giveaway", async () => {
  const s = store();
  const now = new Date("2026-11-20T12:00:00Z");
  // Amber's opened on the 17th: double. Exeter's opened on 1 Nov: its week is long over.
  const jo = await enter(s, { slug: "ambers-crew", first_name: "Jo", whatsapp: "07700900101", email: "jo@example.com", follows: true, instagram: "jo.x" }, { now });
  const mia = await enter(s, { slug: "ambers-crew", first_name: "Mia", whatsapp: "07700900102", email: "mia@example.com", ref: s.data.entrants[0]!.referral_code }, { now });
  const ed = await enter(s, { slug: "exeter", first_name: "Ed", whatsapp: "07700900103", email: "ed@example.com" }, { now });
  assert(jo.ok && mia.ok && ed.ok);
  const joRow = s.data.entrants.find((e) => e.first_name === "Jo")!;
  const edRow = s.data.entrants.find((e) => e.first_name === "Ed")!;
  // Jo: 2 for getting in, 2 for the follow tick, 10 for Mia.
  assertEquals(tally(await s.liveEntries(joRow.id), "2026-11", "2026-autumn").month.total, 14);
  assertEquals(tally(await s.liveEntries(edRow.id), "2026-11", "2026-autumn").month.total, 1);
  // The story share is doubled too, while the week's on.
  assertEquals(await claimStory(s, joRow.token, now), { ok: true, result: "added" });
  assertEquals(tally(await s.liveEntries(joRow.id), "2026-11", "2026-autumn").month.total, 20);
  // After the week, back to normal.
  const later = new Date("2026-11-30T12:00:00Z");
  const miaRow = s.data.entrants.find((e) => e.first_name === "Mia")!;
  assertEquals(await addInstagram(s, miaRow.token, "mia.x", true, later), { ok: true });
  assertEquals((await s.liveEntries(miaRow.id)).find((e) => e.source === "follow")?.count, 1);
  // The page says so while it's on.
  const page = await mePage(s, joRow.token, now);
  assertEquals(page.uni?.doubleWeek?.label, "Tuesday 24 November");
});

Deno.test("the desk starts a giveaway's double week the first time it opens, not when it's reopened", async () => {
  const s = store();
  const monday = new Date("2026-11-16T17:40:00Z");
  assertEquals(await updateUni(s, "u3", { slug: "nottingham", live: true }, monday), { ok: true });
  assertEquals(s.data.unis.find((u) => u.id === "u3")!.giveaway_opened_at, monday.toISOString());
  assertEquals((await deskUnis(s, new Date("2026-11-18T12:00:00Z"))).find((u) => u.id === "u3")?.doubleUntil, "Monday 23 November");
  await updateUni(s, "u3", { live: false }, new Date("2026-11-18T12:00:00Z"));
  await updateUni(s, "u3", { live: true }, new Date("2026-11-25T12:00:00Z"));
  assertEquals(s.data.unis.find((u) => u.id === "u3")!.giveaway_opened_at, monday.toISOString());
  assertEquals((await deskUnis(s, new Date("2026-11-25T12:00:00Z"))).find((u) => u.id === "u3")?.doubleUntil, null);
});
