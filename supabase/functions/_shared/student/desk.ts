// The desk's view of the giveaway: the lists Ewan works from, the WhatsApp
// message he sends by hand, voids and uni settings. Runs inside giveaway-admin
// (and the local demo), on top of the same store as the rules.

import { tripPlanFor } from "../portal/trip-videos.ts";
import { creatorFor } from "./creators.ts";
import { doubleWeek, drawMonth, inLaunchWeek, termFor } from "./dates.ts";
import { DEPOSIT_PENCE, gbp } from "./money.ts";
import { tripReady, type TripStore, type UniTrip } from "./trip.ts";
import { claimLine } from "./winners.ts";
import {
  confirmDraw,
  displayName,
  monthlyPrize,
  proveDraw,
  referralValue,
  redraw,
  runDraw,
  shortUniName,
  tally,
  type ActionResult,
  type Draw,
  type DrawKind,
  type Entrant,
  type Entry,
  type GiveawayAdminStore,
  type Referral,
  type Uni,
} from "./giveaway.ts";

export interface GiveawayDeskStore extends GiveawayAdminStore {
  allUnis(): Promise<Uni[]>;
  updateUni(id: string, patch: Partial<Pick<Uni, "slug" | "giveaway_live" | "giveaway_opened_at">>): Promise<"ok" | "slug-taken">;
  listEntrants(f: EntrantFilter & { limit: number; offset: number }): Promise<{ rows: (Entrant & { entries: Entry[] })[]; total: number }>;
  /** The whole ledger for one person, voided rows included. */
  allEntries(entrantId: string): Promise<Entry[]>;
  referralsBy(entrantId: string): Promise<Referral[]>;
  referralById(id: string): Promise<Referral | null>;
  voidReferral(id: string, at: string): Promise<void>;
  entryById(id: string): Promise<Entry | null>;
  voidEntry(id: string, at: string): Promise<void>;
  recentDraws(limit: number): Promise<Draw[]>;
  /** Per uni: everyone on the list, how many came this week, how many still to message. */
  uniCounts(since: Date): Promise<{ university_id: string; entrants: number; this_week: number; to_message: number }[]>;
  /** Entrants per poster spot or story, for "which spots work". */
  sourceCounts(universityId: string | null): Promise<{ source: string | null; entrants: number }[]>;
}

export type EntrantFilter = { universityId?: string | undefined; q?: string | undefined; toMessage?: boolean | undefined };

export type DeskUni = {
  id: string;
  name: string;
  short: string;
  slug: string | null;
  live: boolean;
  /** Its double week's last day ("Monday 23 November"), while that's on. */
  doubleUntil: string | null;
  entrants: number;
  thisWeek: number;
  toMessage: number;
};

export type DeskEntrant = {
  id: string;
  name: string;
  firstName: string | null;
  whatsapp: string | null;
  /** Given instead of (or as well as) a WhatsApp number. */
  email: string | null;
  uni: string;
  uniSlug: string | null;
  source: string | null;
  instagram: string | null;
  follows: boolean;
  enteredAt: string | null;
  messagedAt: string | null;
  /** When the automatic welcome email went; null if it hasn't (yet). */
  emailedAt: string | null;
  packEmailedAt: string | null;
  tripEmails: { sent: number; off: boolean };
  shareCode: string | null;
  token: string;
  month: number;
  term: number;
  mates: number;
};

function uniMap(unis: Uni[]) {
  return new Map(unis.map((u) => [u.id, u]));
}

function toDeskEntrant(e: Entrant & { entries: Entry[] }, unis: Map<string, Uni>, now = new Date()): DeskEntrant {
  const t = tally(e.entries, drawMonth(now), termFor(now).key);
  const uni = unis.get(e.university_id);
  return {
    id: e.id,
    name: displayName(e),
    firstName: e.first_name,
    whatsapp: e.whatsapp,
    email: e.email,
    uni: uni ? shortUniName(uni) : "",
    uniSlug: uni?.slug ?? null,
    source: e.source,
    instagram: e.instagram_handle,
    follows: e.declared_follow,
    enteredAt: e.entered_at,
    messagedAt: e.messaged_at,
    emailedAt: e.welcome_emailed_at ?? null,
    packEmailedAt: e.pack_emailed_at ?? null,
    tripEmails: { sent: e.trip_emails_sent ?? 0, off: !!e.trip_emails_off },
    shareCode: e.referral_code,
    token: e.token,
    month: t.month.total,
    term: t.term.total,
    mates: e.entries.filter((x) => x.source === "referral" && !x.voided_at).length,
  };
}

export async function deskUnis(store: GiveawayDeskStore, now = new Date()): Promise<DeskUni[]> {
  const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
  const [unis, counts] = await Promise.all([store.allUnis(), store.uniCounts(weekAgo)]);
  return unis
    .map((u) => {
      const c = counts.find((x) => x.university_id === u.id);
      return {
        id: u.id,
        name: u.name,
        short: shortUniName(u),
        slug: u.slug,
        live: u.giveaway_live,
        doubleUntil: u.giveaway_live && !inLaunchWeek(now) ? (doubleWeek(u.giveaway_opened_at, now)?.label ?? null) : null,
        entrants: c?.entrants ?? 0,
        thisWeek: c?.this_week ?? 0,
        toMessage: c?.to_message ?? 0,
      };
    })
    .sort((a, b) => Number(b.live) - Number(a.live) || a.name.localeCompare(b.name));
}

const PAGE = 100;

export async function deskEntrants(store: GiveawayDeskStore, f: EntrantFilter & { page?: number }) {
  const page = Math.max(0, f.page ?? 0);
  const [unis, list] = await Promise.all([store.allUnis(), store.listEntrants({ ...f, limit: PAGE, offset: page * PAGE })]);
  const map = uniMap(unis);
  return { rows: list.rows.map((e) => toDeskEntrant(e, map)), total: list.total, page, pageSize: PAGE };
}

export async function deskEntrant(store: GiveawayDeskStore, id: string) {
  const e = await store.entrantBy("id", id);
  if (!e) return { entrant: null };
  const [unis, all, referrals] = await Promise.all([store.allUnis(), store.allEntries(e.id), store.referralsBy(e.id)]);
  const entries = all.filter((x) => !x.voided_at);
  const mates = await store.entrantsById(referrals.map((r) => r.referee_id));
  const sentBy = e.referred_by ? await store.entrantBy("id", e.referred_by) : null;
  return {
    entrant: toDeskEntrant({ ...e, entries }, uniMap(unis)),
    // Voided entries stay on the ledger, so the desk shows them too.
    ledger: all
      .map((x) => ({ id: x.id, source: x.source, count: x.count, month: x.draw_month, term: x.term, at: x.created_at, voided: !!x.voided_at, referralId: x.referral_id }))
      .sort((a, b) => b.at.localeCompare(a.at)),
    mates: referrals.map((r) => {
      const m = mates.find((x) => x.id === r.referee_id);
      return { referralId: r.id, status: r.status, name: m ? displayName(m) : "Someone", whatsapp: m?.whatsapp ?? null, at: r.created_at };
    }),
    sentBy: sentBy ? { id: sentBy.id, name: displayName(sentBy) } : null,
  };
}

export async function markMessaged(store: GiveawayDeskStore, id: string, messaged: boolean, now = new Date()): Promise<ActionResult> {
  const e = await store.entrantBy("id", id);
  if (!e) return { ok: false, error: "That person isn't on the list." };
  await store.updateEntrant(id, { messaged_at: messaged ? now.toISOString() : null });
  return { ok: true };
}

/** Stops (or restarts) someone's trip emails: for a "no thanks" reply. */
export async function setTripEmails(store: GiveawayDeskStore & Pick<TripStore, "setTripEmailsOff">, id: string, on: boolean): Promise<ActionResult> {
  const e = await store.entrantBy("id", id);
  if (!e) return { ok: false, error: "That person isn't on the list." };
  await store.setTripEmailsOff(id, !on);
  return { ok: true };
}

/** Voids one entry (a story share that didn't happen, say). Totals recalculate from the ledger. */
export async function voidEntry(store: GiveawayDeskStore, entryId: string, now = new Date()): Promise<ActionResult> {
  const entry = await store.entryById(entryId);
  if (!entry || entry.voided_at) return { ok: false, error: "That entry is already gone." };
  if (entry.referral_id) {
    await store.voidReferral(entry.referral_id, now.toISOString());
    return { ok: true };
  }
  await store.voidEntry(entryId, now.toISOString());
  return { ok: true };
}

/** A mate who wasn't real: the referral and the 5 entries it paid both go. */
export async function voidReferral(store: GiveawayDeskStore, referralId: string, now = new Date()): Promise<ActionResult> {
  const r = await store.referralById(referralId);
  if (!r || r.status === "voided") return { ok: false, error: "That referral is already void." };
  await store.voidReferral(referralId, now.toISOString());
  return { ok: true };
}

export async function updateUni(store: GiveawayDeskStore, id: string, patch: { slug?: string; live?: boolean }, now = new Date()): Promise<ActionResult> {
  const out: Partial<Pick<Uni, "slug" | "giveaway_live" | "giveaway_opened_at">> = {};
  if (patch.slug !== undefined) {
    const slug = patch.slug.trim().toLowerCase().replace(/[^a-z0-9-]/g, "");
    if (!slug) return { ok: false, error: "The link name needs letters, like exeter." };
    out.slug = slug;
  }
  if (patch.live !== undefined) out.giveaway_live = patch.live;
  if (out.giveaway_live) {
    const uni = (await store.allUnis()).find((u) => u.id === id);
    if (!uni?.slug && !out.slug) return { ok: false, error: "Give it a link name before it goes live." };
    // The first time it opens starts its double week (entryValue). Closing and reopening it doesn't start another.
    if (!uni?.giveaway_opened_at) out.giveaway_opened_at = now.toISOString();
  }
  return (await store.updateUni(id, out)) === "ok" ? { ok: true } : { ok: false, error: "Another uni already uses that link name." };
}

export type DeskDraw = {
  id: string;
  kind: DrawKind;
  period: string;
  uni: string;
  universityId: string | null;
  prize: string;
  status: Draw["status"];
  note: string | null;
  at: string;
  confirmedAt: string | null;
  seed: string;
  people: number;
  totalEntries: number;
  names: string[];
  winner: { id: string; name: string; entries: number; whatsapp: string | null; email: string | null; uni: string; uniSlug: string | null; token: string | null; instagram: string | null };
};

async function toDeskDraws(store: GiveawayDeskStore, draws: Draw[]): Promise<DeskDraw[]> {
  const [unis, winners] = await Promise.all([store.allUnis(), store.entrantsById(draws.map((d) => d.winner_id))]);
  const map = uniMap(unis);
  return draws.map((d) => {
    const w = winners.find((x) => x.id === d.winner_id);
    const row = d.snapshot.find((r) => r.id === d.winner_id);
    const wu = w ? map.get(w.university_id) : undefined;
    const du = d.university_id ? map.get(d.university_id) : undefined;
    return {
      id: d.id,
      kind: d.kind,
      period: d.period,
      uni: du ? shortUniName(du) : "Every uni",
      universityId: d.university_id,
      prize: d.prize,
      status: d.status,
      note: d.note,
      at: d.created_at,
      confirmedAt: d.confirmed_at,
      seed: d.seed,
      people: d.snapshot.length,
      totalEntries: d.total_entries,
      // A spread of names for the shuffle on screen. The winner is already decided.
      names: d.snapshot.slice(0, 60).map((r) => r.name),
      winner: {
        id: d.winner_id,
        name: row?.name ?? (w ? displayName(w) : "Someone"),
        entries: row?.entries ?? 0,
        whatsapp: w?.whatsapp ?? null,
        email: w?.email ?? null,
        uni: wu ? shortUniName(wu) : "",
        uniSlug: wu?.slug ?? null,
        token: w?.token ?? null,
        instagram: w?.instagram_handle ?? null,
      },
    };
  });
}

export async function deskDraws(store: GiveawayDeskStore) {
  return { draws: await toDeskDraws(store, await store.recentDraws(40)) };
}

export async function deskRunDraw(store: GiveawayDeskStore, kind: DrawKind, period: string, universityId: string | null) {
  const r = await runDraw(store, kind, period, universityId);
  if (!r.ok) return r;
  return { ok: true as const, draw: (await toDeskDraws(store, [r.draw]))[0]! };
}

export async function deskRedraw(store: GiveawayDeskStore, drawId: string, note: string) {
  const r = await redraw(store, drawId, note);
  if (!r.ok) return r;
  return { ok: true as const, draw: (await toDeskDraws(store, [r.draw]))[0]! };
}

export async function deskConfirm(store: GiveawayDeskStore, drawId: string) {
  return confirmDraw(store, drawId);
}

/** Re-runs a saved draw from its snapshot and seed, and hands back the snapshot for the CSV. */
export async function deskProve(store: GiveawayDeskStore, drawId: string) {
  const d = await store.drawById(drawId);
  if (!d) return { ok: false as const, error: "That draw isn't on record." };
  return { ok: true as const, same: await proveDraw(d), snapshot: d.snapshot, seed: d.seed, winnerId: d.winner_id };
}

export async function deskSources(store: GiveawayDeskStore, universityId: string | null) {
  return { sources: await store.sourceCounts(universityId) };
}

/** Their uni's trip, for the welcome: the trip page, and the day-by-day plan PDF where one's made for it.
 *  `creator`: a creator's own trip (Amber's), where `short` is their first name. */
export type WelcomeTrip = { short: string; creator: boolean; destination: string; days: number; route: string[]; url: string; plan: string | null };

// Sold in private chats only for now (Mad Monkey can't advertise it), so it isn't sent to everyone who enters,
// and its ready-made stories stay off the Marketing tab (../portal/bring-everyone.ts).
export const PRIVATE_SALE = new Set(["Thailand"]);

/** The welcome's trip lines for a uni, or null while its trip isn't on sale (or is private sale only). */
export function welcomeTripFor(t: UniTrip, origin: string): WelcomeTrip | null {
  if (!tripReady(t) || PRIVATE_SALE.has(t.destination)) return null;
  const route = t.route.split(",").map((s) => s.trim()).filter(Boolean);
  const plan = tripPlanFor({ slug: t.slug, destination: t.destination, days: t.trip_days, price_pence: t.price_pence, route, flights_included: t.flights_included });
  const creator = creatorFor(t.slug);
  return { short: creator?.name ?? shortUniName(t), creator: !!creator, destination: t.destination, days: t.trip_days, route, url: `${origin}/trip/${t.slug}`, plan: plan ? `${origin}${plan}` : null };
}

/** The welcome Ewan sends by hand to someone who just entered, on WhatsApp or by email. */
export function welcomeMessage(e: { firstName: string | null }, links: { me: string; share: string }, sender = "Ewan", now = new Date(), via: "whatsapp" | "email" = "whatsapp", trip: WelcomeTrip | null = null, opened: string | null = null) {
  const week = inLaunchWeek(now) ? null : doubleWeek(opened, now);
  const nights = monthlyPrize(drawMonth(now)).includes("mate") ? "7 free nights for you and a mate" : "7 free nights";
  return [
    `Hi ${e.firstName ?? "there"}! It's ${sender} from Mad Monkey 🐒`,
    `You're in both draws: ${nights} this month, and a free trip this term.`,
    `See your entries: ${links.me}`,
    `Every mate who enters on your link is +${referralValue(now, opened)} entries${inLaunchWeek(now) ? " this week (launch week: double)" : week ? ` until ${week.label} (double week: every entry counts double)` : ""}, no limit: ${links.share}`,
    ...(trip
      ? [
          `${trip.short}'s ${trip.creator ? `${trip.destination} trip is on sale too: ${trip.days} days` : `uni trip is on sale too: ${trip.days} days in ${trip.destination}`}, and ${gbp(DEPOSIT_PENCE)} holds your spot: ${trip.url}`,
          ...(trip.plan ? [`Everything you'll get up to, day by day: ${trip.plan}`] : []),
        ]
      : []),
    via === "email" ? `Don't want these? Just reply and say so.` : `Reply STOP any time.`,
  ].join("\n\n");
}

/** An email link with the message ready: for winners and new entrants who gave an email instead of a number. */
export function emailLink(address: string, subject: string, text: string) {
  return `mailto:${address}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;
}

/** The WhatsApp to a winner, before anything is announced. */
export function winnerMessage(e: { name: string; instagram: string | null; uniSlug?: string | null }, prize: string, sender = "Ewan") {
  const first = e.name.split(" ")[0] ?? e.name;
  const creator = !!creatorFor(e.uniSlug);
  return [
    `Hi ${first}, it's ${sender} from Mad Monkey. You've won the giveaway: ${prize.charAt(0).toLowerCase()}${prize.slice(1)}! 🎉`,
    `Reply to this message within 48 hours${e.instagram ? ` and we'll give @${e.instagram} a quick check` : ""}. If we don't hear back in 48 hours, we'll have to draw another winner.`,
    // How Mad Monkey wants winners to claim (Kyle Kenny, 3 Dec 2026).
    claimLine(),
    // So the ambassador has a name to announce (Ewan, 30 Nov 2026), with the winner's say-so.
    `When we announce the winners, is it OK to share your first name${creator ? "" : " and uni"}? A selfie would be amazing too, but only if you want.`,
  ].join("\n\n");
}

/** The message for the ambassador whose uni (or creator page) the winner entered on, once the winner has checked out
 *  and said yes to their name being shared: who won, and what to post. First name and Instagram only, as in Crew. */
export function ambassadorWinnerMessage(
  d: { kind: "monthly" | "termly"; period: string; prize: string },
  w: { name: string; instagram: string | null; uni: string; uniSlug: string | null },
  link: string,
) {
  const first = w.name.split(" ")[0] ?? w.name;
  const creator = !!creatorFor(w.uniSlug);
  const whose = creator ? "Your crew's" : `${w.uni}'s`;
  let when = "";
  let next = "the next draw";
  if (d.kind === "monthly") {
    const m = Number(d.period.split("-")[1]);
    const name = (mm: number) => new Date(Date.UTC(2000, mm - 1, 1)).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
    when = `${name(m)} `;
    next = `${name(m === 12 ? 1 : m + 1)}'s draw`;
  }
  const won = `${d.prize.charAt(0).toLowerCase()}${d.prize.slice(1)}`.replace("for you and a mate", "for them and a mate");
  return [
    `Hey! 🎉 ${whose} ${when}winner is ${first}${w.instagram ? ` (@${w.instagram})` : ""}. They've won ${won}.`,
    `They're happy for their name to be shared, so give them a shout-out: a story saying congrats${w.instagram ? ", tagging them" : ""}. Then remind everyone they're already in ${next}, and mates still get them more entries: ${link}`,
  ].join("\n\n");
}

/** wa.me link for a UK number in +44 form, with the message ready to send. */
export function whatsappLink(number: string, text: string) {
  return `https://wa.me/${number.replace(/^\+/, "")}?text=${encodeURIComponent(text)}`;
}
