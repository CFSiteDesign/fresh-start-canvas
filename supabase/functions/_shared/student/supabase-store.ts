// The student sites' store on the database (the giveaway and the uni trip),
// for the edge functions. Uses the service role, so it can read what students
// can't. Never import this from the browser.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

import type { EntrantFilter, GiveawayDeskStore } from "./desk.ts";
import type { Draw, DrawKind, Entrant, Entry, NewDraw, NewEntrant, NewEntry, NewReferral, Referral, Uni } from "./giveaway.ts";
import { TRIP_EMAIL_STEPS, type Advisor, type Booking, type SalesRow, type Commission, type NewBooking, type NewCommission, type NewPayment, type Payment, type TripFields, type TripStore, type UniTrip } from "./trip.ts";

// Every column of a uni, not a list: a database that hasn't had the newest migration yet (giveaway_opened_at, from
// 20261116100000_double_week.sql) still answers, and the double week just doesn't start until it has.
const UNI_COLUMNS = "*";
const TRIP_COLUMNS = "*";
// PostgREST hands back at most 1000 rows at a time.
const PAGE = 1000;

function must<T>(r: { data: unknown; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message);
  return r.data as T;
}

/** Letters, digits and the few symbols a name, handle or number uses; nothing that breaks a filter. */
function safeSearch(q: string) {
  return q.replace(/[^\p{L}\d._@+ -]/gu, "").trim().slice(0, 60);
}

export class SupabaseStudentStore implements GiveawayDeskStore, TripStore {
  constructor(private db: SupabaseClient, private userId: string | null = null) {}

  async liveUnis() {
    return must<Uni[]>(await this.db.from("universities").select(UNI_COLUMNS).eq("giveaway_live", true).order("name"));
  }
  async uniBySlug(slug: string) {
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
    return must<Uni | null>(await this.db.from("universities").select(UNI_COLUMNS).eq("slug", slug).maybeSingle());
  }
  async entrantBy(field: "id" | "token" | "whatsapp" | "referral_code" | "instagram_handle" | "email_normalised", value: string) {
    // Emails aren't unique in the table (a trip booking and a giveaway entry can share one): take the first.
    return must<Entrant | null>(await this.db.from("entrants").select("*").eq(field, value).order("created_at").limit(1).maybeSingle());
  }
  async entrantsDuePack(universityIds: string[], enteredBy: Date, limit: number) {
    if (!universityIds.length) return [];
    return must<Entrant[]>(
      await this.db
        .from("entrants")
        .select("*")
        .in("university_id", universityIds)
        .not("entered_at", "is", null)
        .lte("entered_at", enteredBy.toISOString())
        .not("email", "is", null)
        .is("pack_emailed_at", null)
        .order("entered_at")
        .limit(limit),
    );
  }
  async markPackEmailed(entrantId: string, emailNormalised: string | null, at: string) {
    must(await this.db.from("entrants").update({ pack_emailed_at: at }).eq("id", entrantId));
    if (emailNormalised) must(await this.db.from("entrants").update({ pack_emailed_at: at }).eq("email_normalised", emailNormalised).is("pack_emailed_at", null));
  }
  async entrantsDueTripEmail(universityIds: string[], lastBy: Date, limit: number) {
    if (!universityIds.length) return [];
    const by = lastBy.toISOString();
    return must<Entrant[]>(
      await this.db
        .from("entrants")
        .select("*")
        .in("university_id", universityIds)
        .not("email", "is", null)
        .not("pack_emailed_at", "is", null)
        .eq("trip_emails_off", false)
        .lt("trip_emails_sent", TRIP_EMAIL_STEPS)
        .or(`and(trip_emailed_at.is.null,pack_emailed_at.lte.${by}),trip_emailed_at.lte.${by}`)
        .order("trip_emailed_at", { ascending: true, nullsFirst: true })
        .order("pack_emailed_at", { ascending: true })
        .limit(limit),
    );
  }
  async markTripEmailed(entrantId: string, emailNormalised: string | null, step: number, at: string) {
    must(await this.db.from("entrants").update({ trip_emails_sent: step, trip_emailed_at: at }).eq("id", entrantId));
    if (emailNormalised) must(await this.db.from("entrants").update({ trip_emails_sent: step, trip_emailed_at: at }).eq("email_normalised", emailNormalised).lt("trip_emails_sent", step));
  }
  async entrantsDueChristmasEmail(universityIds: string[], lastBy: Date, limit: number) {
    if (!universityIds.length) return [];
    const by = lastBy.toISOString();
    return must<Entrant[]>(
      await this.db
        .from("entrants")
        .select("*")
        .in("university_id", universityIds)
        .not("email", "is", null)
        .not("pack_emailed_at", "is", null)
        .eq("trip_emails_off", false)
        .or(`and(trip_emailed_at.is.null,pack_emailed_at.lte.${by}),trip_emailed_at.lte.${by}`)
        .order("trip_emailed_at", { ascending: true, nullsFirst: true })
        .order("pack_emailed_at", { ascending: true })
        .limit(limit),
    );
  }
  async markChristmasEmailed(entrantId: string, emailNormalised: string | null, at: string) {
    must(await this.db.from("entrants").update({ trip_emailed_at: at }).eq("id", entrantId));
    if (emailNormalised) must(await this.db.from("entrants").update({ trip_emailed_at: at }).eq("email_normalised", emailNormalised));
  }
  async setTripEmailsOff(entrantId: string, off: boolean) {
    must(await this.db.from("entrants").update({ trip_emails_off: off }).eq("id", entrantId));
  }
  async bookingsToNudge(from: Date, to: Date, limit: number) {
    return must<Booking[]>(
      await this.db
        .from("trip_bookings")
        .select("*")
        .eq("status", "pending")
        .is("deposit_paid_at", null)
        .is("nudged_at", null)
        .gte("created_at", from.toISOString())
        .lte("created_at", to.toISOString())
        .order("created_at", { ascending: true })
        .limit(limit),
    );
  }
  async bookingsToCrewEmail(since: Date, limit: number) {
    return must<Booking[]>(
      await this.db
        .from("trip_bookings")
        .select("*")
        .eq("status", "active")
        .gte("deposit_paid_at", since.toISOString())
        .is("crew_emailed_at", null)
        .order("deposit_paid_at", { ascending: true })
        .limit(limit),
    );
  }
  async markTripViewed(entrantId: string, at: string) {
    must(await this.db.from("entrants").update({ trip_viewed_at: at }).eq("id", entrantId));
  }
  async setting(key: string) {
    const row = must<{ value: unknown } | null>(await this.db.from("settings").select("value").eq("key", key).maybeSingle());
    return row?.value ?? null;
  }
  async setSetting(key: string, value: unknown) {
    must(await this.db.from("settings").upsert({ key, value, updated_at: new Date().toISOString() }));
  }
  async salesRows(universityIds: string[]) {
    if (!universityIds.length) return [];
    const out: SalesRow[] = [];
    // A page at a time: the API stops at 1,000 rows.
    for (let from = 0; ; from += 1000) {
      const page = must<SalesRow[]>(
        await this.db
          .from("entrants")
          .select("id, university_id, first_name, last_name, whatsapp, email, token, referred_by, entered_at, trip_emails_sent, trip_emails_off, trip_viewed_at")
          .in("university_id", universityIds)
          .order("created_at", { ascending: true })
          .range(from, from + 999),
      );
      out.push(...page);
      if (page.length < 1000) return out;
    }
  }
  async entrantsById(ids: string[]) {
    if (!ids.length) return [];
    return must<Entrant[]>(await this.db.from("entrants").select("*").in("id", [...new Set(ids)]));
  }
  async entrantsFromIpSince(ip: string, since: Date) {
    const { count, error } = await this.db.from("entrants").select("id", { count: "exact", head: true }).eq("ip", ip).gt("created_at", since.toISOString());
    if (error) throw new Error(error.message);
    return count ?? 0;
  }
  async insertEntrant(e: NewEntrant) {
    const { data, error } = await this.db.from("entrants").insert(e).select("*").single();
    if (error?.code === "23505") return "taken" as const;
    if (error) throw new Error(error.message);
    return data as Entrant;
  }
  async updateEntrant(id: string, patch: Partial<NewEntrant>) {
    must(await this.db.from("entrants").update(patch).eq("id", id));
  }
  async insertEntries(rows: NewEntry[]) {
    if (rows.length) must(await this.db.from("entries").insert(rows));
  }
  async liveEntries(entrantId: string) {
    return must<Entry[]>(await this.db.from("entries").select("*").eq("entrant_id", entrantId).is("voided_at", null));
  }
  async allEntries(entrantId: string) {
    return must<Entry[]>(await this.db.from("entries").select("*").eq("entrant_id", entrantId).order("created_at", { ascending: false }));
  }
  async insertReferral(r: NewReferral) {
    return must<Referral>(await this.db.from("referrals").insert(r).select("*").single());
  }
  async referralLeaders(universityId: string, term: string, limit: number) {
    const rows = must<{ entrant_id: string; mates: number | string }[]>(await this.db.rpc("giveaway_leaders", { uni: universityId, term_key: term, lim: limit }));
    return rows.map((r) => ({ entrant_id: r.entrant_id, mates: Number(r.mates) }));
  }

  async uniSignups(month: string) {
    const counts = new Map<string, number>();
    for (let from = 0; ; from += PAGE) {
      const rows = must<{ entrants: { university_id: string | null } | null }[]>(
        await this.db.from("entries").select("entrants!inner(university_id)").eq("source", "entered").eq("draw_month", month).is("voided_at", null).order("id").range(from, from + PAGE - 1),
      );
      for (const r of rows) {
        const id = r.entrants?.university_id;
        if (id) counts.set(id, (counts.get(id) ?? 0) + 1);
      }
      if (rows.length < PAGE) break;
    }
    return [...counts.entries()].map(([university_id, signups]) => ({ university_id, signups }));
  }

  async drawPool(universityId: string | null, enteredBy: Date) {
    const out: (Entrant & { entries: Entry[] })[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = this.db.from("entrants").select("*, entries(*)").not("entered_at", "is", null).lte("entered_at", enteredBy.toISOString()).order("id").range(from, from + PAGE - 1);
      if (universityId) q = q.eq("university_id", universityId);
      const rows = must<(Entrant & { entries: Entry[] })[]>(await q);
      out.push(...rows.map((r) => ({ ...r, entries: (r.entries ?? []).filter((e) => !e.voided_at) })));
      if (rows.length < PAGE) return out;
    }
  }
  async insertDraw(d: NewDraw) {
    return must<Draw>(await this.db.from("draws").insert({ ...d, drawn_by: this.userId }).select("*").single());
  }
  async drawById(id: string) {
    return must<Draw | null>(await this.db.from("draws").select("*").eq("id", id).maybeSingle());
  }
  async drawsFor(kind: DrawKind, period: string, universityId: string | null) {
    let q = this.db.from("draws").select("*").eq("kind", kind).eq("period", period);
    q = universityId ? q.eq("university_id", universityId) : q.is("university_id", null);
    return must<Draw[]>(await q);
  }
  async drawsInPeriod(kind: DrawKind, period: string) {
    return must<Draw[]>(await this.db.from("draws").select("*").eq("kind", kind).eq("period", period));
  }
  async updateDraw(id: string, patch: Partial<Pick<Draw, "status" | "confirmed_at" | "note">>) {
    must(await this.db.from("draws").update(patch).eq("id", id));
  }

  async allUnis() {
    return must<Uni[]>(await this.db.from("universities").select(UNI_COLUMNS).order("name"));
  }
  async updateUni(id: string, patch: Partial<Pick<Uni, "slug" | "giveaway_live" | "giveaway_opened_at">>) {
    let { error } = await this.db.from("universities").update(patch).eq("id", id);
    // Before 20261116100000_double_week.sql there's no giveaway_opened_at: open the giveaway anyway.
    if (error && "giveaway_opened_at" in patch && /giveaway_opened_at/.test(error.message)) {
      const { giveaway_opened_at: _, ...rest } = patch;
      ({ error } = await this.db.from("universities").update(rest).eq("id", id));
    }
    if (error?.code === "23505") return "slug-taken" as const;
    if (error) throw new Error(error.message);
    return "ok" as const;
  }
  async listEntrants(f: EntrantFilter & { limit: number; offset: number }) {
    let q = this.db
      .from("entrants")
      .select("*, entries(*)", { count: "exact" })
      // The giveaway's list: people who entered (trip-only bookers live on the Uni trips page).
      .not("entered_at", "is", null)
      .order("created_at", { ascending: !!f.toMessage })
      .range(f.offset, f.offset + f.limit - 1);
    if (f.universityId) q = q.eq("university_id", f.universityId);
    if (f.toMessage) q = q.is("messaged_at", null);
    const term = f.q ? safeSearch(f.q.replace(/^@/, "")) : "";
    if (term) {
      const digits = term.replace(/[\s+]/g, "").replace(/^0/, "");
      const ors = [`first_name.ilike.%${term}%`, `instagram_handle.ilike.%${term.toLowerCase()}%`, `referral_code.ilike.%${term}%`, `email_normalised.ilike.%${term.toLowerCase()}%`];
      if (/^\d{3,}$/.test(digits)) ors.push(`whatsapp.ilike.%${digits}%`);
      q = q.or(ors.join(","));
    }
    const { data, error, count } = await q;
    if (error) throw new Error(error.message);
    const rows = (data ?? []) as (Entrant & { entries: Entry[] })[];
    return { rows: rows.map((r) => ({ ...r, entries: (r.entries ?? []).filter((e) => !e.voided_at) })), total: count ?? rows.length };
  }
  async referralsBy(entrantId: string) {
    return must<Referral[]>(await this.db.from("referrals").select("*").eq("referrer_id", entrantId).eq("kind", "giveaway").order("created_at", { ascending: false }));
  }
  async referralById(id: string) {
    return must<Referral | null>(await this.db.from("referrals").select("*").eq("id", id).maybeSingle());
  }
  async voidReferral(id: string, at: string) {
    must(await this.db.from("referrals").update({ status: "voided" }).eq("id", id));
    must(await this.db.from("entries").update({ voided_at: at }).eq("referral_id", id).is("voided_at", null));
  }
  async entryById(id: string) {
    return must<Entry | null>(await this.db.from("entries").select("*").eq("id", id).maybeSingle());
  }
  async voidEntry(id: string, at: string) {
    must(await this.db.from("entries").update({ voided_at: at }).eq("id", id).is("voided_at", null));
  }
  async recentDraws(limit: number) {
    return must<Draw[]>(await this.db.from("draws").select("*").order("created_at", { ascending: false }).limit(limit));
  }
  async uniCounts(since: Date) {
    const rows = must<{ university_id: string; entrants: number | string; this_week: number | string; to_message: number | string }[]>(
      await this.db.rpc("giveaway_uni_counts", { since: since.toISOString() }),
    );
    return rows.map((r) => ({ university_id: r.university_id, entrants: Number(r.entrants), this_week: Number(r.this_week), to_message: Number(r.to_message) }));
  }
  async sourceCounts(universityId: string | null) {
    const rows = must<{ source: string | null; entrants: number | string }[]>(await this.db.rpc("giveaway_source_counts", { uni: universityId }));
    return rows.map((r) => ({ source: r.source, entrants: Number(r.entrants) }));
  }

  // --- The uni trip -------------------------------------------------------

  async tripUnis() {
    return must<UniTrip[]>(await this.db.from("universities").select(TRIP_COLUMNS).order("name"));
  }
  async tripUniBySlug(slug: string) {
    if (!/^[a-z0-9-]{1,60}$/.test(slug)) return null;
    return must<UniTrip | null>(await this.db.from("universities").select(TRIP_COLUMNS).eq("slug", slug).maybeSingle());
  }
  async tripUniById(id: string) {
    return must<UniTrip | null>(await this.db.from("universities").select(TRIP_COLUMNS).eq("id", id).maybeSingle());
  }
  async updateTrip(id: string, patch: Partial<TripFields>) {
    must(await this.db.from("universities").update(patch).eq("id", id));
  }
  async paidBookingCount(universityId: string, since?: Date) {
    let q = this.db.from("trip_bookings").select("id", { count: "exact", head: true }).eq("university_id", universityId).not("deposit_paid_at", "is", null).neq("status", "refunded");
    if (since) q = q.gte("deposit_paid_at", since.toISOString());
    const { count, error } = await q;
    if (error) throw new Error(error.message);
    return count ?? 0;
  }
  async bookingById(id: string) {
    return must<Booking | null>(await this.db.from("trip_bookings").select("*").eq("id", id).maybeSingle());
  }
  async bookingsFor(f: { entrantId?: string; universityId?: string; paidOnly?: boolean }) {
    const out: Booking[] = [];
    for (let from = 0; ; from += PAGE) {
      let q = this.db.from("trip_bookings").select("*").order("created_at").range(from, from + PAGE - 1);
      if (f.entrantId) q = q.eq("entrant_id", f.entrantId);
      if (f.universityId) q = q.eq("university_id", f.universityId);
      if (f.paidOnly) q = q.not("deposit_paid_at", "is", null);
      const rows = must<Booking[]>(await q);
      out.push(...rows);
      if (rows.length < PAGE) return out;
    }
  }
  async insertBooking(b: NewBooking) {
    return must<Booking>(await this.db.from("trip_bookings").insert(b).select("*").single());
  }
  async updateBooking(id: string, patch: Partial<NewBooking>) {
    must(await this.db.from("trip_bookings").update(patch).eq("id", id));
  }
  async paymentsFor(bookingId: string) {
    return must<Payment[]>(await this.db.from("trip_payments").select("*").eq("booking_id", bookingId).order("due_date"));
  }
  async insertPayments(rows: NewPayment[]) {
    if (rows.length) must(await this.db.from("trip_payments").insert(rows));
  }
  async updatePayment(id: string, patch: Partial<Omit<Payment, "id" | "booking_id" | "created_at">>) {
    must(await this.db.from("trip_payments").update(patch).eq("id", id));
  }
  async duePayments(before: Date) {
    const rows = must<(Payment & { trip_bookings: { status: string } | null })[]>(
      await this.db
        .from("trip_payments")
        .select("*, trip_bookings!inner(status)")
        .is("paid_at", null)
        .in("status", ["scheduled", "late"])
        .lte("due_date", before.toISOString())
        .eq("trip_bookings.status", "active")
        .order("due_date")
        .limit(PAGE),
    );
    return rows.map(({ trip_bookings: _b, ...p }) => p as Payment);
  }
  async referralFor(kind: "giveaway" | "trip", refereeId: string) {
    return must<Referral | null>(await this.db.from("referrals").select("*").eq("kind", kind).eq("referee_id", refereeId).maybeSingle());
  }
  async updateReferral(id: string, patch: Partial<Pick<Referral, "status" | "confirmed_at">>) {
    must(await this.db.from("referrals").update(patch).eq("id", id));
  }
  async tripReferralCount(referrerId: string) {
    const { count, error } = await this.db.from("referrals").select("id", { count: "exact", head: true }).eq("kind", "trip").eq("referrer_id", referrerId).eq("status", "confirmed");
    if (error) throw new Error(error.message);
    return count ?? 0;
  }
  async tripLeaders(universityId: string, limit: number) {
    const rows = must<{ entrant_id: string; mates: number | string }[]>(await this.db.rpc("trip_leaders", { uni: universityId, lim: limit }));
    return rows.map((r) => ({ entrant_id: r.entrant_id, mates: Number(r.mates) }));
  }
  async insertCommission(c: NewCommission) {
    // One commission per booking: a repeated webhook can't pay twice.
    const { error } = await this.db.from("trip_commissions").insert(c);
    if (error && error.code !== "23505") throw new Error(error.message);
  }
  async voidCommission(bookingId: string, at: string) {
    must(await this.db.from("trip_commissions").update({ status: "voided", voided_at: at }).eq("booking_id", bookingId).eq("status", "earned"));
  }
  async markCommissionPaid(id: string, at: string) {
    must(await this.db.from("trip_commissions").update({ status: "paid", paid_at: at }).eq("id", id).eq("status", "earned"));
  }
  async commissions() {
    return must<Commission[]>(await this.db.from("trip_commissions").select("*").order("earned_at", { ascending: false }).limit(PAGE));
  }
  async advisors() {
    return must<Advisor[]>(await this.db.from("advisors").select("id, name, university_id, status, ig_username").order("name"));
  }
}
