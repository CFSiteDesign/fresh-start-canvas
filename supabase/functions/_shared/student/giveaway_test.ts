// deno test supabase/functions/_shared/student/
import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";

import { cleanShareCode, shareCode, SHARE_CODE_PATTERN } from "./codes.ts";
import { drawMonth, endOfMonth, termDrawDate, termFor, weekStart } from "./dates.ts";
import { pickWinner } from "./draw.ts";
import { ENTRIES_PER_IP_PER_HOUR, OWN_DRAW_AT, addInstagram, christmasTrip, claimStory, enter, entriesInDraw, entryValue, mePage, nextDraws, proveDraw, redraw, referralValue, runDraw, tally, ukMobile, uniPage, type Entry } from "./giveaway.ts";
import { ambassadorWinnerMessage, deskEntrant, voidEntry, welcomeMessage, welcomeTripFor, winnerMessage } from "./desk.ts";
import { MemoryStore, blankTrip, emptyData } from "./memory.ts";
import { seedDemo } from "./seed.ts";

function freshStore() {
  const data = emptyData();
  data.unis.push({ id: "u1", name: "University of Exeter", short_name: "Exeter", slug: "exeter", giveaway_live: true, ...blankTrip() });
  data.unis.push({ id: "u2", name: "University of Bristol", short_name: null, slug: "bristol", giveaway_live: false, ...blankTrip() });
  return new MemoryStore(data);
}

Deno.test("months and weeks run on the UK clock", () => {
  // 00:30 on 1 October in British Summer Time is still 30 September in UTC.
  assertEquals(drawMonth(new Date("2027-09-30T23:30:00Z")), "2027-10");
  // Nothing counts towards a draw before the first one (November 2026).
  assertEquals(drawMonth(new Date("2026-10-15T12:00:00Z")), "2026-11");
  assertEquals(drawMonth(new Date("2026-12-31T23:30:00Z")), "2026-12");
  assertEquals(endOfMonth("2026-10").toISOString(), "2026-10-31T23:59:59.999Z"); // clocks went back on 25 Oct
  assertEquals(endOfMonth("2026-09").toISOString(), "2026-09-30T22:59:59.999Z"); // still BST
  // Wednesday 7 Oct 2026: the week started Monday 5 Oct, 00:00 UK (23:00 UTC on the 4th).
  assertEquals(weekStart(new Date("2026-10-07T12:00:00Z")).toISOString(), "2026-10-04T23:00:00.000Z");
  // The autumn draw is the Christmas Trip Giveaway: it closes at the end of Christmas Eve and is drawn on Christmas Day.
  assertEquals(termFor(new Date("2026-12-24T23:59:00Z")).key, "2026-autumn");
  assertEquals(termFor(new Date("2026-12-25T00:00:01Z")).key, "2027-spring");
  assertEquals(termDrawDate("2026-autumn").toISOString(), "2026-12-25T12:00:00.000Z");
  assertEquals(termDrawDate("2027-spring").toISOString(), "2027-03-26T12:00:00.000Z");
});

Deno.test("share codes are pegged to the name", () => {
  const code = shareCode("Jack");
  assert(code.startsWith("JACK") && code.length === 7, code);
  assert(SHARE_CODE_PATTERN.test(code));
  assert(shareCode("Zoë-Ann").startsWith("ZOEANN"));
  assert(shareCode("李").startsWith("MATE"));
  assertEquals(cleanShareCode(code.toLowerCase()), code);
  assertEquals(cleanShareCode("nope!"), null);
});

Deno.test("UK mobiles in any common shape", () => {
  assertEquals(ukMobile("07700 900123"), "+447700900123");
  assertEquals(ukMobile("+44 7700-900-123"), "+447700900123");
  assertEquals(ukMobile("447700900123"), "+447700900123");
  assertEquals(ukMobile("020 7946 0000"), null);
});

Deno.test("entering counts straight away, and the mate's link pays +5", async () => {
  const store = freshStore();
  const jack = await enter(store, { slug: "exeter", instagram: "jack0001", first_name: "jack", whatsapp: "07700 900001" }, { ip: "1.1.1.1" });
  assert(jack.ok);
  const jackRow = (await store.entrantBy("token", jack.token!))!;
  assertEquals(jackRow.first_name, "Jack");
  assert(jackRow.referral_code?.startsWith("JACK"));

  const mia = await enter(store, { slug: "exeter", instagram: "mia0002", first_name: "Mia", whatsapp: "07700900002", ref: jackRow.referral_code!.toLowerCase(), src: "Library!" }, { ip: "2.2.2.2" });
  assert(mia.ok);
  const miaRow = (await store.entrantBy("token", mia.token!))!;
  assertEquals(miaRow.referred_by, jackRow.id);
  assertEquals(miaRow.source, "library");

  const t = tally(await store.liveEntries(jackRow.id));
  assertEquals(t.standing, entryValue("entered"));
  assertEquals(t.month.referral, referralValue());
  assertEquals(t.month.total, entryValue("entered") + referralValue());
  assertEquals(t.term.total, entryValue("entered") + referralValue());

  const page = await mePage(store, mia.token!);
  assertEquals(page.me?.firstName, "Mia");
  assertEquals(page.tally?.month.total, entryValue("entered"));
  const board = (await mePage(store, jack.token!)).board!;
  assertEquals(board[0], { name: "Jack", mates: 1, isMe: true });
});

Deno.test("one entry per number, nobody refers themselves, and bad input is caught", async () => {
  const store = freshStore();
  const a = await enter(store, { slug: "exeter", instagram: "ava0010", first_name: "Ava", whatsapp: "07700900010" });
  assert(a.ok);
  const again = await enter(store, { slug: "exeter", instagram: "ava0010", first_name: "Ava", whatsapp: "+447700900010" });
  assertEquals(again, { ok: false, already: true, slug: "exeter" });

  const code = (await store.entrantBy("token", a.token!))!.referral_code!;
  // A second number on your own link still works, but the same number never pays you.
  const self = await enter(store, { slug: "exeter", instagram: "ava0010", first_name: "Ava", whatsapp: "07700900010", ref: code });
  assert(!self.ok);

  assertEquals((await enter(store, { slug: "exeter", instagram: "x0011", first_name: "", whatsapp: "07700900011" })).ok, false);
  const badNumber = await enter(store, { slug: "exeter", instagram: "leo2345", first_name: "Leo", whatsapp: "12345" });
  assert(!badNumber.ok && "field" in badNumber && badNumber.field === "contact");
  assertEquals((await enter(store, { slug: "bristol", instagram: "leo0012", first_name: "Leo", whatsapp: "07700900012" })).ok, false);
});

Deno.test("a busy campus Wi-Fi gets 30 entries an hour per connection, localhost exempt", async () => {
  const store = freshStore();
  for (let i = 0; i < ENTRIES_PER_IP_PER_HOUR; i++) assert((await enter(store, { slug: "exeter", instagram: `sam${100 + i}`, first_name: "Sam", whatsapp: `07700900${100 + i}` }, { ip: "9.9.9.9" })).ok);
  const next = await enter(store, { slug: "exeter", instagram: "sam0199", first_name: "Sam", whatsapp: "07700900199" }, { ip: "9.9.9.9" });
  assert(!next.ok && "error" in next && next.error.includes("mobile data"));
  assert((await enter(store, { slug: "exeter", instagram: "sam0198", first_name: "Sam", whatsapp: "07700900198" }, { ip: "127.0.0.1" })).ok);
});

Deno.test("standing entries count everywhere, earned ones only in their period", () => {
  const e = (source: Entry["source"], count: number, draw_month: string, term: string): Entry => ({
    id: crypto.randomUUID(), entrant_id: "x", source, count, draw_month, term, referral_id: null, voided_at: null, created_at: "2026-10-01T00:00:00Z",
  });
  const rows = [e("entered", 1, "2026-09", "2026-autumn"), e("follow", 1, "2026-09", "2026-autumn"), e("referral", 5, "2026-09", "2026-autumn"), e("story", 3, "2026-10", "2026-autumn"), e("referral", 5, "2026-12", "2027-spring")];
  assertEquals(entriesInDraw(rows, "monthly", "2026-10"), 5);
  assertEquals(entriesInDraw(rows, "monthly", "2026-09"), 7);
  assertEquals(entriesInDraw(rows, "termly", "2026-autumn"), 10);
  assertEquals(entriesInDraw(rows, "termly", "2027-spring"), 7);
  rows[2]!.voided_at = "2026-10-02T00:00:00Z";
  assertEquals(entriesInDraw(rows, "termly", "2026-autumn"), 5);
});

Deno.test("Instagram: follow once, story once a week", async () => {
  const store = freshStore();
  const a = await enter(store, { slug: "exeter", instagram: "isla0020", first_name: "Isla", whatsapp: "07700900020" });
  const b = await enter(store, { slug: "exeter", instagram: "finn0021", first_name: "Finn", whatsapp: "07700900021" });
  assert(a.ok && b.ok);
  // Their handle comes with the entry now; they can still correct it, and tick the follow later.
  assert((await addInstagram(store, a.token!, "@Isla.Rose", true)).ok);
  assert((await addInstagram(store, a.token!, "isla.rose", true)).ok);
  assertEquals((await addInstagram(store, b.token!, "isla.rose", false)).ok, false);
  const monday = new Date("2026-10-05T09:00:00Z");
  assertEquals(await claimStory(store, a.token!, monday), { ok: true, result: "added" });
  assertEquals(await claimStory(store, a.token!, new Date("2026-10-09T09:00:00Z")), { ok: true, result: "already" });
  assertEquals(await claimStory(store, a.token!, new Date("2026-10-12T09:00:00Z")), { ok: true, result: "added" });
  const id = (await store.entrantBy("token", a.token!))!.id;
  const live = await store.liveEntries(id);
  assertEquals(live.filter((x) => x.source === "follow").length, 1);
  assertEquals(live.filter((x) => x.source === "story").length, 2);
});

Deno.test("the draw is weighted, provable and redrawable", async () => {
  const snapshot = [{ id: "a", name: "A", entries: 1 }, { id: "b", name: "B", entries: 99 }];
  let bWins = 0;
  for (let i = 0; i < 200; i++) if ((await pickWinner(snapshot, `seed-${i}`))?.id === "b") bWins++;
  assert(bWins > 180, `B should win almost always, won ${bWins}/200`);
  assertEquals((await pickWinner(snapshot, "fixed"))?.id, (await pickWinner(snapshot, "fixed"))?.id);

  const store = new MemoryStore(await seedDemo(new Date("2026-11-07T12:00:00Z")));
  const month = "2026-11";
  const first = await runDraw(store, "monthly", month, "uni-exeter");
  assert(first.ok);
  assert(await proveDraw(first.draw));
  assert(first.draw.snapshot.every((r) => r.entries > 0));
  assertEquals((await runDraw(store, "monthly", month, "uni-exeter")).ok, false);

  const second = await redraw(store, first.draw.id, "No reply on WhatsApp");
  assert(second.ok);
  assertNotEquals(second.draw.winner_id, first.draw.winner_id);
  assert(!second.draw.snapshot.some((r) => r.id === first.draw.winner_id));
  assertEquals((await store.drawById(first.draw.id))?.status, "voided");
});

Deno.test("a uni unlocks its own monthly winner at 10 sign-ups, and nobody wins twice in a month", async () => {
  const store = freshStore();
  const month = drawMonth();
  const sign = (i: number) => enter(store, { slug: "exeter", instagram: `exe${1000 + i}`, first_name: "ABCDEFGHIJ"[i]! + "mma", whatsapp: `07700901${String(100 + i).slice(-3)}` });
  for (let i = 0; i < OWN_DRAW_AT - 1; i++) assert((await sign(i)).ok);
  const page = await uniPage(store, "exeter");
  assertEquals(page.unlock, { month, monthName: page.unlock!.monthName, signups: 9, needed: 10, left: 1, unlocked: false });
  const blocked = await runDraw(store, "monthly", month, "u1");
  assert(!blocked.ok && blocked.error.includes("Exeter had 9 new sign-ups"), JSON.stringify(blocked));
  // The shared draw always runs.
  const shared = await runDraw(store, "monthly", month, null);
  assert(shared.ok);
  assert((await sign(9)).ok);
  assertEquals((await uniPage(store, "exeter")).unlock?.unlocked, true);
  const own = await runDraw(store, "monthly", month, "u1");
  assert(own.ok);
  assert(!own.draw.snapshot.some((r) => r.id === shared.draw.winner_id), "the shared winner sits out the uni's own draw");
  // The termly draw has no bar.
  assert((await runDraw(store, "termly", termFor().key, "u1")).ok);
});

Deno.test("voiding a mate takes the +5 with it", async () => {
  const store = freshStore();
  const jack = await enter(store, { slug: "exeter", instagram: "jack0030", first_name: "Jack", whatsapp: "07700900030" });
  assert(jack.ok);
  const code = (await store.entrantBy("token", jack.token!))!.referral_code!;
  assert((await enter(store, { slug: "exeter", instagram: "max0031", first_name: "Max", whatsapp: "07700900031", ref: code })).ok);
  const jackId = (await store.entrantBy("token", jack.token!))!.id;
  const detail = await deskEntrant(store, jackId);
  assertEquals(detail.mates?.length, 1);
  const referralEntry = detail.ledger!.find((x) => x.source === "referral")!;
  assert((await voidEntry(store, referralEntry.id)).ok);
  assertEquals(tally(await store.liveEntries(jackId)).month.total, entryValue("entered"));
  assertEquals((await store.referralById(detail.mates![0]!.referralId))?.status, "voided");
});

Deno.test("the welcome names the Christmas Trip Giveaway while it's open, and the term's free trip otherwise", () => {
  const links = { me: "m", share: "s" };
  const xmas = welcomeMessage({ firstName: "Jack" }, links, "Ewan", new Date("2026-12-11T12:00:00Z"));
  assert(xmas.includes("and the Christmas Trip Giveaway, a free trip of your choice, drawn on Christmas Day 🎁"), xmas);
  assert(!/you and a mate.*Christmas|trip for two/i.test(xmas));
  const before = welcomeMessage({ firstName: "Jack" }, links, "Ewan", new Date("2026-12-01T12:00:00Z"));
  assert(before.includes("and a free trip this term.") && !before.includes("Christmas"), before);
  const after = welcomeMessage({ firstName: "Jack" }, links, "Ewan", new Date("2026-12-25T12:00:00Z"));
  assert(after.includes("and a free trip this term."), after);
});

Deno.test("the welcome WhatsApp carries both links", () => {
  const msg = welcomeMessage({ firstName: "Jack" }, { me: "https://x/win/exeter/me?t=abc", share: "https://x/win/exeter?r=JACK7F2" });
  assert(msg.startsWith("Hi Jack!"));
  assert(msg.includes("https://x/win/exeter/me?t=abc") && msg.includes("?r=JACK7F2"));
  assert(!msg.includes("—"));
});

Deno.test("the welcome carries the uni's own trip and its day-by-day plan, once the trip's on sale", () => {
  const uni = { id: "u9", name: "University of Liverpool", short_name: "Liverpool", slug: "liverpool", giveaway_live: true, trip_ambassador_id: null, trip_live: true, flights_included: false };
  const live = { ...uni, ...blankTrip(), trip_live: true, destination: "Indonesia", route: "Uluwatu, Nusa Lembongan, Gili Trawangan, Kuta Lombok", trip_days: 12, departure_date: "2027-06-26", price_pence: 39500 };
  const trip = welcomeTripFor(live, "https://x");
  assertEquals(trip, { short: "Liverpool", creator: false, destination: "Indonesia", days: 12, route: ["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"], url: "https://x/trip/liverpool", plan: "https://x/plans/liverpool.pdf" });
  const msg = welcomeMessage({ firstName: "Eva" }, { me: "https://x/win/liverpool/me?t=abc", share: "https://x/win/liverpool?r=EVA1" }, "Ewan", new Date("2026-11-04T12:00:00Z"), "whatsapp", trip);
  assert(msg.includes("Liverpool's uni trip is on sale too: 12 days in Indonesia, and £50 holds your spot: https://x/trip/liverpool"));
  assert(msg.includes("Everything you'll get up to, day by day: https://x/plans/liverpool.pdf"));
  assert(msg.endsWith("Reply STOP any time."));
  assert(!msg.includes("—"));
  // No trip lines until it's on sale; no plan once the price on it is out of date; never a private-sale trip.
  assertEquals(welcomeTripFor({ ...live, trip_live: false }, "https://x"), null);
  assertEquals(welcomeTripFor({ ...live, price_pence: 41000 }, "https://x")?.plan, null);
  assertEquals(welcomeTripFor({ ...live, slug: "queens", destination: "Thailand", route: "Bangkok, Chiang Mai, Pai", trip_days: 11, price_pence: 40000 }, "https://x"), null);
  assert(!welcomeMessage({ firstName: "Eva" }, { me: "m", share: "s" }).includes("uni trip"));
});

Deno.test("sign-up: stamped with the uni from the link, +1 now, +5 to the mate who sent them; follow and story come later", async () => {
  const store = freshStore();
  store.data.unis.push({ id: "u3", name: "Loughborough University", short_name: "Loughborough", slug: "loughborough", giveaway_live: true, ...blankTrip() });
  const jack = await enter(store, { slug: "exeter", instagram: "jack0201", first_name: "Jack", whatsapp: "07700900201" });
  assert(jack.ok);
  const jackRow = (await store.entrantBy("token", jack.token!))!;
  assertEquals(jackRow.university_id, "u1");
  // A mate on Jack's link at another uni belongs to their own uni; Jack (Exeter) still gets the +5.
  const mia = await enter(store, { slug: "loughborough", instagram: "mia0202", first_name: "Mia", whatsapp: "07700900202", ref: jackRow.referral_code });
  assert(mia.ok);
  const miaRow = (await store.entrantBy("token", mia.token!))!;
  assertEquals(miaRow.university_id, "u3");
  const sources = (rows: { source: string; count: number }[]) => rows.map((r) => `${r.source}+${r.count}`).sort();
  assertEquals(sources(await store.liveEntries(miaRow.id)), [`entered+${entryValue("entered")}`]);
  assertEquals(sources(await store.liveEntries(jackRow.id)), [`entered+${entryValue("entered")}`, `referral+${referralValue()}`]);
  // Follow and story are added from their entries page, never at sign-up.
  assert((await addInstagram(store, mia.token!, "mia.travels", true)).ok);
  assert((await claimStory(store, mia.token!)).ok);
  assertEquals(sources(await store.liveEntries(miaRow.id)), [`entered+${entryValue("entered")}`, `follow+${entryValue("follow")}`, `story+${entryValue("story")}`]);
});

Deno.test("the follow tick at sign-up: +1 straight away, with their handle", async () => {
  const store = freshStore();
  const noHandle = await enter(store, { slug: "exeter", first_name: "Ruby", whatsapp: "07700900301", follows: true });
  assert(!noHandle.ok && "field" in noHandle && noHandle.field === "instagram");
  const ruby = await enter(store, { slug: "exeter", first_name: "Ruby", whatsapp: "07700900301", follows: true, instagram: "@Ruby.Rose" });
  assert(ruby.ok);
  const row = (await store.entrantBy("token", ruby.token!))!;
  assertEquals(row.instagram_handle, "ruby.rose");
  assertEquals(row.declared_follow, true);
  assertEquals(tally(await store.liveEntries(row.id)).standing, entryValue("entered") + entryValue("follow"));
  // Ticking again later never doubles it.
  assert((await addInstagram(store, ruby.token!, "ruby.rose", true)).ok);
  assertEquals(tally(await store.liveEntries(row.id)).follow, entryValue("follow"));
  // Someone else can't enter again with the same account: one entry per Instagram.
  const copy = await enter(store, { slug: "exeter", first_name: "Max", whatsapp: "07700900302", follows: true, instagram: "ruby.rose" });
  assertEquals(copy, { ok: false, already: true, slug: "exeter" });
  // Not ticked: no follow entry, but their handle is still kept.
  const leo = await enter(store, { slug: "exeter", first_name: "Leo", whatsapp: "07700900303", instagram: "leo" });
  assert(leo.ok);
  const leoRow = (await store.entrantBy("token", leo.token!))!;
  assertEquals([leoRow.instagram_handle, leoRow.declared_follow], ["leo", false]);
  assertEquals(tally(await store.liveEntries(leoRow.id)).standing, entryValue("entered"));
});

Deno.test("an email works instead of a number, and numbers from anywhere are fine", async () => {
  const store = freshStore();
  const noContact = await enter(store, { slug: "exeter", first_name: "Nia", instagram: "nia.k" });
  assert(!noContact.ok && "field" in noContact && noContact.field === "contact");
  const nia = await enter(store, { slug: "exeter", first_name: "Nia", instagram: "nia.k", contact: "Nia.K@Exeter.ac.uk" });
  assert(nia.ok);
  const row = (await store.entrantBy("token", nia.token!))!;
  assertEquals([row.whatsapp, row.email_normalised, row.whatsapp_consent], [null, "nia.k@exeter.ac.uk", false]);
  // The same inbox again is the same person.
  assertEquals(await enter(store, { slug: "exeter", first_name: "Nia", instagram: "nia.second", contact: "nia.k@exeter.ac.uk" }), { ok: false, already: true, slug: "exeter" });
  // A Spanish number with its country code is fine; a foreign number without one isn't.
  const sofia = await enter(store, { slug: "exeter", first_name: "Sofia", instagram: "sofia.es", contact: "+34 612 345 678" });
  assert(sofia.ok);
  assertEquals((await store.entrantBy("token", sofia.token!))!.whatsapp, "+34612345678");
  const noCode = await enter(store, { slug: "exeter", first_name: "Lucia", instagram: "lucia.es", contact: "612 345 678" });
  assert(!noCode.ok && "field" in noCode && noCode.field === "contact");
  // Throwaway inboxes are refused.
  const temp = await enter(store, { slug: "exeter", first_name: "Tom", instagram: "tom.t", contact: "tom@mailinator.com" });
  assert(!temp.ok && "field" in temp && temp.field === "contact");
});

Deno.test("an old sign-up page still works while the new one rolls out", async () => {
  const store = freshStore();
  // The old page: first name and number only, Instagram only with the follow tick.
  const old = await enter(store, { slug: "exeter", first_name: "Olly", whatsapp: "07700900401" });
  assert(old.ok);
  assertEquals((await store.entrantBy("token", old.token!))!.instagram_handle, null);
  const oldTick = await enter(store, { slug: "exeter", first_name: "Pip", whatsapp: "07700900402", follows: true });
  assert(!oldTick.ok && "field" in oldTick && oldTick.field === "instagram");
  // The new page always sends the contact box, so Instagram is required.
  const fresh = await enter(store, { slug: "exeter", first_name: "Quin", contact: "07700900403", whatsapp: "07700900403" });
  assert(!fresh.ok && "field" in fresh && fresh.field === "instagram");
});

Deno.test("the giveaway function passes the new contact box through (email and number)", async () => {
  const { publicAction } = await import("./actions.ts");
  const store = freshStore();
  const ctx = { ip: "8.8.8.8" };
  // The new page, with an email: Instagram required, and the email is what reaches them.
  const noInsta = (await publicAction(store, "enter", { slug: "exeter", first_name: "Gia", contact: "gia@exeter.ac.uk" }, ctx)) as { ok: boolean; field?: string };
  assertEquals([noInsta.ok, noInsta.field], [false, "instagram"]);
  const gia = (await publicAction(store, "enter", { slug: "exeter", first_name: "Gia", instagram: "gia.x", contact: "gia@exeter.ac.uk" }, ctx)) as { ok: boolean; token: string };
  assert(gia.ok);
  assertEquals((await store.entrantBy("token", gia.token))!.email_normalised, "gia@exeter.ac.uk");
  // The new page, with a number: it sends the box and "whatsapp" too, and Instagram is still required.
  const num = (await publicAction(store, "enter", { slug: "exeter", first_name: "Rio", contact: "07700900501", whatsapp: "07700900501" }, ctx)) as { ok: boolean; field?: string };
  assertEquals([num.ok, num.field], [false, "instagram"]);
  // The old page: number on its own, no Instagram, still fine.
  const old = (await publicAction(store, "enter", { slug: "exeter", first_name: "Sid", whatsapp: "07700900502" }, ctx)) as { ok: boolean };
  assert(old.ok);
});

Deno.test("the current page: WhatsApp and email both required, Instagram optional", async () => {
  const store = freshStore();
  const noNumber = await enter(store, { slug: "exeter", first_name: "Ana", whatsapp: "", email: "ana@exeter.ac.uk" });
  assert(!noNumber.ok && "field" in noNumber && noNumber.field === "whatsapp");
  const noEmail = await enter(store, { slug: "exeter", first_name: "Ana", whatsapp: "07700900601", email: "" });
  assert(!noEmail.ok && "field" in noEmail && noEmail.field === "email");
  const badEmail = await enter(store, { slug: "exeter", first_name: "Ana", whatsapp: "07700900601", email: "nope" });
  assert(!badEmail.ok && "field" in badEmail && badEmail.field === "email");

  // No Instagram is fine, and both details are kept.
  const ana = await enter(store, { slug: "exeter", first_name: "Ana", whatsapp: "07700900601", email: "ana@exeter.ac.uk" });
  assert(ana.ok);
  const row = (await store.entrantBy("token", ana.token!))!;
  assertEquals([row.whatsapp, row.email_normalised, row.instagram_handle, row.declared_follow], ["+447700900601", "ana@exeter.ac.uk", null, false]);

  // The follow tick still needs a handle to check against.
  const tick = await enter(store, { slug: "exeter", first_name: "Bo", whatsapp: "07700900602", email: "bo@exeter.ac.uk", follows: true });
  assert(!tick.ok && "field" in tick && tick.field === "instagram");
  const bo = await enter(store, { slug: "exeter", first_name: "Bo", instagram: "bo.x", whatsapp: "07700900602", email: "bo@exeter.ac.uk", follows: true });
  assert(bo.ok);
  assertEquals((await store.entrantBy("token", bo.token!))!.instagram_handle, "bo.x");
});

Deno.test("the current page: one entry per number and per email", async () => {
  const store = freshStore();
  const first = await enter(store, { slug: "exeter", first_name: "Cy", whatsapp: "07700900611", email: "cy@exeter.ac.uk" });
  assert(first.ok);
  const sameNumber = await enter(store, { slug: "exeter", first_name: "Cy", whatsapp: "07700900611", email: "other@exeter.ac.uk" });
  assert(!sameNumber.ok && "already" in sameNumber);
  const sameEmail = await enter(store, { slug: "exeter", first_name: "Cy", whatsapp: "07700900612", email: "cy@exeter.ac.uk" });
  assert(!sameEmail.ok && "already" in sameEmail);
  // The phone that holds the entry gets its own link back.
  const mine = await enter(store, { slug: "exeter", first_name: "Cy", whatsapp: "07700900612", email: "cy@exeter.ac.uk", token: first.token });
  assert(mine.ok && mine.token === first.token);
});

Deno.test("the giveaway function passes WhatsApp and email through from the current page", async () => {
  const { publicAction } = await import("./actions.ts");
  const store = freshStore();
  const dee = (await publicAction(store, "enter", { slug: "exeter", first_name: "Dee", whatsapp: "07700900621", email: "dee@exeter.ac.uk" }, { ip: "9.9.9.9" })) as { ok: boolean; token: string };
  assert(dee.ok);
  const row = (await store.entrantBy("token", dee.token))!;
  assertEquals([row.whatsapp, row.email], ["+447700900621", "dee@exeter.ac.uk"]);
});

Deno.test("launch week doubles every entry, and from 8 November they're back to normal", async () => {
  const week = new Date("2026-11-03T12:00:00Z");
  const after = new Date("2026-11-08T12:00:00Z");
  assertEquals([entryValue("entered", week), entryValue("follow", week), entryValue("referral", week), entryValue("story", week)], [2, 2, 10, 6]);
  assertEquals([entryValue("entered", after), entryValue("follow", after), entryValue("referral", after), entryValue("story", after)], [1, 1, 5, 3]);
  // The last minute of launch week on the UK clock still counts double.
  assertEquals(entryValue("entered", new Date("2026-11-07T23:59:00Z")), 2);

  const store = freshStore();
  const eve = await enter(store, { slug: "exeter", first_name: "Eve", instagram: "eve.x", whatsapp: "07700900631", email: "eve@exeter.ac.uk", follows: true }, { now: week });
  assert(eve.ok);
  const eveRow = (await store.entrantBy("token", eve.token!))!;
  const mate = await enter(store, { slug: "exeter", first_name: "Mo", whatsapp: "07700900632", email: "mo@exeter.ac.uk", ref: eveRow.referral_code }, { now: week });
  assert(mate.ok);
  assertEquals(await claimStory(store, eve.token!, week), { ok: true, result: "added" });
  assertEquals((await store.liveEntries(eveRow.id)).map((e) => `${e.source}+${e.count}`).sort(), ["entered+2", "follow+2", "referral+10", "story+6"]);

  const late = await enter(store, { slug: "exeter", first_name: "Lee", whatsapp: "07700900633", email: "lee@exeter.ac.uk", follows: false }, { now: after });
  assert(late.ok);
  const lateRow = (await store.entrantBy("token", late.token!))!;
  assertEquals((await store.liveEntries(lateRow.id)).map((e) => `${e.source}+${e.count}`), ["entered+1"]);
});

Deno.test("the welcome email goes once, the moment someone signs up, with their links, their uni's trip and their ambassador", async () => {
  const { sendWelcomeEmail, welcomeEmail } = await import("./welcome-email.ts");
  const store = freshStore();
  store.data.unis.push({ id: "u7", name: "University of Liverpool", short_name: "Liverpool", slug: "liverpool", giveaway_live: true, ...blankTrip(), trip_ambassador_id: "a1", trip_live: true, destination: "Indonesia", route: "Uluwatu,Nusa Lembongan,Gili Trawangan,Kuta Lombok", trip_days: 12, departure_date: "2027-06-26", price_pence: 39500 } as never);
  store.data.advisors.push({ id: "a1", name: "Eva Kruger", university_id: "u7", status: "active", ig_username: "evakrugerxx" });
  const r = await enter(store, { slug: "liverpool", first_name: "Laura", whatsapp: "07700900111", email: "laura@example.com" });
  assert(r.ok && r.token);
  const sent: { to: string; subject: string; html: string; text: string }[] = [];
  const send = async (m: (typeof sent)[number]) => (sent.push(m), { sent: true });
  assertEquals((await sendWelcomeEmail(store, r.token!, "https://x", send)).sent, true);
  assertEquals((await sendWelcomeEmail(store, r.token!, "https://x", send)).reason, "already sent");
  assertEquals(sent.length, 1);
  const m = sent[0]!;
  assertEquals(m.to, "laura@example.com");
  assertEquals(m.subject, "You're in, Laura! 🐒");
  for (const s of [m.html, m.text]) {
    assert(s.includes("https://x/win/liverpool/me?t="), "their entries link");
    assert(s.includes("https://x/win/liverpool?r="), "their share link");
    assert(s.includes("https://x/trip/liverpool"), "the trip");
    assert(s.includes("https://x/plans/liverpool.pdf"), "the plan");
    assert(s.includes("evakrugerxx") && s.includes("Eva"), "the ambassador");
    if (s === m.html) assert(s.includes("https://x/email/indonesia.jpg"), "the trip's photo strip");
    assert(!s.includes("—"));
  }
  for (const f of ["indonesia", "cambodia"]) assert((await Deno.stat(new URL(`../../../../public/email/${f}.jpg`, import.meta.url))).size > 0);
  // A private-sale trip stays out, and a name can't break the page.
  const thai = welcomeEmail({ firstName: "<b>Jo</b>", uni: "Queen's Belfast", me: "m", share: "s", site: "https://x", trip: null, ambassador: { name: "Emma", instagram: null }, now: new Date("2026-11-04T12:00:00Z") });
  assert(!thai.html.includes("<b>Jo</b>") && thai.html.includes("&lt;b&gt;Jo&lt;/b&gt;"));
  assert(!/uni trip|Thailand/.test(thai.text));
});

Deno.test("the welcome email goes through Gmail as a proper email: from Ewan, an emoji-safe subject, text and the designed version", async () => {
  const { mimeMessage } = await import("./welcome-email.ts");
  const raw = mimeMessage({ from: "Ewan at Mad Monkey <ewan@madmonkeyhostels.com>", replyTo: "ewan@madmonkeyhostels.com", to: "laura@example.com", subject: "You're in, Laura! 🐒", text: "Hi Laura! £50 holds your spot", html: "<p>Hi Laura! £50</p>" }, "B1");
  assert(raw.startsWith("From: Ewan at Mad Monkey <ewan@madmonkeyhostels.com>\r\nTo: laura@example.com\r\nReply-To: ewan@madmonkeyhostels.com"));
  const subject = raw.match(/Subject: =\?UTF-8\?B\?(.+)\?=/)![1]!;
  assertEquals(new TextDecoder().decode(Uint8Array.from(atob(subject), (c) => c.charCodeAt(0))), "You're in, Laura! 🐒");
  assert(raw.includes('Content-Type: multipart/alternative; boundary="B1"'));
  assert(raw.includes("Content-Type: text/plain; charset=UTF-8") && raw.includes("Content-Type: text/html; charset=UTF-8"));
  assert(raw.trimEnd().endsWith("--B1--"));
  const parts = raw.split("--B1").slice(1, 3).map((p) => p.split("\r\n\r\n")[1]!.replace(/\r\n/g, "").trim());
  const decode = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)));
  assertEquals(decode(parts[0]!), "Hi Laura! £50 holds your spot");
  assertEquals(decode(parts[1]!), "<p>Hi Laura! £50</p>");
});

Deno.test("the winner's WhatsApp asks to share their name, and the ambassador gets the name and what to post", () => {
  const prize = "7 free nights at Mad Monkey, for you and a mate";
  const toWinner = winnerMessage({ name: "Sophie Clark", instagram: "soph.c", uniSlug: "exeter" }, prize);
  assert(toWinner.startsWith("Hi Sophie, it's Ewan from Mad Monkey."));
  assert(toWinner.includes("share your first name and uni"));
  assert(toWinner.includes("To claim it and book your stay, email CS@madmonkeyhostels.com and mention STUDENT AMBASSADOR WIN."), toWinner);
  assert(winnerMessage({ name: "Max", instagram: null, uniSlug: "ambers-crew" }, prize).includes("share your first name?"));
  const toAmb = ambassadorWinnerMessage(
    { kind: "monthly", period: "2026-11", prize },
    { name: "Sophie Clark", instagram: "soph.c", uni: "Exeter", uniSlug: "exeter" },
    "https://x/win/exeter",
  );
  assert(toAmb.startsWith("Hey! 🎉 Exeter's November winner is Sophie (@soph.c). They've won 7 free nights at Mad Monkey, for them and a mate."), toAmb);
  assert(toAmb.includes("already in December's draw") && toAmb.endsWith("https://x/win/exeter"));
  assert(!/Clark|—/.test(toAmb));
  const crew = ambassadorWinnerMessage({ kind: "monthly", period: "2026-12", prize: "7 free nights at Mad Monkey" }, { name: "Max", instagram: null, uni: "Amber's Crew", uniSlug: "ambers-crew" }, "l");
  assert(crew.startsWith("Hey! 🎉 Your crew's December winner is Max.") && crew.includes("January's draw") && !crew.includes("tagging"), crew);
});

Deno.test("the Christmas Trip Giveaway switches on at 00:00 UK on 3 December, closes at the end of Christmas Eve and is drawn on Christmas Day", () => {
  assertEquals(christmasTrip(new Date("2026-12-02T23:59:00Z")), null);
  const on = christmasTrip(new Date("2026-12-03T00:00:00Z"))!;
  assertEquals(on.name, "The Christmas Trip Giveaway");
  assertEquals(on.drawn, "Christmas Day");
  assertEquals(on.drawnShort, "Christmas Day");
  assertEquals(on.drawnDate, "Friday 25 December");
  assertEquals(on.closes, "Christmas Eve");
  assertEquals(on.sleeps, 22);
  assertEquals(christmasTrip(new Date("2026-12-11T09:00:00Z"))!.sleeps, 14);
  assertEquals(christmasTrip(new Date("2026-12-24T23:59:00Z"))!.sleeps, 1);
  assertEquals(christmasTrip(new Date("2026-12-25T00:00:01Z")), null);
  // The prize tiles and the terms say the same day.
  assertEquals(nextDraws(new Date("2026-12-11T09:00:00Z")).termDate, "25 December 2026");
});
