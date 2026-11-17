// "How am I doing?": the signed-in ambassador's own numbers, worked out the way their
// portal tabs work them out. The League and the giveaway come from the same database
// functions the League and Giveaway tabs call (as the ambassador, so the same rules apply);
// bookings, leads and Ewan's answers from the same tables as Earnings and My leads.
// Counts only: no commission amounts, no contact details, first names only.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

import { RACE, bonusProgress, raceState } from "../_shared/student/bonuses.ts";
import { commissionState, payableFrom, type CommissionState } from "../_shared/student/earnings.ts";
import { streakView } from "../_shared/portal/streaks.ts";
import { longDate } from "../_shared/student/dates.ts";

export type LeagueRow = { name: string; uni: string; mine: boolean; signups_month: number; signups_total: number; mates: number; deposits: number; score: number };
export type GiveawayStats = {
  total: number;
  week: number;
  mates: number;
  booked: number;
  sources?: { source: string | null; n: number }[];
  leaders?: { name: string | null; mates: number }[];
};

const SPOT_LABEL: Record<string, string> = {
  library: "Library poster",
  su: "SU poster",
  halls: "Halls poster",
  gym: "Gym poster",
  story: "Their story",
  bio: "Their bio link",
  hoodie: "Hoodie",
  "crew-card": "Crew card",
  flag: "Flag",
};

/** Where a sign-up came from, as the Giveaway tab names it. No tag means the plain link, shared anywhere. */
export function sourceLabel(source: string | null): string {
  if (!source) return "The plain giveaway link (shared in chats, posts or by mates)";
  if (SPOT_LABEL[source]) return SPOT_LABEL[source]!;
  if (source.startsWith("sticker-")) return `Sticker (${source.slice(8).replace(/-/g, " ")})`;
  return source.replace(/-/g, " ");
}

/** Other ambassadors stay anonymous to an ambassador, as on their League tab: real numbers, no name or uni. */
const anonName = (r: LeagueRow, me: LeagueRow | null) => (r === me ? r.name : "Another ambassador");
const anonUni = (r: LeagueRow, me: LeagueRow | null) => (r === me ? r.uni : "another uni");

/** Their row in the League, the person just ahead and the top three. `uni` finds the row when a team member is testing. */
export function leagueView(rows: LeagueRow[], uni?: string | null) {
  const u = (uni ?? "").toLowerCase();
  const i = rows.findIndex((r) => r.mine);
  const at = i >= 0 ? i : u ? rows.findIndex((r) => r.uni && (u.includes(r.uni.toLowerCase()) || r.uni.toLowerCase().includes(u))) : -1;
  const me = at >= 0 ? rows[at]! : null;
  const place = me ? 1 + rows.filter((r) => r.score > me.score).length : null;
  const joint = me ? rows.filter((r) => r.score === me.score).length > 1 : false;
  const ahead = me ? [...rows].reverse().find((r) => r.score > me.score) ?? null : null;
  return {
    how_scores_work: "Score = giveaway sign-ups at their uni this month + 10 for every trip deposit paid at their uni. Sign-ups count from 1 November 2026, when the League starts; trip deposits always count.",
    ambassadors_in_the_league: rows.length,
    you: me
      ? {
          place: `${joint ? "joint " : ""}${place} of ${rows.length}`,
          score: me.score,
          signups_this_month: me.signups_month,
          signups_all_time: me.signups_total,
          mates_brought_in: me.mates,
          trip_deposits: me.deposits,
        }
      : null,
    ...(me && ahead ? { next_one_up: { name: anonName(ahead, me), score: ahead.score, points_behind: ahead.score - me.score } } : {}),
    top_three: rows.slice(0, 3).map((r) => ({ name: anonName(r, me), uni: anonUni(r, me), score: r.score })),
    where: "The League tab has the whole table. Other ambassadors are anonymous there: never name them.",
  };
}

/** `anonymous`: a team member testing as a uni (the demo): numbers only, never a real student's name. */
export function giveawayView(g: GiveawayStats, anonymous = false) {
  return {
    signups_all_time: g.total,
    signups_last_7_days: g.week,
    mates_brought_in: g.mates,
    trip_deposits_at_the_uni: g.booked,
    where_signups_came_from: (g.sources ?? []).slice(0, 8).map((s) => `${sourceLabel(s.source)}: ${s.n}`),
    top_mate_bringers: (g.leaders ?? []).slice(0, 3).map((l) => `${anonymous ? "A student" : (l.name ?? "Someone")}: ${l.mates} mate${l.mates === 1 ? "" : "s"}`),
    where: "Crew, then Sign-ups, has everyone who entered, with Say hi for each person. The Giveaway page (Post, then Giveaway) has their link and a QR code for every poster spot.",
  };
}

type Commission = { status: string; paid_at: string | null; paid_pence?: number; price_pence?: number };

const STATE_WORDS: Record<CommissionState, string> = {
  pending: "on its way (paid once the student has paid 35% of their trip)",
  ready: "being paid (the student's past 35%, so it can't be refunded)",
  paid: "paid to them",
  refunded: "refunded (no commission)",
};

/** Bookings by where their commission is up to. Counts only: the amounts are on the Earnings tab. */
export function bookingsView(rows: Commission[], departure: string | null, now = new Date()) {
  const counts: Record<CommissionState, number> = { pending: 0, ready: 0, paid: 0, refunded: 0 };
  for (const r of rows) counts[commissionState(r, departure, now, r.price_pence ? { paid_pence: r.paid_pence ?? 0, price_pence: r.price_pence } : null)]++;
  return {
    bookings_earning: rows.length - counts.refunded,
    by_state: Object.fromEntries(Object.entries(counts).filter(([, n]) => n > 0).map(([k, n]) => [STATE_WORDS[k as CommissionState], n])),
    when_paid: `Commission on a booking is paid as soon as the student has paid 35% of their trip (the deposit counts)${departure ? `, and at the latest on ${longDate(payableFrom(departure))}` : ""}.`,
    note: "Never quote a commission amount: their share is in their agreement and the amounts are on their Earnings tab. ALL IN bookings made with their code aren't listed here yet.",
  };
}

/** Their rung on the bonus ladder and the race to 20. Never a total: whether the bonuses add up isn't decided. */
export function bonusesView(sold: number | null, league: LeagueRow[], uni?: string | null) {
  if (sold == null) return { note: "Their uni trip isn't on sale yet, so no spots are sold." };
  const b = bonusProgress(sold);
  const r = raceState(league);
  const u = (uni ?? "").toLowerCase();
  const me = league.find((x) => x.mine) ?? league.find((x) => u && x.uni && (u.includes(x.uni.toLowerCase()) || x.uni.toLowerCase().includes(u)));
  return {
    spots_sold: b.sold,
    reached: b.reached.map((m) => `${m.spots} spots: ${m.reward}`),
    next: b.next ? `${b.next.spots} spots: ${b.next.reward}, ${b.toGo} to go` : "They're at the top of the ladder.",
    free_nights_so_far: b.freeNights,
    race_to_20: r.winner
      ? `${r.winner === me ? "They" : "Another ambassador"} got to ${RACE.spots} first.`
      : r.there.length > 1
        ? `${r.there.length} ambassadors have hit ${RACE.spots}: Ewan confirms who got there first.`
        : r.leader
          ? `${r.leader === me ? "They lead" : "Another ambassador leads"} on ${r.leader.deposits}${me && r.leader !== me ? `; they're on ${me.deposits}` : ""}. First to ${RACE.spots} gets ${RACE.reward}.`
          : `Nobody has sold a spot yet. First to ${RACE.spots} gets ${RACE.reward}.`,
    note: "Don't add the bonuses together into a total, and never put them in a reply to a student: Ewan confirms how bonuses are paid.",
  };
}

type LeadRow = { kind: string; status: string; name: string | null; interested_in: string | null; question: string | null; answer?: string | null; answered_at?: string | null; created_at: string };

/** Students they've handed to Ewan, and the questions they've sent him, with his answers. */
export function leadsView(rows: LeadRow[]) {
  const leads = rows.filter((r) => r.kind === "lead");
  const questions = rows.filter((r) => r.kind === "escalation");
  const first = (n: string | null) => (n ?? "").trim().split(/\s+/)[0] || "No name";
  const day = (iso: string) => longDate(new Date(iso));
  return {
    leads: {
      total: leads.length,
      by_status: Object.fromEntries([...new Set(leads.map((l) => l.status))].map((s) => [s, leads.filter((l) => l.status === s).length])),
      latest: leads.slice(0, 5).map((l) => `${first(l.name)}: ${l.interested_in ?? "interest not noted"} (${l.status}, ${day(l.created_at)})`),
    },
    questions_to_ewan: questions.slice(0, 5).map((q) => ({
      asked: day(q.created_at),
      question: (q.question ?? "").slice(0, 240),
      ...(q.answer ? { ewan_answered: q.answer.slice(0, 600), answered: q.answered_at ? day(q.answered_at) : undefined } : { status: q.status === "answered" ? "answered" : "waiting for Ewan" }),
    })),
    where: "The My leads tab has them all, and Ewan's answers.",
  };
}

type StatsCtx = {
  /** The service client: bookings and leads. */
  db: SupabaseClient;
  /** The same database as the ambassador, for the League and giveaway functions. */
  asUser: SupabaseClient;
  advisorId: string | null;
  uni: { id: string; name: string; slug: string | null; giveaway_live: boolean | null } | null;
  /** The uni trip's spots, from uni_trip's own view of it. */
  trip: unknown;
  /** Spots sold to students on their uni trip, for the bonus ladder. Null while the trip isn't on sale. */
  sold?: number | null;
};

/** Everything "how am I doing?" needs, in one call. Each part fails on its own, so one slow table doesn't sink the rest. */
export async function myStats(c: StatsCtx) {
  const safe = async <T>(f: () => Promise<T>): Promise<T | { error: string }> => {
    try {
      return await f();
    } catch (e) {
      return { error: `Couldn't read this just now (${String((e as Error).message ?? e).slice(0, 120)}).` };
    }
  };
  let rows: LeagueRow[] = [];
  const [league, giveaway, bookings, leads, posting] = await Promise.all([
    safe(async () => {
      const { data, error } = await c.asUser.rpc("ambassador_league");
      if (error) throw error;
      // Other ambassadors' names and unis come back empty for an ambassador: they stay anonymous.
      rows = ((data ?? []) as (Omit<LeagueRow, "name" | "uni"> & { name: string | null; uni: string | null })[]).map((r) => ({
        ...r,
        name: r.name ?? "Another ambassador",
        uni: r.uni ?? "",
      }));
      return leagueView(rows, c.uni?.name);
    }),
    c.uni?.giveaway_live
      ? safe(async () => {
          const { data, error } = await c.asUser.rpc("ambassador_giveaway", { uni: c.uni!.id });
          if (error) throw error;
          // A team member testing (the demo) gets numbers, never real students' names.
          return giveawayView(data as GiveawayStats, !c.advisorId);
        })
      : Promise.resolve({ note: "Their uni's giveaway isn't open yet." }),
    c.advisorId
      ? safe(async () => {
          const [{ data: rows, error }, { data: u }] = await Promise.all([
            c.db.from("trip_commissions").select("status, paid_at, booking_id").eq("advisor_id", c.advisorId!),
            c.uni ? c.db.from("universities").select("departure_date").eq("id", c.uni.id).maybeSingle() : Promise.resolve({ data: null }),
          ]);
          if (error) throw error;
          // What each student has paid and their trip price, for the 35% rule.
          const ids = ((rows ?? []) as { booking_id: string }[]).map((r) => r.booking_id);
          const [{ data: books }, { data: pays }] = ids.length
            ? await Promise.all([
                c.db.from("trip_bookings").select("id, total_pence, friend_discount_pence").in("id", ids),
                c.db.from("trip_payments").select("booking_id, amount_pence").in("booking_id", ids).eq("status", "paid").not("paid_at", "is", null),
              ])
            : [{ data: [] }, { data: [] }];
          const price = new Map(((books ?? []) as { id: string; total_pence: number; friend_discount_pence: number }[]).map((b) => [b.id, b.total_pence - b.friend_discount_pence]));
          const paid = new Map<string, number>();
          for (const p of (pays ?? []) as { booking_id: string; amount_pence: number }[]) paid.set(p.booking_id, (paid.get(p.booking_id) ?? 0) + p.amount_pence);
          const withPaid = ((rows ?? []) as (Commission & { booking_id: string })[]).map((r) => ({ ...r, paid_pence: paid.get(r.booking_id) ?? 0, price_pence: price.get(r.booking_id) ?? 0 }));
          return bookingsView(withPaid, ((u as { departure_date?: string | null } | null)?.departure_date ?? null));
        })
      : Promise.resolve({ note: "A team member testing: no ambassador bookings to show." }),
    c.advisorId
      ? safe(async () => {
          const { data, error } = await c.db
            .from("leads")
            .select("kind, status, name, interested_in, question, answer, answered_at, created_at")
            .eq("advisor_id", c.advisorId!)
            .order("created_at", { ascending: false })
            .limit(40);
          if (error) throw error;
          return leadsView((data ?? []) as LeadRow[]);
        })
      : Promise.resolve({ note: "A team member testing: no ambassador leads to show." }),
    c.advisorId
      ? safe(async () => {
          const { data, error } = await c.db
            .from("ambassador_posts")
            .select("posted_on")
            .eq("advisor_id", c.advisorId!)
            .order("posted_on", { ascending: false })
            .limit(400);
          if (error) throw error;
          // Their own date: UK time is close enough for a streak (a US ambassador's evening may read as tomorrow).
          const today = new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });
          return streakView(((data ?? []) as { posted_on: string }[]).map((r) => r.posted_on), today);
        })
      : Promise.resolve({ note: "A team member testing: no posting streak to show." }),
  ]);
  return { university: c.uni?.name ?? null, league, bonuses: bonusesView(c.sold ?? null, rows, c.uni?.name), giveaway, uni_trip: c.trip, bookings, leads_and_questions: leads, posting_streak: posting };
}
