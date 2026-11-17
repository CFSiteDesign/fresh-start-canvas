// The desk's sales board (Uni trips → Sales, Ewan 18 Nov 2026). For each uni with a trip on sale, how far its
// sign-ups have got: signed up, had a trip email, opened the trip page as themselves, started booking, booked. Then the
// people worth a WhatsApp from Ewan today, hottest first: whoever started booking and stopped before the deposit, then
// whoever opened their trip page in the last fortnight. Each comes with a message ready to send (wa.me), and their own
// private link so the trip page knows them. Anyone who said "no thanks" to the trip emails is left off.

import { whatsappLink } from "./desk.ts";
import { displayName, shortUniName } from "./giveaway.ts";
import { DEPOSIT_PENCE, gbp } from "./money.ts";
import { spotsState } from "./spots.ts";
import { creatorFor } from "./creators.ts";
import { tripReady, type ReadyTrip, type SalesRow, type TripStore } from "./trip.ts";

const DAY = 86_400_000;

/** The desk's switch for the sales engine (trip-emails.ts): nothing from it goes until it's on. */
export const LIVE_SETTING = "trip_emails_live";

export async function salesEngineLive(store: Pick<TripStore, "setting">) {
  return (await store.setting(LIVE_SETTING)) === true;
}

export type SalesUni = {
  id: string;
  uni: string;
  destination: string;
  signups: number;
  emailed: number;
  opened: number;
  started: number;
  booked: number;
  spotsLeft: number;
};

export type HotPerson = {
  id: string;
  name: string;
  uni: string;
  stage: "started" | "opened";
  at: string;
  /** Mates they brought into the giveaway: the organisers. */
  brought: number;
  emails: number;
  /** wa.me with the message ready, or null without a number. */
  whatsapp: string | null;
};

/** The message Ewan sends from the hot list. Short, and about them, not the funnel. */
export function hotMessage(p: { firstName: string | null; stage: HotPerson["stage"]; uni: string; destination: string; url: string }) {
  const hi = `Hi${p.firstName ? ` ${p.firstName}` : ""}, it's Ewan from Mad Monkey 🐒`;
  return p.stage === "started"
    ? `${hi} Looks like your booking for ${p.uni}'s ${p.destination} trip didn't quite finish. Need a hand? Your spot's only held once the ${gbp(DEPOSIT_PENCE)} deposit's in: ${p.url}`
    : `${hi} Quick one about ${p.uni}'s ${p.destination} trip: any questions I can answer? And who are you thinking of bringing? ${p.url}`;
}

export async function deskSales(store: TripStore, site: string, now = new Date()) {
  const unis = (await store.tripUnis()).filter(tripReady);
  const byId = new Map<string, ReadyTrip>(unis.map((u) => [u.id, u]));
  const [live, rows, bookings] = await Promise.all([
    salesEngineLive(store),
    store.salesRows(unis.map((u) => u.id)),
    Promise.all(unis.map((u) => store.bookingsFor({ universityId: u.id }))).then((b) => b.flat()),
  ]);
  const name = (u: ReadyTrip) => creatorFor(u.slug)?.name ?? shortUniName(u);
  const booked = new Set(bookings.filter((b) => b.status === "active" && b.deposit_paid_at).map((b) => b.entrant_id));
  const startedAt = new Map<string, string>();
  for (const b of bookings) if (b.status === "pending" && !b.deposit_paid_at && !booked.has(b.entrant_id)) startedAt.set(b.entrant_id, b.created_at);
  const brought = new Map<string, number>();
  for (const r of rows) if (r.referred_by) brought.set(r.referred_by, (brought.get(r.referred_by) ?? 0) + 1);

  const perUni: SalesUni[] = await Promise.all(
    unis.map(async (u) => {
      const mine = rows.filter((r) => r.university_id === u.id);
      const ids = new Set(mine.map((r) => r.id));
      return {
        id: u.id,
        uni: name(u),
        destination: u.destination,
        signups: mine.length,
        emailed: mine.filter((r) => (r.trip_emails_sent ?? 0) > 0).length,
        opened: mine.filter((r) => r.trip_viewed_at).length,
        started: new Set(bookings.filter((b) => ids.has(b.entrant_id)).map((b) => b.entrant_id)).size,
        booked: mine.filter((r) => booked.has(r.id)).length,
        spotsLeft: spotsState(u, await store.paidBookingCount(u.id)).remaining,
      };
    }),
  );

  const fortnight = now.getTime() - 14 * DAY;
  const month = now.getTime() - 30 * DAY;
  const hot: (HotPerson & { order: number })[] = [];
  for (const r of rows as SalesRow[]) {
    const u = byId.get(r.university_id);
    if (!u || booked.has(r.id) || r.trip_emails_off) continue;
    const started = startedAt.get(r.id);
    const stage = started && new Date(started).getTime() >= month ? "started" : r.trip_viewed_at && new Date(r.trip_viewed_at).getTime() >= fortnight ? "opened" : null;
    if (!stage) continue;
    const at = stage === "started" ? started! : r.trip_viewed_at!;
    const text = hotMessage({ firstName: r.first_name, stage, uni: name(u), destination: u.destination, url: `${site}/trip/${u.slug}?t=${r.token}` });
    hot.push({
      id: r.id,
      name: displayName(r),
      uni: name(u),
      stage,
      at,
      brought: brought.get(r.id) ?? 0,
      emails: r.trip_emails_sent ?? 0,
      whatsapp: r.whatsapp ? whatsappLink(r.whatsapp, text) : null,
      // Started booking first, then organisers, then the most recent.
      order: (stage === "started" ? 2e13 : 0) + ((brought.get(r.id) ?? 0) > 0 ? 1e13 : 0) + new Date(at).getTime(),
    });
  }
  hot.sort((a, b) => b.order - a.order);
  return { live, unis: perUni, hot: hot.slice(0, 60).map(({ order: _, ...p }) => p) };
}
