// An in-memory store with the same shape as the database. Runs the rule tests,
// and backs the local demo mode so the student pages and the desk can be
// clicked through before anything is deployed.

import type { Draw, Entrant, Entry, NewDraw, NewEntrant, NewEntry, NewReferral, Referral, Uni } from "./giveaway.ts";
import type { EntrantFilter, GiveawayDeskStore } from "./desk.ts";
import { TRIP_EMAIL_STEPS, type Advisor, type Booking, type Commission, type NewBooking, type NewCommission, type NewPayment, type Payment, type TripFields, type TripStore, type UniTrip } from "./trip.ts";

export type MemoryData = {
  unis: UniTrip[];
  entrants: Entrant[];
  entries: Entry[];
  referrals: Referral[];
  draws: Draw[];
  bookings: Booking[];
  payments: Payment[];
  commissions: Commission[];
  advisors: Advisor[];
  settings?: Record<string, unknown>;
};

export function emptyData(): MemoryData {
  return { unis: [], entrants: [], entries: [], referrals: [], draws: [], bookings: [], payments: [], commissions: [], advisors: [] };
}

/** A uni row with no trip set up yet. */
export function blankTrip(): TripFields {
  return {
    destination: null,
    itinerary_key: null,
    route: null,
    trip_days: null,
    departure_date: null,
    return_date: null,
    price_pence: null,
    soft_cap: 30,
    hard_cap: 40,
    hard_cap_released: false,
    reserved_spots: 0,
    flights_included: false,
    trip_live: false,
    trip_ambassador_id: null,
  };
}

let counter = 0;
function id() {
  counter += 1;
  return `${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export class MemoryStore implements GiveawayDeskStore, TripStore {
  constructor(public data: MemoryData = emptyData(), private onChange: () => void = () => {}) {}

  private live(entrantId: string) {
    return this.data.entries.filter((e) => e.entrant_id === entrantId && !e.voided_at);
  }

  async liveUnis() {
    return this.data.unis.filter((u) => u.giveaway_live);
  }
  async uniBySlug(slug: string) {
    return this.data.unis.find((u) => u.slug === slug) ?? null;
  }
  async entrantBy(field: "id" | "token" | "whatsapp" | "referral_code" | "instagram_handle" | "email_normalised", value: string) {
    return this.data.entrants.find((e) => e[field] === value) ?? null;
  }
  async entrantsDuePack(universityIds: string[], enteredBy: Date, limit: number) {
    return this.data.entrants
      .filter((e) => universityIds.includes(e.university_id) && e.entered_at && e.entered_at <= enteredBy.toISOString() && e.email && !e.pack_emailed_at)
      .sort((a, b) => a.entered_at!.localeCompare(b.entered_at!))
      .slice(0, limit);
  }
  async markPackEmailed(entrantId: string, emailNormalised: string | null, at: string) {
    for (const e of this.data.entrants) if (e.id === entrantId || (emailNormalised && e.email_normalised === emailNormalised && !e.pack_emailed_at)) e.pack_emailed_at = at;
    this.onChange();
  }
  async entrantsDueTripEmail(universityIds: string[], lastBy: Date, limit: number) {
    const last = (e: Entrant) => e.trip_emailed_at ?? e.pack_emailed_at ?? "";
    return this.data.entrants
      .filter((e) => universityIds.includes(e.university_id) && e.email && e.pack_emailed_at && !e.trip_emails_off && (e.trip_emails_sent ?? 0) < TRIP_EMAIL_STEPS && last(e) <= lastBy.toISOString())
      .sort((a, b) => last(a).localeCompare(last(b)))
      .slice(0, limit);
  }
  async markTripEmailed(entrantId: string, emailNormalised: string | null, step: number, at: string) {
    for (const e of this.data.entrants)
      if (e.id === entrantId || (emailNormalised && e.email_normalised === emailNormalised && (e.trip_emails_sent ?? 0) < step)) Object.assign(e, { trip_emails_sent: step, trip_emailed_at: at });
    this.onChange();
  }
  async entrantsDueChristmasEmail(universityIds: string[], lastBy: Date, limit: number) {
    const last = (e: Entrant) => e.trip_emailed_at ?? e.pack_emailed_at ?? "";
    return this.data.entrants
      .filter((e) => universityIds.includes(e.university_id) && e.email && e.pack_emailed_at && !e.trip_emails_off && last(e) <= lastBy.toISOString())
      .sort((a, b) => last(a).localeCompare(last(b)))
      .slice(0, limit);
  }
  async markChristmasEmailed(entrantId: string, emailNormalised: string | null, at: string) {
    for (const e of this.data.entrants) if (e.id === entrantId || (emailNormalised && e.email_normalised === emailNormalised)) e.trip_emailed_at = at;
    this.onChange();
  }
  async setTripEmailsOff(entrantId: string, off: boolean) {
    const e = this.data.entrants.find((x) => x.id === entrantId);
    if (e) e.trip_emails_off = off;
    this.onChange();
  }
  async bookingsToNudge(from: Date, to: Date, limit: number) {
    return this.data.bookings
      .filter((b) => b.status === "pending" && !b.deposit_paid_at && !b.nudged_at && b.created_at >= from.toISOString() && b.created_at <= to.toISOString())
      .sort((a, b) => a.created_at.localeCompare(b.created_at))
      .slice(0, limit);
  }
  async bookingsToCrewEmail(since: Date, limit: number) {
    return this.data.bookings
      .filter((b) => b.status === "active" && b.deposit_paid_at && b.deposit_paid_at >= since.toISOString() && !b.crew_emailed_at)
      .sort((a, b) => a.deposit_paid_at!.localeCompare(b.deposit_paid_at!))
      .slice(0, limit);
  }
  async markTripViewed(entrantId: string, at: string) {
    const e = this.data.entrants.find((x) => x.id === entrantId);
    if (e) e.trip_viewed_at = at;
    this.onChange();
  }
  async setting(key: string) {
    return this.data.settings?.[key] ?? null;
  }
  async setSetting(key: string, value: unknown) {
    this.data.settings = { ...this.data.settings, [key]: value };
    this.onChange();
  }
  async salesRows(universityIds: string[]) {
    return this.data.entrants.filter((e) => universityIds.includes(e.university_id));
  }
  async entrantsById(ids: string[]) {
    return this.data.entrants.filter((e) => ids.includes(e.id));
  }
  async entrantsFromIpSince(ip: string, since: Date) {
    return this.data.entrants.filter((e) => e.ip === ip && new Date(e.created_at) > since).length;
  }
  async insertEntrant(e: NewEntrant) {
    if (this.data.entrants.some((x) => (e.whatsapp && x.whatsapp === e.whatsapp) || (e.referral_code && x.referral_code === e.referral_code))) return "taken" as const;
    const row: Entrant = { ...e, id: id(), created_at: (e as Partial<Entrant>).created_at ?? e.entered_at ?? new Date().toISOString() };
    this.data.entrants.push(row);
    this.onChange();
    return row;
  }
  async updateEntrant(entrantId: string, patch: Partial<NewEntrant>) {
    const e = this.data.entrants.find((x) => x.id === entrantId);
    if (e) Object.assign(e, patch);
    this.onChange();
  }
  async insertEntries(rows: NewEntry[]) {
    for (const r of rows) this.data.entries.push({ ...r, id: id(), voided_at: null, created_at: r.created_at ?? new Date().toISOString() });
    this.onChange();
  }
  async liveEntries(entrantId: string) {
    return this.live(entrantId);
  }
  async allEntries(entrantId: string) {
    return this.data.entries.filter((e) => e.entrant_id === entrantId);
  }
  async insertReferral(r: NewReferral) {
    const row: Referral = { ...r, id: id(), created_at: r.confirmed_at ?? new Date().toISOString() };
    this.data.referrals.push(row);
    this.onChange();
    return row;
  }
  async uniSignups(month: string) {
    const counts = new Map<string, number>();
    for (const e of this.data.entries) {
      if (e.source !== "entered" || e.draw_month !== month || e.voided_at) continue;
      const id = this.data.entrants.find((p) => p.id === e.entrant_id)?.university_id;
      if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
    }
    return [...counts.entries()].map(([university_id, signups]) => ({ university_id, signups }));
  }
  async referralLeaders(universityId: string, term: string, limit: number) {
    const atUni = new Set(this.data.entrants.filter((e) => e.university_id === universityId).map((e) => e.id));
    const counts = new Map<string, { mates: number; first: string }>();
    for (const e of this.data.entries) {
      if (e.source !== "referral" || e.term !== term || e.voided_at || !atUni.has(e.entrant_id)) continue;
      const c = counts.get(e.entrant_id) ?? { mates: 0, first: e.created_at };
      c.mates += 1;
      if (e.created_at < c.first) c.first = e.created_at;
      counts.set(e.entrant_id, c);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1].mates - a[1].mates || a[1].first.localeCompare(b[1].first))
      .slice(0, limit)
      .map(([entrant_id, c]) => ({ entrant_id, mates: c.mates }));
  }

  async drawPool(universityId: string | null, enteredBy: Date) {
    return this.data.entrants
      .filter((e) => e.entered_at && new Date(e.entered_at) <= enteredBy && (!universityId || e.university_id === universityId))
      .map((e) => ({ ...e, entries: this.live(e.id) }));
  }
  async insertDraw(d: NewDraw) {
    const row: Draw = { ...d, id: id(), created_at: new Date().toISOString(), confirmed_at: null, note: null };
    this.data.draws.push(row);
    this.onChange();
    return row;
  }
  async drawById(drawId: string) {
    return this.data.draws.find((d) => d.id === drawId) ?? null;
  }
  async drawsFor(kind: Draw["kind"], period: string, universityId: string | null) {
    return this.data.draws.filter((d) => d.kind === kind && d.period === period && d.university_id === universityId);
  }
  async drawsInPeriod(kind: Draw["kind"], period: string) {
    return this.data.draws.filter((d) => d.kind === kind && d.period === period);
  }
  async updateDraw(drawId: string, patch: Partial<Pick<Draw, "status" | "confirmed_at" | "note">>) {
    const d = this.data.draws.find((x) => x.id === drawId);
    if (d) Object.assign(d, patch);
    this.onChange();
  }

  async allUnis() {
    return this.data.unis;
  }
  async updateUni(uniId: string, patch: Partial<Pick<Uni, "slug" | "giveaway_live" | "giveaway_opened_at">>) {
    if (patch.slug && this.data.unis.some((u) => u.slug === patch.slug && u.id !== uniId)) return "slug-taken" as const;
    const u = this.data.unis.find((x) => x.id === uniId);
    if (u) Object.assign(u, patch);
    this.onChange();
    return "ok" as const;
  }
  async listEntrants(f: EntrantFilter & { limit: number; offset: number }) {
    const q = f.q?.trim().toLowerCase().replace(/^@/, "");
    const digits = q?.replace(/[\s+]/g, "").replace(/^0/, "");
    // The giveaway's list: people who entered (trip-only bookers live on the Uni trips page).
    const rows = this.data.entrants
      .filter((e) => e.entered_at && (!f.universityId || e.university_id === f.universityId) && (!f.toMessage || !e.messaged_at))
      .filter((e) => !q || [e.first_name, e.instagram_handle, e.referral_code].some((v) => v?.toLowerCase().includes(q)) || (!!digits && !!e.whatsapp?.includes(digits)))
      .sort((a, b) => (f.toMessage ? a.created_at.localeCompare(b.created_at) : b.created_at.localeCompare(a.created_at)));
    return { rows: rows.slice(f.offset, f.offset + f.limit).map((e) => ({ ...e, entries: this.live(e.id) })), total: rows.length };
  }
  async referralsBy(entrantId: string) {
    return this.data.referrals.filter((r) => r.referrer_id === entrantId && r.kind === "giveaway");
  }
  async referralById(referralId: string) {
    return this.data.referrals.find((r) => r.id === referralId) ?? null;
  }
  async voidReferral(referralId: string, at: string) {
    const r = this.data.referrals.find((x) => x.id === referralId);
    if (r) r.status = "voided";
    for (const e of this.data.entries) if (e.referral_id === referralId && !e.voided_at) e.voided_at = at;
    this.onChange();
  }
  async entryById(entryId: string) {
    return this.data.entries.find((e) => e.id === entryId) ?? null;
  }
  async voidEntry(entryId: string, at: string) {
    const e = this.data.entries.find((x) => x.id === entryId);
    if (e && !e.voided_at) e.voided_at = at;
    this.onChange();
  }
  async recentDraws(limit: number) {
    return [...this.data.draws].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
  }
  async uniCounts(since: Date) {
    return this.data.unis.map((u) => {
      const people = this.data.entrants.filter((e) => e.university_id === u.id && e.entered_at);
      return {
        university_id: u.id,
        entrants: people.length,
        this_week: people.filter((e) => new Date(e.entered_at!) >= since).length,
        to_message: people.filter((e) => !e.messaged_at).length,
      };
    });
  }
  async sourceCounts(universityId: string | null) {
    const counts = new Map<string | null, number>();
    for (const e of this.data.entrants) if (e.entered_at && (!universityId || e.university_id === universityId)) counts.set(e.source, (counts.get(e.source) ?? 0) + 1);
    return [...counts.entries()].map(([source, entrants]) => ({ source, entrants })).sort((a, b) => b.entrants - a.entrants);
  }

  // --- The uni trip -------------------------------------------------------

  private paid(b: Booking) {
    return !!b.deposit_paid_at && b.status !== "refunded";
  }
  async tripUnis() {
    return this.data.unis;
  }
  async tripUniBySlug(slug: string) {
    return this.data.unis.find((u) => u.slug === slug) ?? null;
  }
  async tripUniById(uniId: string) {
    return this.data.unis.find((u) => u.id === uniId) ?? null;
  }
  async updateTrip(uniId: string, patch: Partial<TripFields>) {
    const u = this.data.unis.find((x) => x.id === uniId);
    if (u) Object.assign(u, patch);
    this.onChange();
  }
  async paidBookingCount(universityId: string, since?: Date) {
    return this.data.bookings.filter((b) => b.university_id === universityId && this.paid(b) && (!since || new Date(b.deposit_paid_at!) >= since)).length;
  }
  async bookingById(bookingId: string) {
    return this.data.bookings.find((b) => b.id === bookingId) ?? null;
  }
  async bookingsFor(f: { entrantId?: string; universityId?: string; paidOnly?: boolean }) {
    return this.data.bookings.filter(
      (b) => (!f.entrantId || b.entrant_id === f.entrantId) && (!f.universityId || b.university_id === f.universityId) && (!f.paidOnly || !!b.deposit_paid_at),
    );
  }
  async insertBooking(b: NewBooking) {
    const row: Booking = { refunded_pence: 0, refund_reason: null, ...b, id: id(), created_at: new Date().toISOString() };
    this.data.bookings.push(row);
    this.onChange();
    return row;
  }
  async updateBooking(bookingId: string, patch: Partial<NewBooking>) {
    const b = this.data.bookings.find((x) => x.id === bookingId);
    if (b) Object.assign(b, patch);
    this.onChange();
  }
  async paymentsFor(bookingId: string) {
    return this.data.payments.filter((p) => p.booking_id === bookingId).sort((a, b) => a.due_date.localeCompare(b.due_date));
  }
  async insertPayments(rows: NewPayment[]) {
    for (const r of rows) this.data.payments.push({ stripe_payment_intent_id: null, ...r, id: id(), attempts: 0, last_error: null, created_at: new Date().toISOString() });
    this.onChange();
  }
  async updatePayment(paymentId: string, patch: Partial<Omit<Payment, "id" | "booking_id" | "created_at">>) {
    const p = this.data.payments.find((x) => x.id === paymentId);
    if (p) Object.assign(p, patch);
    this.onChange();
  }
  async duePayments(before: Date) {
    const active = new Set(this.data.bookings.filter((b) => b.status === "active").map((b) => b.id));
    return this.data.payments.filter((p) => active.has(p.booking_id) && !p.paid_at && (p.status === "scheduled" || p.status === "late") && new Date(p.due_date) <= before);
  }
  async referralFor(kind: "giveaway" | "trip", refereeId: string) {
    return this.data.referrals.find((r) => r.kind === kind && r.referee_id === refereeId) ?? null;
  }
  async updateReferral(referralId: string, patch: Partial<Pick<Referral, "status" | "confirmed_at">>) {
    const r = this.data.referrals.find((x) => x.id === referralId);
    if (r) Object.assign(r, patch);
    this.onChange();
  }
  async tripReferralCount(referrerId: string) {
    return this.data.referrals.filter((r) => r.kind === "trip" && r.referrer_id === referrerId && r.status === "confirmed").length;
  }
  async tripLeaders(universityId: string, limit: number) {
    const atUni = new Set(this.data.entrants.filter((e) => e.university_id === universityId).map((e) => e.id));
    const counts = new Map<string, { mates: number; first: string }>();
    for (const r of this.data.referrals) {
      if (r.kind !== "trip" || r.status !== "confirmed" || !atUni.has(r.referrer_id)) continue;
      const c = counts.get(r.referrer_id) ?? { mates: 0, first: r.confirmed_at ?? r.created_at };
      c.mates += 1;
      counts.set(r.referrer_id, c);
    }
    return [...counts.entries()]
      .sort((a, b) => b[1].mates - a[1].mates || a[1].first.localeCompare(b[1].first))
      .slice(0, limit)
      .map(([entrant_id, c]) => ({ entrant_id, mates: c.mates }));
  }
  async insertCommission(c: NewCommission) {
    if (this.data.commissions.some((x) => x.booking_id === c.booking_id)) return;
    this.data.commissions.push({ ...c, id: id(), voided_at: null, paid_at: null });
    this.onChange();
  }
  async voidCommission(bookingId: string, at: string) {
    for (const c of this.data.commissions) if (c.booking_id === bookingId && c.status === "earned") Object.assign(c, { status: "voided", voided_at: at });
    this.onChange();
  }
  async markCommissionPaid(id: string, at: string) {
    for (const c of this.data.commissions) if (c.id === id && c.status === "earned") Object.assign(c, { status: "paid", paid_at: at });
    this.onChange();
  }
  async commissions() {
    return this.data.commissions;
  }
  async advisors() {
    return this.data.advisors;
  }
}
