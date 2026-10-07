// Demo data for the local demo mode and the tests: two live unis and one not
// yet live, a few dozen entrants, mates on links, story shares and last
// month's draw, so every screen has something on it. Ported from Ewan's seed.

import { privateToken, shareCode } from "./codes.ts";
import { addDays, drawMonth, previousMonth, termFor, weekStart } from "./dates.ts";
import { pickWinner } from "./draw.ts";
import { drawSnapshot, ENTRY_VALUES, MONTHLY_PRIZE, type Entrant, type NewEntry } from "./giveaway.ts";
import { MemoryStore, blankTrip, emptyData, type MemoryData } from "./memory.ts";
import { normaliseEmail, confirmDeposit, type TripFields } from "./trip.ts";
import { FRIEND_DISCOUNT_PENCE } from "./money.ts";
import type { Plan } from "./plans.ts";

/**
 * Each university's trip, from Ewan's demo (7 Oct 2026). Exeter goes to
 * Cambodia; Loughborough goes to Indonesia, priced at the same share of list
 * as Cambodia ($650 against $600, so £395 against £365). Indonesia departs on Saturdays.
 */
export const TRIPS: Record<string, Partial<TripFields>> = {
  exeter: {
    destination: "Cambodia",
    route: "Phnom Penh,Siem Reap,Koh Rong,Koh Sdach",
    trip_days: 14,
    departure_date: "2027-06-20",
    return_date: "2027-07-03",
    price_pence: 36500,
    soft_cap: 30,
    hard_cap: 40,
    trip_live: true,
  },
  loughborough: {
    destination: "Indonesia",
    route: "Uluwatu,Nusa Lembongan,Gili Trawangan,Kuta Lombok",
    trip_days: 12,
    departure_date: "2027-06-26",
    return_date: "2027-07-08",
    price_pence: 39500,
    soft_cap: 30,
    hard_cap: 40,
    trip_live: true,
  },
};

const FIRST = ["Olivia", "Jack", "Amelia", "Harry", "Isla", "Oscar", "Ava", "Charlie", "Mia", "George", "Grace", "Leo", "Freya", "Alfie", "Lily", "Noah", "Ella", "Archie", "Sophie", "Theo", "Evie", "Finn", "Poppy", "Max", "Ruby", "Josh", "Millie", "Sam", "Daisy", "Will", "Zara", "Ben", "Chloe", "Tom", "Maya", "Ollie", "Hannah", "Luke", "Erin", "Dan"];
const LAST = ["smith", "jones", "taylor", "brown", "wilson", "davies", "patel", "wright", "evans", "walker", "green", "hall", "khan", "lewis", "turner"];
const SOURCES = ["library", "library", "su", "su", "halls", "gym", "story", "story", "story", null];
const DAY = 86_400_000;

function rng(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seedDemo(now = new Date()): Promise<MemoryData> {
  const data = emptyData();
  const store = new MemoryStore(data);
  const unis = [
    // bookings: trip bookings at the uni; tripOnly: of those, people who booked without entering the giveaway.
    { id: "uni-exeter", name: "University of Exeter", short_name: "Exeter", slug: "exeter", giveaway_live: true, people: 34, seed: 7, phone: 100, bookings: 3, tripOnly: 0 },
    { id: "uni-lboro", name: "Loughborough University", short_name: "Loughborough", slug: "loughborough", giveaway_live: true, people: 28, seed: 11, phone: 300, bookings: 11, tripOnly: 2 },
    { id: "uni-bristol", name: "University of Bristol", short_name: "Bristol", slug: null, giveaway_live: false, people: 0, seed: 3, phone: 500, bookings: 0, tripOnly: 0 },
  ];
  // The ambassadors the trip commission goes to (made up, like the /demo portal's Maya).
  data.advisors.push({ id: "adv-maya", name: "Maya Patel", university_id: "uni-exeter", status: "active" });
  data.advisors.push({ id: "adv-sam", name: "Sam Turner", university_id: "uni-lboro", status: "active" });
  const termStart = new Date("2026-09-14T10:00:00Z");
  const span = Math.max(5, (now.getTime() - termStart.getTime()) / DAY);
  const at = (d: Date) => ({ draw_month: drawMonth(d), term: termFor(d).key, created_at: d.toISOString() });

  for (const u of unis) {
    data.unis.push({
      id: u.id,
      name: u.name,
      short_name: u.short_name,
      slug: u.slug,
      giveaway_live: u.giveaway_live,
      ...blankTrip(),
      ...(u.slug ? TRIPS[u.slug] : {}),
      trip_ambassador_id: data.advisors.find((a) => a.university_id === u.id)?.id ?? null,
    });
    const rand = rng(u.seed);
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rand() * xs.length)] as T;
    const people: Entrant[] = [];

    for (let i = 0; i < u.people; i++) {
      const firstName = FIRST[(i * 7 + u.seed) % FIRST.length]!;
      // The first few found it first and got loud about it. Later ones arrive over the term.
      const enteredAt = new Date(Math.min(now.getTime() - 3_600_000, termStart.getTime() + (i < 6 ? i * 0.6 : 4 + rand() * (span - 4.5)) * DAY));
      const instagram = rand() < 0.6 ? `${firstName.toLowerCase()}.${pick(LAST)}${Math.floor(rand() * 90 + 10)}` : null;
      const follows = !!instagram && rand() < 0.75;
      const e = await store.insertEntrant({
        token: privateToken(),
        university_id: u.id,
        first_name: firstName,
        last_name: null,
        email: null,
        email_normalised: null,
        whatsapp: `+447700900${u.phone + i}`,
        instagram_handle: instagram,
        declared_follow: follows,
        follow_verified: false,
        whatsapp_consent: true,
        over18: true,
        source: pick(SOURCES),
        referral_code: shareCode(firstName),
        referred_by: null,
        entered_at: enteredAt.toISOString(),
        // Ewan has messaged most of the older ones; the newest are still to do.
        messaged_at: enteredAt.getTime() < now.getTime() - 2 * DAY ? addDays(enteredAt, 1).toISOString() : null,
        ip: `203.0.113.${(i % 250) + 1}`,
        user_agent: null,
      });
      if (e === "taken") continue;
      const rows: NewEntry[] = [{ entrant_id: e.id, source: "entered", count: ENTRY_VALUES.entered, referral_id: null, ...at(enteredAt) }];
      if (follows) rows.push({ entrant_id: e.id, source: "follow", count: ENTRY_VALUES.follow, referral_id: null, ...at(enteredAt) });
      await store.insertEntries(rows);
      people.push(e);
    }

    // Later sign-ups often came in on the loud ones' links: +5 each.
    const loud = people.slice(0, 6);
    const weights = [6, 4, 3, 2, 1, 1];
    for (const e of people.slice(6)) {
      if (rand() > 0.55) continue;
      let r = rand() * weights.reduce((a, b) => a + b, 0);
      const referrer = loud.find((_, i) => (r -= weights[i]!) < 0) ?? loud[0]!;
      await store.updateEntrant(e.id, { referred_by: referrer.id });
      const ref = await store.insertReferral({ kind: "giveaway", referrer_id: referrer.id, referee_id: e.id, status: "confirmed", confirmed_at: e.entered_at });
      await store.insertEntries([{ entrant_id: referrer.id, source: "referral", count: ENTRY_VALUES.referral, referral_id: ref.id, ...at(new Date(e.entered_at!)) }]);
    }

    // Weekly story shares: the loud ones most weeks, everyone else now and then.
    for (const [i, e] of people.entries()) {
      if (!e.instagram_handle || !e.entered_at) continue;
      const entered = new Date(e.entered_at);
      for (let w = weekStart(entered); w <= now; w = addDays(w, 7)) {
        if (rand() > (i < 6 ? 0.85 : 0.35)) continue;
        const when = new Date(Math.max(w.getTime(), entered.getTime()) + rand() * 2 * DAY);
        if (when > now) continue;
        await store.insertEntries([{ entrant_id: e.id, source: "story", count: ENTRY_VALUES.story, referral_id: null, ...at(when) }]);
      }
    }

    // Last month's 7-nights draw, already run and confirmed.
    if (!u.giveaway_live) continue;
    const lastMonth = previousMonth(drawMonth(now));
    const snapshot = await drawSnapshot(store, "monthly", lastMonth, u.id);
    const seed = `${u.slug}-${lastMonth}`;
    const winner = await pickWinner(snapshot, seed);
    if (winner) {
      const d = await store.insertDraw({ kind: "monthly", period: lastMonth, university_id: u.id, prize: MONTHLY_PRIZE, seed, snapshot, total_entries: snapshot.reduce((s, r) => s + r.entries, 0), winner_id: winner.id, status: "drawn" });
      await store.updateDraw(d.id, { status: "confirmed", confirmed_at: new Date(now.getTime() - 5 * DAY).toISOString() });
      d.created_at = new Date(now.getTime() - 6 * DAY).toISOString();
      await store.updateEntrant(winner.id, { follow_verified: true });
    }

    // Some people book the trip without ever entering the giveaway. Same list.
    for (let k = 0; k < u.tripOnly; k++) {
      const firstName = FIRST[(k * 11 + 3) % FIRST.length]!;
      const lastName = pick(LAST);
      const email = `${firstName}.${lastName}.trip${k}@example.com`.toLowerCase();
      const e = await store.insertEntrant({
        token: privateToken(),
        university_id: u.id,
        first_name: firstName,
        last_name: lastName.charAt(0).toUpperCase() + lastName.slice(1),
        email,
        email_normalised: normaliseEmail(email),
        whatsapp: `+447700900${u.phone + 90 + k}`,
        instagram_handle: null,
        declared_follow: false,
        follow_verified: false,
        whatsapp_consent: false,
        over18: true,
        source: "trip",
        referral_code: shareCode(firstName),
        referred_by: null,
        entered_at: null,
        messaged_at: null,
        ip: null,
        user_agent: null,
      });
      if (e !== "taken") people.push(e);
    }

    // Bookings. The first booker brings mates; on the bigger uni the second does too.
    // Anyone who books gives a surname and email at checkout, so fill those in.
    const giveawayBookers = people.slice(0, u.bookings - u.tripOnly);
    for (const [i, p] of giveawayBookers.entries()) {
      const lastName = LAST[(i * 3 + u.seed) % LAST.length]!;
      const email = `${p.first_name}.${lastName}.${i}@example.com`.toLowerCase();
      await store.updateEntrant(p.id, { last_name: lastName.charAt(0).toUpperCase() + lastName.slice(1), email, email_normalised: normaliseEmail(email) });
    }
    const bookers = [...giveawayBookers, ...people.slice(people.length - u.tripOnly)].slice(0, u.bookings);
    const trip = data.unis.find((x) => x.id === u.id)!;
    for (const [i, e] of bookers.entries()) {
      const referrer = i === 0 ? null : i <= (u.bookings > 5 ? 4 : 2) ? bookers[0]! : i <= 6 && u.bookings > 5 ? bookers[1]! : null;
      const plan: Plan = (["weekly", "monthly", "weekly", "full", "monthly"] as const)[i % 5]!;
      const depositAt = new Date(now.getTime() - (Math.floor(rand() * 9) + 1) * DAY - i * 3_600_000);
      if (referrer) await store.insertReferral({ kind: "trip", referrer_id: referrer.id, referee_id: e.id, status: "pending", confirmed_at: null });
      const b = await store.insertBooking({
        entrant_id: e.id,
        university_id: u.id,
        plan,
        total_pence: trip.price_pence!,
        friend_discount_pence: referrer ? FRIEND_DISCOUNT_PENCE : 0,
        referrer_discount_pence: 0,
        status: "pending",
        deposit_paid_at: null,
        stripe_customer_id: null,
        stripe_payment_method_id: null,
        stripe_checkout_session_id: null,
        referred_by_booking_id: null,
      });
      await confirmDeposit(store, b.id, { customerId: `cus_demo_${i}`, paymentIntentId: `pi_demo_${i}` }, { now: depositAt });
      // Instalments that have fallen due were paid, except one student who's behind.
      for (const [j, pay] of (await store.paymentsFor(b.id)).filter((x) => x.kind === "instalment" && !x.paid_at).entries()) {
        if (new Date(pay.due_date) > now) continue;
        const missed = i === 2 && j === 0;
        await store.updatePayment(pay.id, missed ? { status: "late", attempts: 1, last_error: "Your card was declined." } : { status: "paid", paid_at: pay.due_date });
      }
    }
  }
  return data;
}
