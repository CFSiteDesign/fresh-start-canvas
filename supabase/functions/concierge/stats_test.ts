// deno test --no-lock supabase/functions/concierge/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { bonusesView, bookingsView, giveawayView, leadsView, leagueView, myStats, sourceLabel, type LeagueRow } from "./stats.ts";

const row = (name: string, uni: string, score: number, mine = false): LeagueRow => ({ name, uni, mine, signups_month: score, signups_total: score + 3, mates: 1, deposits: 0, score });
const LEAGUE = [row("Kylie", "Bristol", 30), row("Izzy", "Leeds", 22), row("Charlie", "Exeter", 22, true), row("Poppy", "York", 9)];

Deno.test("the League: their place, a joint place, and who's just ahead", () => {
  const v = leagueView(LEAGUE);
  assertEquals(v.you?.place, "joint 2 of 4");
  assertEquals(v.you?.score, 22);
  // Other ambassadors are anonymous to an ambassador, as on the League tab: their numbers, never their name.
  assertEquals(v.next_one_up, { name: "Another ambassador", score: 30, points_behind: 8 });
  assertEquals(v.top_three.map((r) => r.name), ["Another ambassador", "Another ambassador", "Charlie"]);
  assert(!JSON.stringify(v).includes("Kylie") && !JSON.stringify(v).includes("Bristol"));
  const top = leagueView([row("Kylie", "Bristol", 30, true), row("Izzy", "Leeds", 22)]);
  assertEquals(top.you?.place, "1 of 2");
  assert(!("next_one_up" in top), "nobody is ahead of first place");
});

Deno.test("a team member testing at a uni sees that uni's row", () => {
  const v = leagueView(LEAGUE.map((r) => ({ ...r, mine: false })), "University of York");
  assertEquals(v.you?.place, "4 of 4");
});

Deno.test("giveaway: poster spots and stickers by name, top mate-bringers by first name", () => {
  const v = giveawayView({ total: 40, week: 6, mates: 9, booked: 2, sources: [{ source: "library", n: 12 }, { source: null, n: 20 }, { source: "sticker-monkey", n: 3 }], leaders: [{ name: "Sophie", mates: 4 }, { name: "Jack", mates: 1 }] });
  assertEquals(v.where_signups_came_from, ["Library poster: 12", "The plain giveaway link (shared in chats, posts or by mates): 20", "Sticker (monkey): 3"]);
  assertEquals(v.top_mate_bringers, ["Sophie: 4 mates", "Jack: 1 mate"]);
  assertEquals(sourceLabel("crew-card"), "Crew card");
});

Deno.test("bookings: counts by state (35% paid is payable) and when they're paid, never an amount", () => {
  const rows = [
    { status: "earned", paid_at: null, paid_pence: 5000, price_pence: 39500 },
    { status: "earned", paid_at: null, paid_pence: 14000, price_pence: 39500 },
    { status: "earned", paid_at: null },
    { status: "paid", paid_at: "2027-06-01T10:00:00Z" },
    { status: "voided", paid_at: null },
  ];
  const v = bookingsView(rows, "2027-06-26", new Date("2026-10-25T12:00:00Z"));
  assertEquals(v.bookings_earning, 4);
  assertEquals(v.by_state, {
    "on its way (paid once the student has paid 35% of their trip)": 2,
    "being paid (the student's past 35%, so it can't be refunded)": 1,
    "paid to them": 1,
    "refunded (no commission)": 1,
  });
  assert(v.when_paid.includes("35%") && v.when_paid.includes("27 May 2027"));
  assert(!JSON.stringify(v).includes("$"), "no dollar figure anywhere");
});

Deno.test("leads and questions: first names, statuses, and Ewan's answers", () => {
  const v = leadsView([
    { kind: "escalation", status: "answered", name: null, interested_in: null, question: "Can a 17 year old book?", answer: "Yes, if they're 18 by departure.", answered_at: "2026-10-23T09:00:00Z", created_at: "2026-10-22T09:00:00Z" },
    { kind: "lead", status: "new", name: "Amelia Jones", interested_in: "Vietnam", question: null, created_at: "2026-10-21T09:00:00Z" },
    { kind: "escalation", status: "new", name: null, interested_in: null, question: "Group of 12?", created_at: "2026-10-20T09:00:00Z" },
  ]);
  assertEquals(v.leads.total, 1);
  assertEquals(v.leads.latest, ["Amelia: Vietnam (new, 21 October 2026)"]);
  const [answered, waiting] = v.questions_to_ewan as { ewan_answered?: string; status?: string }[];
  assertEquals(answered!.ewan_answered, "Yes, if they're 18 by departure.");
  assertEquals(waiting!.status, "waiting for Ewan");
  assert(!JSON.stringify(v).includes("Jones"), "no surnames");
});

// A stand-in for the two database clients: each table and function answers, or fails, on its own.
function fakeDb(answers: Record<string, unknown>) {
  const query = (table: string) => {
    const q = {
      select: () => q,
      eq: () => q,
      in: () => q,
      not: () => q,
      order: () => q,
      limit: () => q,
      maybeSingle: () => Promise.resolve({ data: answers[`${table}.one`] ?? null, error: null }),
      then: (ok: (v: unknown) => unknown, bad: (e: unknown) => unknown) => {
        const a = answers[table];
        return Promise.resolve(a instanceof Error ? { data: null, error: a } : { data: a ?? [], error: null }).then(ok, bad);
      },
    };
    return q;
  };
  return {
    from: query,
    rpc: (fn: string) => {
      const a = answers[fn];
      return Promise.resolve(a instanceof Error ? { data: null, error: a } : { data: a, error: null });
    },
  } as unknown as Parameters<typeof myStats>[0]["db"];
}

Deno.test("my_stats puts it together, and one broken part doesn't sink the rest", async () => {
  const asUser = fakeDb({ ambassador_league: LEAGUE, ambassador_giveaway: new Error("timeout") });
  const db = fakeDb({ trip_commissions: [{ status: "earned", paid_at: null }], "universities.one": { departure_date: "2027-06-26" }, leads: [] });
  const s = await myStats({ db, asUser, advisorId: "a1", uni: { id: "u1", name: "University of Exeter", slug: "exeter", giveaway_live: true }, trip: { spots: { left: 23 } } });
  assertEquals((s.league as { you: { place: string } }).you.place, "joint 2 of 4");
  assert("error" in (s.giveaway as object), "the giveaway part says it couldn't be read");
  assertEquals((s.bookings as { bookings_earning: number }).bookings_earning, 1);
  assertEquals(s.uni_trip, { spots: { left: 23 } });
});

Deno.test("my_stats for a team member testing: uni numbers, no ambassador's bookings or leads", async () => {
  const asUser = fakeDb({ ambassador_league: LEAGUE.map((r) => ({ ...r, mine: false })) });
  const s = await myStats({ db: fakeDb({}), asUser, advisorId: null, uni: { id: "u1", name: "University of Exeter", slug: "exeter", giveaway_live: false }, trip: null });
  assertEquals((s.league as { you: { place: string } }).you.place, "joint 2 of 4");
  assert("note" in (s.giveaway as object) && "note" in (s.bookings as object) && "note" in (s.leads_and_questions as object));
});

Deno.test("bonuses: their rung, the next one, free nights, and the race, never a total", () => {
  const rows = [{ ...row("Kylie", "Bristol", 30), deposits: 12 }, { ...row("Charlie", "Exeter", 22, true), deposits: 7 }];
  const v = bonusesView(7, rows) as { spots_sold: number; reached: string[]; next: string; free_nights_so_far: number; race_to_20: string; note: string };
  assertEquals(v.spots_sold, 7);
  assertEquals(v.reached, []);
  assertEquals(v.next, "10 spots: a free uni trip, 3 to go");
  assertEquals(v.free_nights_so_far, 7);
  assertEquals(v.race_to_20, "Another ambassador leads on 12; they're on 7. First to 20 gets an extra $500.");
  const won = bonusesView(21, [{ ...row("Charlie", "Exeter", 22, true), deposits: 21 }]) as { reached: string[]; race_to_20: string };
  assertEquals(won.reached, ["10 spots: a free uni trip", "20 spots: a $250 bonus"]);
  assertEquals(won.race_to_20, "They got to 20 first.");
  assert(!JSON.stringify(won).includes("$1,750") && !JSON.stringify(won).includes("total of"));
  assert("note" in bonusesView(null, rows), "no trip on sale, no ladder");
});
