// The uni trip's rules, written once: the end-of-year trip each uni runs, the
// weekly price that leads everywhere, booking, the mates ladder, refunds and
// the ambassador's commission. Ported from Ewan's demo (latest: Indonesia at
// £395, per-trip hero badge, the weekly figure always exact). The `trip`,
// `trip-admin`, `trip-payment-relay` and `trip-charge` functions run it on the
// database, with the money on the ALL IN site's Stripe (rail.ts); the local demo
// runs it in memory.

import { cleanShareCode, privateToken, shareCode, TOKEN_PATTERN } from "./codes.ts";
import { daysUntil, finalBalanceDate } from "./dates.ts";
import { DISPOSABLE, emailSlip, isEmail, normaliseEmail, whatsappNumber } from "./contact.ts";
import { creatorFor } from "./creators.ts";
import { cleanFirstName, displayName, shortUniName, type ActionResult, type Entrant, type GiveawayStore, type Referral } from "./giveaway.ts";
import { ITINERARY_KEYS, itineraryFor } from "./itineraries.ts";
import { COMMISSION_USD, DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "./money.ts";
import { buildSchedule, PLANS, type Plan } from "./plans.ts";
import { spotsState, type Spots } from "./spots.ts";
import { commissionState, pastRefunds, payableFrom, type CommissionState } from "./earnings.ts";

// ---------------------------------------------------------------------------
// Rows

/** A university with its trip. Every uni runs its own: destination, dates, price and caps are per uni. */
export type UniTrip = {
  id: string;
  name: string;
  short_name: string | null;
  slug: string | null;
  giveaway_live: boolean;
  /** When its giveaway first opened (its double week). Older databases don't have it. */
  giveaway_opened_at?: string | null;
  destination: string | null;
  itinerary_key: string | null; // blank: use the destination's itinerary
  route: string | null; // comma separated stops
  trip_days: number | null;
  departure_date: string | null; // "2027-06-20"
  return_date: string | null;
  price_pence: number | null;
  soft_cap: number;
  hard_cap: number;
  hard_cap_released: boolean;
  /** Places already taken with no booking, like the ambassador's free place. Counted as booked. */
  reserved_spots?: number;
  flights_included: boolean;
  trip_live: boolean;
  trip_ambassador_id: string | null;
};

/** One person on the desk's sales board (sales-board.ts). */
export type SalesRow = Pick<
  Entrant,
  "id" | "university_id" | "first_name" | "last_name" | "whatsapp" | "email" | "token" | "referred_by" | "entered_at" | "trip_emails_sent" | "trip_emails_off" | "trip_viewed_at"
>;

export type TripFields = Omit<UniTrip, "id" | "name" | "short_name" | "slug" | "giveaway_live" | "giveaway_opened_at">;

export type Booking = {
  id: string;
  entrant_id: string;
  university_id: string;
  plan: Plan;
  total_pence: number;
  friend_discount_pence: number;
  referrer_discount_pence: number;
  status: "pending" | "active" | "refunded";
  deposit_paid_at: string | null;
  stripe_customer_id: string | null;
  stripe_payment_method_id: string | null;
  stripe_checkout_session_id: string | null;
  referred_by_booking_id: string | null;
  /** What actually went back to their card when it was refunded. */
  refunded_pence: number;
  refund_reason: RefundReason | null;
  /** The sales engine's two one-off emails (trip-emails.ts): the nudge when it stopped before the deposit, and
   *  "now get your crew" once the deposit cleared. */
  nudged_at?: string | null;
  crew_emailed_at?: string | null;
  created_at: string;
};

/** "student": they cancelled, so the terms decide what comes back. "mad_monkey": we cancelled, so everything does. */
export type RefundReason = "student" | "mad_monkey";

export type Payment = {
  id: string;
  booking_id: string;
  kind: "deposit" | "instalment";
  amount_pence: number;
  due_date: string;
  paid_at: string | null;
  status: "scheduled" | "paid" | "late" | "cancelled";
  stripe_payment_intent_id: string | null;
  attempts: number;
  last_error: string | null;
  created_at: string;
};

export type Commission = {
  id: string;
  advisor_id: string;
  booking_id: string;
  university_id: string;
  amount_usd: number;
  status: "earned" | "voided" | "paid";
  earned_at: string;
  voided_at: string | null;
  paid_at: string | null;
};

export type Advisor = { id: string; name: string; university_id: string | null; status: string; ig_username?: string | null };

export type NewBooking = Omit<Booking, "id" | "created_at" | "refunded_pence" | "refund_reason"> & Partial<Pick<Booking, "refunded_pence" | "refund_reason">>;
export type NewPayment = Omit<Payment, "id" | "created_at" | "attempts" | "last_error" | "stripe_payment_intent_id"> & { stripe_payment_intent_id?: string | null };
export type NewCommission = Omit<Commission, "id" | "voided_at" | "paid_at">;

export interface TripStore extends GiveawayStore {
  tripUnis(): Promise<UniTrip[]>;
  tripUniBySlug(slug: string): Promise<UniTrip | null>;
  tripUniById(id: string): Promise<UniTrip | null>;
  updateTrip(id: string, patch: Partial<TripFields>): Promise<void>;
  /** Bookings whose deposit has cleared and that aren't refunded, optionally since a date. */
  paidBookingCount(universityId: string, since?: Date): Promise<number>;
  bookingById(id: string): Promise<Booking | null>;
  bookingsFor(f: { entrantId?: string; universityId?: string; paidOnly?: boolean }): Promise<Booking[]>;
  insertBooking(b: NewBooking): Promise<Booking>;
  updateBooking(id: string, patch: Partial<NewBooking>): Promise<void>;
  paymentsFor(bookingId: string): Promise<Payment[]>;
  insertPayments(rows: NewPayment[]): Promise<void>;
  updatePayment(id: string, patch: Partial<Omit<Payment, "id" | "booking_id" | "created_at">>): Promise<void>;
  /** Instalments due by `before` on active bookings, not paid or cancelled. */
  duePayments(before: Date): Promise<Payment[]>;
  referralFor(kind: "giveaway" | "trip", refereeId: string): Promise<Referral | null>;
  updateReferral(id: string, patch: Partial<Pick<Referral, "status" | "confirmed_at">>): Promise<void>;
  /** Confirmed trip referrals: mates whose deposit cleared and who haven't been refunded. */
  tripReferralCount(referrerId: string): Promise<number>;
  tripLeaders(universityId: string, limit: number): Promise<{ entrant_id: string; mates: number }[]>;
  insertCommission(c: NewCommission): Promise<void>;
  voidCommission(bookingId: string, at: string): Promise<void>;
  /** Paid out by bank transfer: only commission that's still "earned" can be marked paid. */
  markCommissionPaid(id: string, at: string): Promise<void>;
  commissions(): Promise<Commission[]>;
  advisors(): Promise<Advisor[]>;
  /** People in at these unis since before `enteredBy`, with an email and no info pack email yet, oldest first. */
  entrantsDuePack(universityIds: string[], enteredBy: Date, limit: number): Promise<Entrant[]>;
  /** Marks the info pack as sent to this entrant and anyone else on the same email address. */
  markPackEmailed(entrantId: string, emailNormalised: string | null, at: string): Promise<void>;
  /** People at these unis who've had the info pack, aren't switched off and have trip emails to come, whose last
   *  email from us went before `lastBy`. Oldest first. */
  entrantsDueTripEmail(universityIds: string[], lastBy: Date, limit: number): Promise<Entrant[]>;
  /** Records trip email `step` for this entrant and anyone else on the same address. */
  markTripEmailed(entrantId: string, emailNormalised: string | null, step: number, at: string): Promise<void>;
  /** People at these unis who've had the info pack and aren't switched off, however many trip emails they've had,
   *  whose last email from us went before `lastBy`. Oldest first. For the Christmas email. */
  entrantsDueChristmasEmail(universityIds: string[], lastBy: Date, limit: number): Promise<Entrant[]>;
  /** Records the Christmas email as the latest trip email to this entrant and anyone else on the same address. */
  markChristmasEmailed(entrantId: string, emailNormalised: string | null, at: string): Promise<void>;
  setTripEmailsOff(entrantId: string, off: boolean): Promise<void>;
  /** Bookings that stopped before the deposit, started between `from` and `to`, not nudged yet. Oldest first. */
  bookingsToNudge(from: Date, to: Date, limit: number): Promise<Booking[]>;
  /** Bookings whose deposit cleared since `since` that haven't had "now get your crew" yet. Oldest first. */
  bookingsToCrewEmail(since: Date, limit: number): Promise<Booking[]>;
  /** Notes that they opened their trip page as themselves. */
  markTripViewed(entrantId: string, at: string): Promise<void>;
  /** A value from the settings table the desk can change without a deploy, or null. */
  setting(key: string): Promise<unknown>;
  setSetting(key: string, value: unknown): Promise<void>;
  /** Everyone signed up at these unis, with just what the desk's sales board needs. */
  salesRows(universityIds: string[]): Promise<SalesRow[]>;
}

// ---------------------------------------------------------------------------
// Pure rules

export type ReadyTrip = UniTrip & { slug: string; destination: string; route: string; trip_days: number; departure_date: string; price_pence: number };

/** A trip students can see: switched on, with a destination, route, days, date and price. */
export function tripReady(u: UniTrip): u is ReadyTrip {
  return !!(u.trip_live && u.slug && u.destination && u.route && u.trip_days && u.departure_date && u.price_pence);
}

export function departureOf(u: { departure_date: string }) {
  return new Date(`${u.departure_date}T00:00:00Z`);
}

/**
 * The weekly price, the one number the whole trip site leads with.
 *
 * It is worked out from the day you ask, so it climbs on its own as departure
 * gets nearer and the balance is split over fewer weeks. Never hard-code the
 * figure or the "under a tenner" line in copy: both come from here, so they
 * stop being said the moment they stop being true.
 */
export function weeklyPrice(u: { price_pence: number; departure_date: string }, from: Date = new Date()) {
  const schedule = buildSchedule(u.price_pence - DEPOSIT_PENCE, "weekly", from, finalBalanceDate(departureOf(u)));
  const pence = Math.max(...schedule.map((p) => p.amountPence));
  const underATenner = pence < 1000;
  return {
    pence,
    weeks: schedule.length,
    // Always the exact amount, so the headline, the pay block and the plan
    // picker can never disagree with each other.
    label: gbp(pence, { exact: true }),
    // The headline version. Drops back to the real figure once it's over £10.
    hook: underATenner ? "less than £10 a week" : `${gbp(pence, { exact: true })} a week`,
    underATenner,
  };
}

export type Rung = { mates: number; you: string; cashPence: number; free?: boolean };

/** A cash rung. The label is built from the amount so the two can't drift apart. */
const cash = (mates: number, cashPence: number): Rung => ({ mates, cashPence, you: `${gbp(cashPence)} off your trip` });
/** The top rung: the whole balance comes off, and the desk refunds their deposit (deskLadders flags it). */
const free = (mates: number): Rung => ({ mates, cashPence: 0, free: true, you: "Your trip free" });

// Every mate who books gets FRIEND_DISCOUNT_PENCE off. The booker climbs this.
// Perks stack on the way up; cash off is the highest rung reached, not a sum.
// Six and ten are for whoever gets the whole group chat on (Ewan, 18 Nov 2026): £100 off at six, and at ten the trip
// is free, the travel trade's one free place in ten. Whoever brings the most at each uni still goes free as well.
//
// The cash rungs are sized against the trip price. They started at £40 and £80
// against a £475 trip; at £365 that is the same share of the trip, rounded down
// to the nearest £5. Re-scale them if the price moves again.
export const LADDER: Rung[] = [
  { mates: 1, you: "Free-flow drinks voucher on arrival night", cashPence: 0 },
  { mates: 2, you: "10% off food and drink all trip", cashPence: 0 },
  cash(3, 3000),
  cash(4, 6000),
  cash(6, 10000),
  free(10),
];

/** How many trip emails each giveaway sign-up gets (trip-emails.ts). Here so the stores can read it without a cycle. */
export const TRIP_EMAIL_STEPS = 5;

/** The top of the ladder in words, for copy: "£100 off at 6 mates and your trip free at 10". */
export function crewLine() {
  return LADDER.filter((r) => r.free || r.cashPence >= 10000)
    .map((r, i) => `${r.free ? "your trip free" : `${gbp(r.cashPence)} off`} at ${r.mates}${i ? "" : " mates"}`)
    .join(" and ");
}

/** For everyone on a uni trip, to keep travelling with us after it (Ewan, 18 Nov 2026). Mad Monkey sends the code
 *  before they fly; it's on the trip page, the booked page, the emails and the terms. */
export const AFTER_TRIP = { percent: 15, days: 60 };
export const afterTripLine = () => `${AFTER_TRIP.percent}% off beds at every Mad Monkey hostel for ${AFTER_TRIP.days} days after the trip`;

export function rungFor(mates: number): Rung | null {
  return [...LADDER].reverse().find((r) => mates >= r.mates) ?? null;
}

export function nextRung(mates: number): Rung | null {
  return LADDER.find((r) => r.mates > mates) ?? null;
}

/** What a booking still owes, from its payments. */
export function bookingMoney(b: Booking, payments: Payment[]) {
  const live = payments.filter((p) => p.status !== "cancelled");
  const paid = live.filter((p) => p.paid_at).reduce((s, p) => s + p.amount_pence, 0);
  const upcoming = live.filter((p) => !p.paid_at).sort((a, c) => a.due_date.localeCompare(c.due_date));
  const owed = upcoming.reduce((s, p) => s + p.amount_pence, 0);
  return { paid, upcoming, owed };
}

/** Where a booking stands, for the desk. */
export function bookingStatus(b: Booking, payments: Payment[], now = new Date()) {
  if (b.status === "refunded") return "Refunded" as const;
  const { upcoming } = bookingMoney(b, payments);
  if (upcoming.some((p) => p.status === "late" || new Date(p.due_date) < now)) return "Behind" as const;
  return upcoming.length ? ("On track" as const) : ("Paid off" as const);
}

// ---------------------------------------------------------------------------
// Re-pricing

/**
 * Re-prices a booking's balance: the friend discount plus whatever ladder rung
 * the booker has reached. Discounts never touch the deposit. Remaining
 * instalments are re-split so the student always sees their real number.
 */
export async function recalcBooking(store: TripStore, bookingId: string) {
  const booking = await store.bookingById(bookingId);
  if (!booking || booking.status === "refunded") return;
  const payments = await store.paymentsFor(booking.id);

  const balance = booking.total_pence - DEPOSIT_PENCE;
  const rung = rungFor(await store.tripReferralCount(booking.entrant_id));
  const maxReferrerDiscount = balance - booking.friend_discount_pence; // Can't go below the deposit.
  const referrerDiscount = rung?.free ? maxReferrerDiscount : Math.min(rung?.cashPence ?? 0, maxReferrerDiscount);

  const paid = payments.filter((p) => p.kind === "instalment" && p.paid_at).reduce((s, p) => s + p.amount_pence, 0);
  const owed = Math.max(0, balance - booking.friend_discount_pence - referrerDiscount - paid);
  const scheduled = payments.filter((p) => p.kind === "instalment" && !p.paid_at && p.status !== "cancelled").sort((a, b) => a.due_date.localeCompare(b.due_date));

  const n = scheduled.length;
  const base = n ? Math.floor(owed / n) : 0;
  const extra = owed - base * n;
  await store.updateBooking(booking.id, { referrer_discount_pence: referrerDiscount });
  for (const [i, p] of scheduled.entries()) {
    const amount = base + (i < extra ? 1 : 0);
    if (amount !== p.amount_pence) await store.updatePayment(p.id, { amount_pence: amount });
  }
}

// ---------------------------------------------------------------------------
// Public actions: the student pages

async function spotsFor(store: TripStore, u: UniTrip) {
  return spotsState(u, await store.paidBookingCount(u.id));
}

async function recentFor(store: TripStore, u: UniTrip, now: Date) {
  return store.paidBookingCount(u.id, new Date(now.getTime() - 7 * 86_400_000));
}

async function leaderOf(store: TripStore, universityId: string) {
  const [top] = await store.tripLeaders(universityId, 1);
  if (!top) return null;
  const [p] = await store.entrantsById([top.entrant_id]);
  return { name: p ? displayName(p) : "Someone", mates: top.mates };
}

/** The trip site's front door: every live trip, its spots and its weekly price. */
export async function tripHome(store: TripStore, now = new Date()) {
  // Uni trips only: a creator's trip is reached through their own link.
  const unis = (await store.tripUnis()).filter(tripReady).filter((u) => !creatorFor(u.slug)).sort((a, b) => shortUniName(a).localeCompare(shortUniName(b)));
  const boards = await Promise.all(
    unis.map(async (u) => ({
      slug: u.slug,
      short: shortUniName(u),
      destination: u.destination,
      days: u.trip_days,
      departs: u.departure_date,
      spots: await spotsFor(store, u),
      recent: await recentFor(store, u, now),
      weekly: weeklyPrice(u, now),
    })),
  );
  // The headline quotes the cheapest uni, and only claims "less than £10" while
  // that's true: the weekly figure climbs as departure nears.
  const cheapest = [...boards].sort((a, b) => a.weekly.pence - b.weekly.pence)[0] ?? null;
  // Unis can run different trips, so only name the length when they all match.
  const days = boards.length && boards.every((b) => b.days === boards[0]!.days) ? boards[0]!.days : null;
  return { boards, headline: cheapest ? { hook: cheapest.weekly.hook, days } : null };
}

export type PublicTrip = {
  name: string;
  short: string;
  slug: string;
  /** The creator's first name when it's a creator's trip (creators.ts), not a uni's; else null. */
  creator: string | null;
  destination: string;
  itinerary_key: string | null;
  route: string[];
  days: number;
  departs: string;
  finalDate: string;
  price_pence: number;
  flights_included: boolean;
  hard_cap: number;
  soft_cap: number;
};

/**
 * The trip page as someone the page doesn't know sees it (tripPage below, with no token): the trip, its spots and
 * its weekly price, from the uni's row and its paid bookings alone. The ambassador portal works this out the moment
 * it has the row, so its pages show the trip at once instead of waiting a few seconds for the trip function, then
 * takes the function's answer, which says the same (trip_test.ts). Just these three: who's booked this week and the
 * leader need the database.
 */
export function tripBasics(u: UniTrip, paid: number, now = new Date()) {
  if (!tripReady(u)) return { trip: null };
  return { trip: publicTrip(u), spots: spotsState(u, paid), weekly: weeklyPrice(u, now) };
}

function publicTrip(u: ReadyTrip): PublicTrip {
  return {
    name: u.name,
    short: shortUniName(u),
    slug: u.slug,
    creator: creatorFor(u.slug)?.name ?? null,
    destination: u.destination,
    itinerary_key: u.itinerary_key,
    route: u.route.split(",").map((s) => s.trim()).filter(Boolean),
    days: u.trip_days,
    departs: u.departure_date,
    finalDate: finalBalanceDate(departureOf(u)).toISOString(),
    price_pence: u.price_pence,
    flights_included: u.flights_included,
    hard_cap: u.hard_cap,
    soft_cap: u.soft_cap,
  };
}

async function entrantByToken(store: GiveawayStore, token: string | null | undefined) {
  if (!token || !TOKEN_PATTERN.test(token)) return null;
  return store.entrantBy("token", token);
}

/** What the booking form still has to ask for. Anything we already hold is never asked twice. */
function missingFor(me: Entrant | null) {
  return { name: !me?.first_name || !me?.last_name, email: !me?.email, whatsapp: !me?.whatsapp };
}

/**
 * Who sent them, first touch wins: an existing trip referral, the giveaway
 * referrer, then the 30-day link they arrived on.
 */
async function friendFor(store: TripStore, me: Entrant | null, ref: string | null) {
  const tripRef = me ? await store.referralFor("trip", me.id) : null;
  if (tripRef) {
    const [p] = await store.entrantsById([tripRef.referrer_id]);
    return { friend: p ?? null, voided: tripRef.status === "voided" };
  }
  if (me?.referred_by) return { friend: await store.entrantBy("id", me.referred_by), voided: false };
  const code = cleanShareCode(ref);
  const found = code ? await store.entrantBy("referral_code", code) : null;
  return { friend: found && found.id !== me?.id ? found : null, voided: false };
}

export async function tripPage(store: TripStore, slug: string, opts: { token?: string | null; ref?: string | null } = {}, now = new Date()) {
  const u = await store.tripUniBySlug(slug);
  if (!u || !tripReady(u)) return { trip: null };
  let me = await entrantByToken(store, opts.token);
  if (me && me.university_id !== u.id) me = null;
  // The sales board's "opened the trip": someone we know, looking at their own uni's trip. Never at the page's expense.
  if (me) await store.markTripViewed(me.id, now.toISOString()).catch(() => undefined);

  const active = me ? (await store.bookingsFor({ entrantId: me.id, universityId: u.id, paidOnly: true })).find((b) => b.status === "active") : null;
  if (active) return { trip: publicTrip(u), booked: active.id };

  const { friend, voided } = await friendFor(store, me, opts.ref ?? null);
  return {
    trip: publicTrip(u),
    booked: null,
    spots: await spotsFor(store, u),
    recent: await recentFor(store, u, now),
    weekly: weeklyPrice(u, now),
    me: me ? { missing: missingFor(me), bookerName: displayName(me) } : null,
    friend: friend ? { name: friend.first_name ?? null } : null,
    friendDiscountPence: friend && !voided ? FRIEND_DISCOUNT_PENCE : 0,
    myMates: me ? await store.tripReferralCount(me.id) : 0,
    leader: await leaderOf(store, u.id),
    today: now.toISOString(),
  };
}

export type BookInput = { slug: string; token?: string | null; plan: string; name?: string; email?: string; whatsapp?: string; ref?: string | null };
export type BookResult =
  | { ok: true; bookingId: string; token: string; slug: string }
  | { ok: true; booked: string; token: string; slug: string }
  | { ok: false; error?: string; fieldErrors?: Partial<Record<"name" | "email" | "whatsapp", string>> };

// Email helpers live in contact.ts with the WhatsApp ones; re-exported for anything that imported them from here.
export { normaliseEmail } from "./contact.ts";

async function uniqueShareCode(store: GiveawayStore, firstName: string) {
  for (let i = 0; i < 20; i++) {
    const code = shareCode(firstName);
    if (!(await store.entrantBy("referral_code", code))) return code;
  }
  return shareCode(`${firstName}X`);
}

/**
 * Starts a booking and hands off to checkout. Anyone at the uni can book: a
 * known visitor books as themselves, a new one gives their details and joins
 * the same list the giveaway uses. A spot is only taken once the deposit clears.
 */
export async function startBooking(store: TripStore, input: BookInput): Promise<BookResult> {
  const plan = input.plan as Plan;
  if (!PLANS.includes(plan)) return { ok: false, error: "Pick how you want to pay." };
  const u = await store.tripUniBySlug(input.slug);
  if (!u || !tripReady(u)) return { ok: false, error: "This trip isn't live." };

  let me = await entrantByToken(store, input.token);
  if (me && me.university_id !== u.id) me = null;
  const need = missingFor(me);

  // Only ask for what's missing. A booking needs a full name for the passenger
  // list and an email for the ticket; a giveaway entrant already gave us their
  // WhatsApp, so we never ask for that twice.
  if (need.name || need.email || need.whatsapp) {
    const fieldErrors: Partial<Record<"name" | "email" | "whatsapp", string>> = {};
    const [firstRaw, ...rest] = (input.name ?? "").trim().split(/\s+/).filter(Boolean);
    const first = firstRaw ? cleanFirstName(firstRaw) : null;
    const last = rest.join(" ").slice(0, 60);
    if (need.name && (!first || !last)) fieldErrors.name = "First and last name, as on your passport.";
    const email = (input.email ?? "").trim();
    if (need.email && !isEmail(email)) fieldErrors.email = "That email doesn't look right.";
    else if (need.email && emailSlip(email)) fieldErrors.email = `Check your email: did you mean ${emailSlip(email)}?`;
    else if (need.email && DISPOSABLE.has(normaliseEmail(email).split("@")[1] ?? "")) fieldErrors.email = "Use your real inbox, your ticket goes there.";
    const whatsapp = need.whatsapp ? whatsappNumber(input.whatsapp ?? "") : me!.whatsapp;
    if (need.whatsapp && !whatsapp) fieldErrors.whatsapp = "Your WhatsApp number, so we can add you to the trip chat. A UK mobile, or your number with its country code.";
    if (Object.keys(fieldErrors).length) return { ok: false, fieldErrors };

    const emailNormalised = need.email ? normaliseEmail(email) : null;
    // Already on the list (from the giveaway or an earlier booking)? Book as them
    // and fill only the gaps: never overwrite what someone else already gave us.
    const existing =
      me ??
      (whatsapp ? await store.entrantBy("whatsapp", whatsapp) : null) ??
      (emailNormalised ? await store.entrantBy("email_normalised", emailNormalised) : null);
    if (existing) {
      const fill: Partial<Entrant> = {};
      if (need.name && !existing.first_name) fill.first_name = first;
      if (need.name && !existing.last_name) fill.last_name = last;
      if (need.email && !existing.email) Object.assign(fill, { email, email_normalised: emailNormalised });
      if (need.whatsapp && !existing.whatsapp) fill.whatsapp = whatsapp;
      if (Object.keys(fill).length) await store.updateEntrant(existing.id, fill);
      me = { ...existing, ...fill };
    } else {
      const created = await store.insertEntrant({
        token: privateToken(),
        university_id: u.id,
        first_name: first,
        last_name: last,
        email,
        email_normalised: emailNormalised,
        whatsapp,
        instagram_handle: null,
        declared_follow: false,
        follow_verified: false,
        whatsapp_consent: false,
        over18: true, // confirmed by paying, per the booking terms
        source: "trip",
        referral_code: await uniqueShareCode(store, first ?? "Mate"),
        referred_by: null,
        entered_at: null, // booked the trip, not in the giveaway
        messaged_at: null,
        ip: null,
        user_agent: null,
      });
      if (created === "taken") return { ok: false, error: "That number's already on our list. Open the trip from the phone you used before." };
      me = created;
    }
  }
  if (!me) return { ok: false, error: "We couldn't find you. Try again." };

  const spots = await spotsFor(store, u);
  if (spots.remaining <= 0) return { ok: false, error: "That's the last spot gone. Ask your ambassador about extra spots." };

  const active = (await store.bookingsFor({ entrantId: me.id, universityId: u.id, paidOnly: true })).find((b) => b.status === "active");
  if (active) return { ok: true, booked: active.id, token: me.token, slug: u.slug };

  // Bookers need a share link for the mates ladder.
  if (!me.referral_code) {
    const code = await uniqueShareCode(store, me.first_name ?? "Mate");
    await store.updateEntrant(me.id, { referral_code: code });
    me = { ...me, referral_code: code };
  }

  // First touch wins: the link they arrived on when they entered, else the 30-day link.
  let referrerId = me.referred_by;
  if (!referrerId) {
    const code = cleanShareCode(input.ref);
    const found = code ? await store.entrantBy("referral_code", code) : null;
    referrerId = found?.id ?? null;
  }
  let tripRef = await store.referralFor("trip", me.id);
  if (!tripRef && referrerId && referrerId !== me.id) {
    tripRef = await store.insertReferral({ kind: "trip", referrer_id: referrerId, referee_id: me.id, status: "pending", confirmed_at: null });
  }
  const friendDiscount = tripRef && tripRef.status !== "voided" ? FRIEND_DISCOUNT_PENCE : 0;

  const pending = (await store.bookingsFor({ entrantId: me.id, universityId: u.id })).find((b) => !b.deposit_paid_at && b.status === "pending");
  const fields = { plan, total_pence: u.price_pence, friend_discount_pence: friendDiscount };
  let bookingId: string;
  if (pending) {
    await store.updateBooking(pending.id, fields);
    bookingId = pending.id;
  } else {
    const b = await store.insertBooking({
      ...fields,
      entrant_id: me.id,
      university_id: u.id,
      referrer_discount_pence: 0,
      status: "pending",
      deposit_paid_at: null,
      stripe_customer_id: null,
      stripe_payment_method_id: null,
      stripe_checkout_session_id: null,
      referred_by_booking_id: null,
    });
    bookingId = b.id;
  }
  return { ok: true, bookingId, token: me.token, slug: u.slug };
}

/** What's charged at checkout: the deposit, or everything when paying in full. */
export function chargeToday(b: Pick<Booking, "plan" | "total_pence" | "friend_discount_pence">) {
  return b.plan === "full" ? b.total_pence - b.friend_discount_pence : DEPOSIT_PENCE;
}

/** The ticket moment before paying: a boarding pass with their spot number. */
export async function checkoutPage(store: TripStore, bookingId: string, now = new Date()) {
  const b = await store.bookingById(bookingId);
  if (!b) return { booking: null };
  const u = await store.tripUniById(b.university_id);
  if (!u || !tripReady(u)) return { booking: null };
  if (b.deposit_paid_at) return { booking: null, paid: true, slug: u.slug };
  const [me] = await store.entrantsById([b.entrant_id]);
  const booked = await store.paidBookingCount(u.id);
  const spots = spotsState(u, booked);
  return {
    booking: {
      id: b.id,
      plan: b.plan,
      total_pence: b.total_pence,
      friend_discount_pence: b.friend_discount_pence,
      today_pence: chargeToday(b),
    },
    trip: publicTrip(u),
    passenger: `${me?.first_name ?? ""} ${me?.last_name ?? ""}`.trim(),
    spot: booked + (u.reserved_spots ?? 0) + 1,
    of: spots.released ? u.hard_cap : u.soft_cap,
    full: spots.remaining <= 0,
    daysToGo: daysUntil(departureOf(u), now),
  };
}

export type StripeRefs = { customerId?: string | null; paymentMethodId?: string | null; paymentIntentId?: string | null; sessionId?: string | null };

/**
 * The deposit (or the full price) has cleared: the spot is theirs. Creates the
 * payment schedule, locks the trip referral, re-prices both bookings and pays
 * the uni's ambassador. Safe to call twice. In production Stripe's webhook calls
 * this; in the demo the pay button does.
 */
export async function confirmDeposit(store: TripStore, bookingId: string, refs: StripeRefs = {}, opts: { enforceSpots?: boolean; now?: Date } = {}): Promise<ActionResult> {
  const now = opts.now ?? new Date();
  const b = await store.bookingById(bookingId);
  if (!b) return { ok: false, error: "That booking isn't on record." };
  if (b.deposit_paid_at) return { ok: true, result: "already" };
  const u = await store.tripUniById(b.university_id);
  if (!u || !u.departure_date) return { ok: false, error: "That trip isn't set up." };
  // With real money already taken, Stripe's confirmation always goes through; the demo checks first.
  if (opts.enforceSpots && (await spotsFor(store, u)).remaining <= 0) return { ok: false, error: "That's the last spot gone." };

  const at = now.toISOString();
  const balance = b.total_pence - DEPOSIT_PENCE - b.friend_discount_pence;
  const tripRef = await store.referralFor("trip", b.entrant_id);
  const referrerBooking = tripRef
    ? (await store.bookingsFor({ entrantId: tripRef.referrer_id, paidOnly: true })).find((x) => x.status === "active") ?? null
    : null;

  await store.updateBooking(b.id, {
    deposit_paid_at: at,
    status: "active",
    stripe_customer_id: refs.customerId ?? null,
    stripe_payment_method_id: refs.paymentMethodId ?? null,
    stripe_checkout_session_id: refs.sessionId ?? b.stripe_checkout_session_id,
    referred_by_booking_id: referrerBooking?.id ?? null,
  });
  const rows: NewPayment[] = [
    { booking_id: b.id, kind: "deposit", amount_pence: DEPOSIT_PENCE, due_date: at, paid_at: at, status: "paid", stripe_payment_intent_id: refs.paymentIntentId ?? null },
  ];
  if (b.plan === "full") {
    rows.push({ booking_id: b.id, kind: "instalment", amount_pence: balance, due_date: at, paid_at: at, status: "paid", stripe_payment_intent_id: refs.paymentIntentId ?? null });
  } else {
    for (const s of buildSchedule(balance, b.plan, now, finalBalanceDate(departureOf({ departure_date: u.departure_date })))) {
      rows.push({ booking_id: b.id, kind: "instalment", amount_pence: s.amountPence, due_date: s.dueDate.toISOString(), paid_at: null, status: "scheduled" });
    }
  }
  await store.insertPayments(rows);
  // The trip referral only counts now the deposit has cleared. Attribution is locked from here.
  if (tripRef && tripRef.status === "pending") await store.updateReferral(tripRef.id, { status: "confirmed", confirmed_at: at });

  await recalcBooking(store, b.id);
  if (referrerBooking) await recalcBooking(store, referrerBooking.id);

  // The uni's trip ambassador earns on every booking at their uni.
  if (u.trip_ambassador_id) {
    await store.insertCommission({ advisor_id: u.trip_ambassador_id, booking_id: b.id, university_id: u.id, amount_usd: COMMISSION_USD, status: "earned", earned_at: at });
  }
  return { ok: true, result: "confirmed" };
}

/** An instalment that cleared, from the daily charge or a pay link. */
export async function markPaid(store: TripStore, paymentIds: string[], paymentIntentId: string | null, now = new Date()) {
  for (const id of paymentIds) await store.updatePayment(id, { paid_at: now.toISOString(), status: "paid", stripe_payment_intent_id: paymentIntentId, last_error: null });
}

/** An instalment that didn't go through: marked late, so the booked page offers a pay link and the desk shows Behind. */
export async function markFailed(store: TripStore, payment: Payment, error: string) {
  await store.updatePayment(payment.id, { status: "late", attempts: payment.attempts + 1, last_error: error.slice(0, 300) });
}

// ---------------------------------------------------------------------------
// Extra payments: a student pays more than is due, whenever they like.

/** "ahead": the extra covers the next payments in order, so they get weeks (or months) off.
 *  "lower": the extra comes off what's left, spread over every remaining payment, so each one shrinks.
 *  Either way anything overdue is cleared first. */
export type ExtraMode = "ahead" | "lower";
export const MIN_EXTRA_PENCE = 500;

type Due = { id?: string; amount_pence: number; due_date: string; late?: boolean };

function split(total: number, n: number) {
  const base = n ? Math.floor(total / n) : 0;
  const extra = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0));
}

/** What paying `amount` extra today does to the upcoming payments. Pure: the booked page previews it and applyExtra does it. */
export function planExtra(upcoming: Due[], amount: number, mode: ExtraMode, now = new Date()) {
  const list = [...upcoming].sort((a, b) => a.due_date.localeCompare(b.due_date));
  const owed = list.reduce((s, p) => s + p.amount_pence, 0);
  const pay = Math.max(0, Math.min(Math.round(amount), owed));
  let left = pay;
  // [payment, new amount]: 0 means covered (cancelled).
  const after = list.map((p) => ({ ...p, next: p.amount_pence }));

  // Overdue first, whatever the choice.
  for (const p of after) {
    if (!left) break;
    if (!(p.late || new Date(p.due_date) <= now)) continue;
    const take = Math.min(left, p.next);
    p.next -= take;
    left -= take;
  }
  if (mode === "ahead") {
    for (const p of after) {
      if (!left) break;
      const take = Math.min(left, p.next);
      p.next -= take;
      left -= take;
    }
  } else {
    const rest = after.filter((p) => p.next > 0);
    const amounts = split(Math.max(0, rest.reduce((s, p) => s + p.next, 0) - left), rest.length);
    rest.forEach((p, i) => (p.next = amounts[i]!));
    left = 0;
  }
  const remaining = after.filter((p) => p.next > 0);
  const covered = after.filter((p) => p.next === 0).length;
  return {
    pay,
    owedAfter: owed - pay,
    covered,
    nextDue: remaining[0] ? { amount_pence: remaining[0].next, due_date: remaining[0].due_date } : null,
    usualBefore: list.length ? Math.max(...list.map((p) => p.amount_pence)) : 0,
    usualAfter: remaining.length ? Math.max(...remaining.map((p) => p.next)) : 0,
    changes: after.filter((p) => p.next !== p.amount_pence).map((p) => ({ id: p.id, amount_pence: p.next })),
  };
}

/** Why an extra payment can't go ahead, or null. The pay button, the trip function and the demo all use this. */
export function extraProblem(owed: number, amount: number): string | null {
  if (owed <= 0) return "There's nothing left to pay.";
  const min = Math.min(MIN_EXTRA_PENCE, owed);
  if (!Number.isFinite(amount) || Math.round(amount) < min) return `The smallest extra payment is ${gbp(min, { exact: true })}.`;
  if (Math.round(amount) > owed) return `You only have ${gbp(owed, { exact: true })} left to pay.`;
  return null;
}

/** An extra payment that cleared. Records it and reshapes the remaining payments. Safe to call twice for the same Stripe payment. */
export async function applyExtra(store: TripStore, bookingId: string, amount: number, mode: ExtraMode, paymentIntentId: string | null, now = new Date()): Promise<ActionResult> {
  const b = await store.bookingById(bookingId);
  if (!b || b.status !== "active") return { ok: false, error: "That booking isn't active." };
  const payments = await store.paymentsFor(b.id);
  if (paymentIntentId && payments.some((p) => p.stripe_payment_intent_id === paymentIntentId)) return { ok: true, result: "already" };
  const upcoming = payments.filter((p) => p.kind === "instalment" && !p.paid_at && p.status !== "cancelled");
  const plan = planExtra(upcoming.map((p) => ({ id: p.id, amount_pence: p.amount_pence, due_date: p.due_date, late: p.status === "late" })), amount, mode, now);
  if (!plan.pay) return { ok: false, error: "There's nothing left to pay." };
  const at = now.toISOString();
  await store.insertPayments([{ booking_id: b.id, kind: "instalment", amount_pence: plan.pay, due_date: at, paid_at: at, status: "paid", stripe_payment_intent_id: paymentIntentId }]);
  for (const c of plan.changes) {
    if (!c.id) continue;
    await store.updatePayment(c.id, c.amount_pence === 0 ? { status: "cancelled", last_error: null } : { amount_pence: c.amount_pence });
  }
  return { ok: true, result: mode };
}

/** After paying: their boarding pass, stamped, their plan and their mates link. */
export async function bookedPage(store: TripStore, bookingId: string, now = new Date()) {
  const b = await store.bookingById(bookingId);
  if (!b || !b.deposit_paid_at) return { booking: null, pending: !!b && b.status === "pending" };
  const u = await store.tripUniById(b.university_id);
  if (!u || !tripReady(u)) return { booking: null, pending: false };
  const [me] = await store.entrantsById([b.entrant_id]);
  const payments = await store.paymentsFor(b.id);
  const paidAll = (await store.bookingsFor({ universityId: u.id, paidOnly: true })).filter((x) => x.status !== "refunded" && x.deposit_paid_at! <= b.deposit_paid_at!);
  const mates = await store.tripReferralCount(b.entrant_id);
  const money = bookingMoney(b, payments);
  return {
    booking: {
      id: b.id,
      plan: b.plan,
      status: b.status,
      total_pence: b.total_pence,
      friend_discount_pence: b.friend_discount_pence,
      referrer_discount_pence: b.referrer_discount_pence,
      paid_pence: money.paid,
      owed_pence: money.owed,
      upcoming: money.upcoming.map((p) => ({ id: p.id, amount_pence: p.amount_pence, due_date: p.due_date, late: p.status === "late" || new Date(p.due_date) < now })),
      // Everything they'll pay after discounts, and how far along they are: the progress bar.
      due_total_pence: money.paid + money.owed,
      covered_count: payments.filter((p) => p.kind === "instalment" && p.status === "cancelled" && !p.paid_at).length,
      can_pay_extra: b.status === "active" && money.owed >= MIN_EXTRA_PENCE,
    },
    trip: publicTrip(u),
    // Never the private token: anyone holding the booking link would get their giveaway page. Booking saved it on their phone already.
    me: { firstName: me?.first_name ?? "", lastName: me?.last_name ?? "", hasWhatsapp: !!me?.whatsapp, shareCode: me?.referral_code ?? "" },
    spot: paidAll.length + (u.reserved_spots ?? 0),
    of: u.hard_cap_released ? u.hard_cap : u.soft_cap,
    mates,
    leader: await leaderOf(store, u.id),
    daysToGo: daysUntil(departureOf(u), now),
  };
}

/** The giveaway's "my entries" page carries a small board for the uni's trip. */
export async function tripTeaser(store: TripStore, slug: string, now = new Date()) {
  const u = await store.tripUniBySlug(slug);
  if (!u || !tripReady(u)) return null;
  return { slug: u.slug, short: shortUniName(u), creator: creatorFor(u.slug)?.name ?? null, destination: u.destination, spots: await spotsFor(store, u), recent: await recentFor(store, u, now) };
}

// ---------------------------------------------------------------------------
// Desk actions

export type DeskTrip = UniTrip & {
  short: string;
  booked: number;
  spots: Spots;
  hasItinerary: boolean;
  ready: boolean;
  finalDate: string | null;
};

export async function deskTrips(store: TripStore) {
  const [unis, advisors] = await Promise.all([store.tripUnis(), store.advisors()]);
  const trips: DeskTrip[] = await Promise.all(
    unis
      .sort((a, b) => Number(tripReady(b)) - Number(tripReady(a)) || shortUniName(a).localeCompare(shortUniName(b)))
      .map(async (u) => {
        const booked = await store.paidBookingCount(u.id);
        return {
          ...u,
          short: shortUniName(u),
          booked,
          spots: spotsState(u, booked),
          hasItinerary: !!itineraryFor(u),
          ready: tripReady(u),
          finalDate: u.departure_date ? finalBalanceDate(departureOf({ departure_date: u.departure_date })).toISOString() : null,
        };
      }),
  );
  return { trips, advisors: advisors.filter((a) => a.status !== "ended"), itineraries: ITINERARY_KEYS };
}

export type TripPatch = {
  destination?: string;
  itinerary_key?: string | null;
  route?: string;
  trip_days?: number;
  departure_date?: string;
  price_gbp?: number;
  soft_cap?: number;
  hard_cap?: number;
  flights_included?: boolean;
  trip_live?: boolean;
  trip_ambassador_id?: string | null;
};

/** Saves a uni's trip from the desk, with the same checks the old admin form had. */
export async function updateTripSettings(store: TripStore, id: string, p: TripPatch): Promise<ActionResult> {
  const u = await store.tripUniById(id);
  if (!u) return { ok: false, error: "That uni isn't on the list." };
  const patch: Partial<TripFields> = {};
  if (p.destination !== undefined) patch.destination = p.destination.trim().slice(0, 40) || null;
  if (p.itinerary_key !== undefined) patch.itinerary_key = p.itinerary_key && ITINERARY_KEYS.includes(p.itinerary_key) ? p.itinerary_key : null;
  if (p.route !== undefined) patch.route = p.route.split(",").map((s) => s.trim()).filter(Boolean).join(",") || null;
  if (p.trip_days !== undefined) patch.trip_days = Math.max(1, Math.min(60, Math.round(p.trip_days))) || null;
  if (p.departure_date !== undefined) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(p.departure_date) || Number.isNaN(Date.parse(p.departure_date))) return { ok: false, error: "Pick a departure date." };
    patch.departure_date = p.departure_date;
    if (p.trip_days ?? u.trip_days) {
      // Home is the day-by-day plan's last day, when there is one: Mad Monkey's "12 days" is 12 nights, so the plan
      // runs to day 13, the flight home.
      const plan = itineraryFor({ destination: patch.destination ?? u.destination, itinerary_key: patch.itinerary_key !== undefined ? patch.itinerary_key : u.itinerary_key });
      const ret = new Date(`${p.departure_date}T00:00:00Z`);
      ret.setUTCDate(ret.getUTCDate() + (plan?.days.length ?? p.trip_days ?? u.trip_days ?? 0) - 1);
      patch.return_date = ret.toISOString().slice(0, 10);
    }
  }
  if (p.price_gbp !== undefined) {
    const pence = Math.round(p.price_gbp * 100);
    if (!(pence > DEPOSIT_PENCE)) return { ok: false, error: `The price has to be more than the ${gbp(DEPOSIT_PENCE)} deposit.` };
    patch.price_pence = pence;
  }
  const soft = p.soft_cap !== undefined ? Math.max(1, Math.round(p.soft_cap)) : u.soft_cap;
  const hard = p.hard_cap !== undefined ? Math.round(p.hard_cap) : u.hard_cap;
  if (p.soft_cap !== undefined) patch.soft_cap = soft;
  if (p.soft_cap !== undefined || p.hard_cap !== undefined) patch.hard_cap = Math.max(soft, hard);
  if (p.flights_included !== undefined) patch.flights_included = p.flights_included;
  if (p.trip_ambassador_id !== undefined) patch.trip_ambassador_id = p.trip_ambassador_id || null;
  if (p.trip_live !== undefined) patch.trip_live = p.trip_live;
  if (patch.trip_live && !tripReady({ ...u, ...patch, trip_live: true })) {
    return { ok: false, error: u.slug ? "Fill in the destination, route, days, departure date and price before it goes live." : "Give the uni a link name on Giveaway → Unis first." };
  }
  await store.updateTrip(id, patch);
  return { ok: true };
}

/** Releases the extra spots above the soft cap, or takes them back. */
export async function toggleHardCap(store: TripStore, id: string): Promise<ActionResult> {
  const u = await store.tripUniById(id);
  if (!u) return { ok: false, error: "That uni isn't on the list." };
  await store.updateTrip(id, { hard_cap_released: !u.hard_cap_released });
  return { ok: true, result: u.hard_cap_released ? "taken-back" : "released" };
}

export type DeskBooking = {
  id: string;
  name: string;
  email: string | null;
  whatsapp: string | null;
  uni: string;
  universityId: string;
  plan: Plan;
  total_pence: number;
  discounts_pence: number;
  paid_pence: number;
  next: { amount_pence: number; due_date: string } | null;
  status: ReturnType<typeof bookingStatus>;
  lastError: string | null;
  bookedAt: string;
  refunded_pence: number;
};

export async function deskBookings(store: TripStore, universityId?: string) {
  const [bookings, unis] = await Promise.all([store.bookingsFor({ paidOnly: true, ...(universityId ? { universityId } : {}) }), store.tripUnis()]);
  const people = await store.entrantsById(bookings.map((b) => b.entrant_id));
  const now = new Date();
  const rows: DeskBooking[] = await Promise.all(
    bookings.map(async (b) => {
      const payments = await store.paymentsFor(b.id);
      const p = people.find((x) => x.id === b.entrant_id);
      const u = unis.find((x) => x.id === b.university_id);
      const money = bookingMoney(b, payments);
      const next = money.upcoming[0];
      return {
        id: b.id,
        name: p ? `${p.first_name ?? ""} ${p.last_name ?? ""}`.trim() || displayName(p) : "Someone",
        email: p?.email ?? null,
        whatsapp: p?.whatsapp ?? null,
        uni: u ? shortUniName(u) : "",
        universityId: b.university_id,
        plan: b.plan,
        total_pence: b.total_pence,
        discounts_pence: b.friend_discount_pence + b.referrer_discount_pence,
        paid_pence: money.paid,
        next: next ? { amount_pence: next.amount_pence, due_date: next.due_date } : null,
        status: bookingStatus(b, payments, now),
        lastError: payments.find((x) => x.status === "late")?.last_error ?? null,
        bookedAt: b.deposit_paid_at!,
        refunded_pence: b.refunded_pence ?? 0,
      };
    }),
  );
  return { bookings: rows.sort((a, b) => b.bookedAt.localeCompare(a.bookedAt)) };
}

// ---------------------------------------------------------------------------
// Refunds (see /terms; Ewan, 26 Oct 2026). The £50 deposit is kept. Payments towards the balance come back in
// full until the student has paid 35% of their trip (the deposit counts), and never inside 30 days of departure.
// Past either, nothing comes back, and that's when the ambassador's commission is paid. If Mad Monkey cancels,
// everything comes back.

/** How much of the balance payments a student who cancels gets back: all of it, or nothing once they're past
 *  35% of their trip or inside 30 days. */
export function refundShare(daysToGo: number, paidPence = 0, pricePence = 0) {
  if (daysToGo < 30) return 0;
  return pastRefunds(paidPence, pricePence) ? 0 : 1;
}

/** The price a booking's 35% is worked out on: the trip price less a mate's discount, as at checkout. */
export const refundPrice = (b: Pick<Booking, "total_pence" | "friend_discount_pence">) => b.total_pence - b.friend_discount_pence;

/** What a booking's student has paid so far, in pence. */
export const paidSoFar = (payments: Payment[]) =>
  payments.filter((p) => p.paid_at && p.status === "paid").reduce((s, p) => s + p.amount_pence, 0);

export type RefundLine = { payment_intent_id: string; amount_pence: number };
export type RefundQuote = { reason: RefundReason; amount_pence: number; paid_pence: number; share: number; daysToGo: number; lines: RefundLine[] };

/** What goes back to the card, one Stripe payment at a time. Pure: the desk shows it and the refund does it. */
export function refundQuote(payments: Payment[], departure: Date, reason: RefundReason, now = new Date(), pricePence = 0): RefundQuote {
  const daysToGo = daysUntil(departure, now);
  const paid = paidSoFar(payments);
  const share = reason === "mad_monkey" ? 1 : refundShare(daysToGo, paid, pricePence);
  const byIntent = new Map<string, number>();
  for (const p of payments) {
    if (!p.paid_at || p.status !== "paid") continue;
    // The deposit only comes back when Mad Monkey cancels.
    const back = p.kind === "deposit" && reason === "student" ? 0 : Math.floor(p.amount_pence * share);
    if (back > 0 && p.stripe_payment_intent_id) byIntent.set(p.stripe_payment_intent_id, (byIntent.get(p.stripe_payment_intent_id) ?? 0) + back);
  }
  const lines = [...byIntent.entries()].map(([payment_intent_id, amount_pence]) => ({ payment_intent_id, amount_pence }));
  return { reason, amount_pence: lines.reduce((s, l) => s + l.amount_pence, 0), paid_pence: paid, share, daysToGo, lines };
}

/** Both choices for the desk: the student cancelling, or Mad Monkey cancelling. */
export async function refundQuotes(store: TripStore, bookingId: string, now = new Date()) {
  const b = await store.bookingById(bookingId);
  if (!b || b.status !== "active") return { ok: false as const, error: "Only an active booking can be refunded." };
  const u = await store.tripUniById(b.university_id);
  if (!u?.departure_date) return { ok: false as const, error: "That trip isn't set up." };
  const payments = await store.paymentsFor(b.id);
  const departure = departureOf({ departure_date: u.departure_date });
  const price = refundPrice(b);
  return { ok: true as const, student: refundQuote(payments, departure, "student", now, price), mad_monkey: refundQuote(payments, departure, "mad_monkey", now, price) };
}

/**
 * Refunds free the spot, and any ladder rung the refunded mate was holding up
 * drops with them. The ambassador's commission on it is voided. On the desk the
 * money goes back to the card first (trip-admin, through the ALL IN site's
 * Stripe); this records it.
 */
export async function refundBooking(store: TripStore, bookingId: string, reason: RefundReason = "student", now = new Date()): Promise<ActionResult> {
  const b = await store.bookingById(bookingId);
  if (!b || b.status === "refunded") return { ok: false, error: "That booking is already refunded." };
  const u = await store.tripUniById(b.university_id);
  const at = now.toISOString();
  const payments = await store.paymentsFor(b.id);
  const quote = u?.departure_date ? refundQuote(payments, departureOf({ departure_date: u.departure_date }), reason, now, refundPrice(b)) : null;
  await store.updateBooking(b.id, { status: "refunded", refunded_pence: quote?.amount_pence ?? 0, refund_reason: reason });
  for (const p of payments) if (!p.paid_at) await store.updatePayment(p.id, { status: "cancelled" });
  await store.voidCommission(b.id, at);
  const ref = await store.referralFor("trip", b.entrant_id);
  if (ref && ref.status === "confirmed") {
    await store.updateReferral(ref.id, { status: "voided" });
    const referrerBooking = (await store.bookingsFor({ entrantId: ref.referrer_id, paidOnly: true })).find((x) => x.status === "active");
    if (referrerBooking) await recalcBooking(store, referrerBooking.id);
  }
  return { ok: true, result: gbp(quote?.amount_pence ?? 0, { exact: true }) };
}

/** Who has brought the most mates at each uni. The top spot goes free. */
export async function deskLadders(store: TripStore) {
  const unis = (await store.tripUnis()).filter(tripReady);
  return {
    ladders: await Promise.all(
      unis.map(async (u) => {
        const rows = await store.tripLeaders(u.id, 10);
        const people = await store.entrantsById(rows.map((r) => r.entrant_id));
        return {
          uni: shortUniName(u),
          rows: rows.map((r) => {
            const p = people.find((x) => x.id === r.entrant_id);
            const rung = rungFor(r.mates);
            // The free rung waives the balance on its own; their deposit is refunded by hand.
            return { name: p ? displayName(p) : "Someone", mates: r.mates, rung: rung?.you ?? null, free: !!rung?.free };
          }),
        };
      }),
    ),
  };
}

/** What each uni's ambassador has earned from their uni's trip: $50 of commission per booking in total (shared
 *  with the ambassador), when each becomes payable, and what's been paid. */
export async function deskCommissions(store: TripStore, now = new Date()) {
  const [all, advisors, unis] = await Promise.all([store.commissions(), store.advisors(), store.tripUnis()]);
  const [bookings, payments] = await Promise.all([
    Promise.all(all.map((c) => store.bookingById(c.booking_id))),
    Promise.all(all.map((c) => store.paymentsFor(c.booking_id))),
  ]);
  const people = await store.entrantsById(bookings.filter((b): b is Booking => !!b).map((b) => b.entrant_id));
  type Row = { id: string; student: string; at: string; status: Commission["status"]; state: CommissionState; payableFrom: string | null; paidAt: string | null; usd: number };
  const byAdvisor = new Map<string, { name: string; uni: string; earned: number; usd: number; ready: number; paid: number; rows: Row[] }>();
  for (const [i, c] of all.entries()) {
    const a = advisors.find((x) => x.id === c.advisor_id);
    const u = unis.find((x) => x.id === c.university_id);
    const b = bookings[i];
    const p = b ? people.find((x) => x.id === b.entrant_id) : undefined;
    const row = byAdvisor.get(c.advisor_id) ?? { name: a?.name ?? "Ambassador", uni: u ? shortUniName(u) : "", earned: 0, usd: 0, ready: 0, paid: 0, rows: [] };
    // Payable once the student's past 35% of their trip, or 30 days out, whichever comes first.
    const state = commissionState(c, u?.departure_date ?? null, now, b ? { paid_pence: paidSoFar(payments[i] ?? []), price_pence: refundPrice(b) } : null);
    if (c.status !== "voided") {
      row.earned += 1;
      row.usd += c.amount_usd;
    }
    if (state === "ready") row.ready += 1;
    if (state === "paid") row.paid += 1;
    row.rows.push({ id: c.id, student: p ? displayName(p) : "Someone", at: c.earned_at, status: c.status, state, payableFrom: u?.departure_date ? payableFrom(u.departure_date).toISOString() : null, paidAt: c.paid_at, usd: c.amount_usd });
    byAdvisor.set(c.advisor_id, row);
  }
  return { commissions: [...byAdvisor.entries()].map(([advisorId, v]) => ({ advisorId, ...v, rows: v.rows.sort((x, y) => y.at.localeCompare(x.at)) })) };
}

/** Commission sent by bank transfer: marks each one paid. Only "earned" commission changes. */
export async function markCommissionsPaid(store: TripStore, ids: string[], now = new Date()): Promise<ActionResult> {
  const clean = ids.filter((id) => typeof id === "string" && /^[\w-]{1,64}$/.test(id)).slice(0, 200);
  if (!clean.length) return { ok: false, error: "Pick the commission to mark as paid." };
  for (const id of clean) await store.markCommissionPaid(id, now.toISOString());
  return { ok: true, result: `${clean.length}` };
}
