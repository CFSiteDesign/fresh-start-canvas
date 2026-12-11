// The giveaway's rules, written once. The `giveaway` and `giveaway-admin` edge
// functions run them against the database; the local demo mode runs them
// against memory. Ported from Ewan's demo, with Charlie's calls of 7 Oct 2026:
// entries count the moment they're made (no automatic WhatsApp check), a
// first-name box, and share links pegged to the person's name.

import { cleanShareCode, privateToken, shareCode, TOKEN_PATTERN } from "./codes.ts";
import { creatorFor } from "./creators.ts";
import { parseContact, parseEmail, parseWhatsapp } from "./contact.ts";
import { FIRST_DRAW_MONTH, doubleEntries, doubleWeek, drawDate, drawMonth, endOfMonth, longDate, monthLabel, termByKey, termDrawDate, termEnd, termFor, ukMidnight, weekStart } from "./dates.ts";
import { newSeed, pickWinner, totalEntries, type SnapshotRow } from "./draw.ts";

// ---------------------------------------------------------------------------
// The prizes and what each entry is worth

export const MONTHLY_PRIZE = "7 free nights at Mad Monkey";
/** November 2026 is the launch month: the first monthly prize is for you and a mate. */
export function monthlyPrize(month = drawMonth()) {
  return month === FIRST_DRAW_MONTH ? `${MONTHLY_PRIZE}, for you and a mate` : MONTHLY_PRIZE;
}
export const TERMLY_PRIZE = "A free Mad Monkey trip, any trip you like";

/**
 * The Christmas Trip Giveaway (Ewan, 30 Nov 2026: "a big push into christmas give away for a whole trip!! a holiday").
 * It's the autumn 2026 free-trip draw, under a Christmas name from Drop Day (00:00 UK, Thursday 3 December). It closes
 * at the end of Christmas Eve and is drawn on Christmas Day, "so we can gift it like a present" (Ewan, 11 Dec 2026; it
 * was the 17th). Same prize (TERMLY_PRIZE), same entries: everyone who has ever entered is in it, with nothing to do.
 * Booking a trip never adds entries (a UK prize draw is free to enter, with an equal chance); if the winner has already
 * booked, we refund them.
 */
export const CHRISTMAS_TRIP = { term: "2026-autumn", from: "2026-12-03" } as const;

/** "Christmas Day" and "Christmas Eve" by name, any other day as "Thursday 17 December". */
function christmasName(d: Date, o: Intl.DateTimeFormatOptions) {
  const dm = d.toLocaleDateString("en-GB", { day: "numeric", month: "numeric", timeZone: "Europe/London" });
  return dm === "25/12" ? "Christmas Day" : dm === "24/12" ? "Christmas Eve" : d.toLocaleDateString("en-GB", { ...o, timeZone: "Europe/London" });
}

export function christmasTrip(now = new Date()) {
  const [y = 2026, m = 12, d = 3] = CHRISTMAS_TRIP.from.split("-").map(Number);
  const term = termByKey(CHRISTMAS_TRIP.term);
  const closes = termEnd(term);
  if (now.getTime() < ukMidnight(y, m, d).getTime() || now.getTime() > closes.getTime()) return null;
  const draw = termDrawDate(term.key);
  const fmt = (o: Intl.DateTimeFormatOptions) => draw.toLocaleDateString("en-GB", { ...o, timeZone: "Europe/London" });
  // Sleeps till the draw: whole UK days from today to the draw day. 14 on 11 December, 1 on Christmas Eve.
  const day = (t: Date) => {
    const [dd = 1, mm = 1, yy = 1970] = t.toLocaleDateString("en-GB", { timeZone: "Europe/London" }).split("/").map(Number);
    return Date.UTC(yy, mm - 1, dd) / 86_400_000;
  };
  return {
    name: "The Christmas Trip Giveaway",
    hook: "Win a whole holiday for Christmas",
    /** "Christmas Day", for "drawn Christmas Day". */
    drawn: christmasName(draw, { weekday: "long", day: "numeric", month: "long" }),
    drawnShort: christmasName(draw, { weekday: "short", day: "numeric", month: "short" }),
    /** "Friday 25 December". */
    drawnDate: fmt({ weekday: "long", day: "numeric", month: "long" }),
    /** "Christmas Eve": entries close at midnight that night. */
    closes: christmasName(closes, { weekday: "long", day: "numeric", month: "long" }),
    sleeps: Math.max(0, day(draw) - day(now)),
    refund: "Already booked? If you win, we refund you.",
  };
}

/** The welcome's first line (the email and the WhatsApp): both draws they're in, naming the Christmas Trip Giveaway
 *  while it's open, so a new entrant knows what they've just entered (Ewan, 11 Dec 2026: "much, much bigger"). */
export function bothDraws(now = new Date()) {
  const nights = monthlyPrize(drawMonth(now)).includes("mate") ? "7 free nights for you and a mate" : "7 free nights";
  const xmas = christmasTrip(now);
  return xmas
    ? `You're in both draws: ${nights} this month, and the Christmas Trip Giveaway, a free trip of your choice, drawn on ${xmas.drawn} 🎁`
    : `You're in both draws: ${nights} this month, and a free trip this term.`;
}

/** A giveaway page (a uni's or a creator's) with this many new sign-ups in a month unlocks its own monthly winner,
 *  drawn only from people who entered on that page. Everyone is also in the shared monthly draw (Ewan, 26 Nov 2026). */
export const OWN_DRAW_AT = 10;

export const ENTRY_VALUES = { entered: 1, follow: 1, referral: 5, story: 3 } as const;
export type EntrySource = keyof typeof ENTRY_VALUES;

/** What an entry is worth right now: launch week doubles every entry, not just mates (Ewan, 1 Nov 2026), and so does
 *  each giveaway's own first week, from `openedAt` (universities.giveaway_opened_at; Ewan, 16 Nov 2026). */
export function entryValue(source: EntrySource, now = new Date(), openedAt?: string | null) {
  return ENTRY_VALUES[source] * (doubleEntries(now, openedAt) ? 2 : 1);
}

/** Each mate on your link: 5 entries, or 10 in launch week or the giveaway's double week. */
export function referralValue(now = new Date(), openedAt?: string | null) {
  return entryValue("referral", now, openedAt);
}

// Standing entries count in every draw. Earned ones count in the month and term they were earned.
const STANDING: readonly string[] = ["entered", "follow"];

/** Sign-ups an hour from one internet connection. Campus Wi-Fi puts hundreds of students behind one address,
 *  so this only stops floods; one entry per person is enforced by number, email and Instagram. */
export const ENTRIES_PER_IP_PER_HOUR = 30;

// ---------------------------------------------------------------------------
// Rows, as the database holds them

/** `giveaway_opened_at`: when its giveaway first opened, which starts its double week. Older databases don't have it. */
export type Uni = { id: string; name: string; short_name: string | null; slug: string | null; giveaway_live: boolean; giveaway_opened_at?: string | null };

export type Entrant = {
  id: string;
  token: string;
  university_id: string;
  first_name: string | null;
  last_name: string | null; // only from a trip booking
  email: string | null; // given at entry instead of a number, or from a trip booking
  email_normalised: string | null;
  whatsapp: string | null;
  instagram_handle: string | null;
  declared_follow: boolean;
  follow_verified: boolean;
  whatsapp_consent: boolean;
  over18: boolean;
  source: string | null;
  referral_code: string | null;
  referred_by: string | null;
  entered_at: string | null;
  messaged_at: string | null;
  /** When the automatic welcome email went (welcome-email.ts), so it never goes twice. */
  welcome_emailed_at?: string | null;
  /** When the trip info pack email went (pack-email.ts), so it never goes twice to the same address. */
  pack_emailed_at?: string | null;
  /** How many of the trip emails (trip-emails.ts) have gone, and when the last one did. */
  trip_emails_sent?: number;
  trip_emailed_at?: string | null;
  /** No more trip emails: they replied "no thanks" (switched off on the desk), or they booked. */
  trip_emails_off?: boolean;
  /** When they last opened their uni's trip page as themselves (their device, or a private link from an email). */
  trip_viewed_at?: string | null;
  ip: string | null;
  user_agent: string | null;
  created_at: string;
};

export type Entry = {
  id: string;
  entrant_id: string;
  source: EntrySource;
  count: number;
  draw_month: string;
  term: string;
  referral_id: string | null;
  voided_at: string | null;
  created_at: string;
};

export type Referral = {
  id: string;
  kind: "giveaway" | "trip";
  referrer_id: string;
  referee_id: string;
  status: "pending" | "confirmed" | "voided";
  confirmed_at: string | null;
  created_at: string;
};

export type DrawKind = "monthly" | "termly";

export type Draw = {
  id: string;
  kind: DrawKind;
  period: string;
  university_id: string | null;
  prize: string;
  seed: string;
  snapshot: SnapshotRow[];
  total_entries: number;
  winner_id: string;
  status: "drawn" | "confirmed" | "voided";
  confirmed_at: string | null;
  note: string | null;
  created_at: string;
};

export type NewEntrant = Omit<Entrant, "id" | "created_at">;
export type NewEntry = Omit<Entry, "id" | "voided_at" | "created_at"> & { created_at?: string };
export type NewReferral = Omit<Referral, "id" | "created_at">;
export type NewDraw = Omit<Draw, "id" | "created_at" | "confirmed_at" | "note">;

/** What the rules need from storage. The database and the demo both provide it. */
export interface GiveawayStore {
  liveUnis(): Promise<Uni[]>;
  uniBySlug(slug: string): Promise<Uni | null>;
  entrantBy(field: "id" | "token" | "whatsapp" | "referral_code" | "instagram_handle" | "email_normalised", value: string): Promise<Entrant | null>;
  entrantsById(ids: string[]): Promise<Entrant[]>;
  entrantsFromIpSince(ip: string, since: Date): Promise<number>;
  /** "taken" when the WhatsApp number (or share code) is already on the list. */
  insertEntrant(e: NewEntrant): Promise<Entrant | "taken">;
  updateEntrant(id: string, patch: Partial<NewEntrant>): Promise<void>;
  insertEntries(rows: NewEntry[]): Promise<void>;
  /** Entries that haven't been voided. */
  liveEntries(entrantId: string): Promise<Entry[]>;
  insertReferral(r: NewReferral): Promise<Referral>;
  /** Most mates brought in at a uni this term: confirmed referral entries, not voided. */
  referralLeaders(universityId: string, term: string, limit: number): Promise<{ entrant_id: string; mates: number }[]>;
  /** New sign-ups per university in a draw month (not voided). */
  uniSignups(month: string): Promise<{ university_id: string; signups: number }[]>;
}

/** The desk's extra needs: the draw pool and the draws themselves. */
export interface GiveawayAdminStore extends GiveawayStore {
  /** Everyone at a uni (or every uni) who was in by `enteredBy`, with their live entries. */
  drawPool(universityId: string | null, enteredBy: Date): Promise<(Entrant & { entries: Entry[] })[]>;
  insertDraw(d: NewDraw): Promise<Draw>;
  drawById(id: string): Promise<Draw | null>;
  drawsFor(kind: DrawKind, period: string, universityId: string | null): Promise<Draw[]>;
  /** Every draw of a kind in a period, whichever uni (or every uni) it was for. */
  drawsInPeriod(kind: DrawKind, period: string): Promise<Draw[]>;
  updateDraw(id: string, patch: Partial<Pick<Draw, "status" | "confirmed_at" | "note">>): Promise<void>;
}

// ---------------------------------------------------------------------------
// Small pure helpers

// Phone and email rules are shared with the trip booking; re-exported so the pages get them from here.
export { isEmail, parseContact, ukMobile, whatsappNumber, type Contact } from "./contact.ts";

/** A first name as typed, tidied: letters, spaces, apostrophes and hyphens, 40 at most. */
export function cleanFirstName(raw: string) {
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name || name.length > 40 || !/^[\p{L}][\p{L}' -]*$/u.test(name)) return null;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export function cleanHandle(raw: string) {
  const handle = raw.trim().replace(/^@+/, "").toLowerCase();
  return /^[a-z0-9._]{1,30}$/.test(handle) ? handle : null;
}

export function cleanSource(raw: string | null | undefined) {
  return (raw ?? "").toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, 40) || null;
}

function isLoopback(ip: string | null | undefined) {
  return !ip || ip === "unknown" || ip === "::1" || ip === "127.0.0.1" || ip.startsWith("::ffff:127.");
}

/** "Olivia" (or "Olivia S." once a booking gives a surname), else the end of their number. */
export function displayName(e: { first_name: string | null; last_name?: string | null; whatsapp?: string | null }) {
  if (e.first_name) return `${e.first_name}${e.last_name ? ` ${e.last_name.charAt(0).toUpperCase()}.` : ""}`;
  return e.whatsapp ? `Number ending ${e.whatsapp.slice(-3)}` : "Someone";
}

export function shortUniName(u: { name: string; short_name?: string | null }) {
  return u.short_name || u.name.replace(/^University of /, "").replace(/ University$/, "");
}

/** Which period an entry made now counts towards. */
function periodOf(d: Date) {
  return { draw_month: drawMonth(d), term: termFor(d).key };
}

export type Tally = {
  entered: number;
  follow: number;
  standing: number;
  month: { referral: number; story: number; total: number };
  term: { referral: number; story: number; total: number };
};

/** Entries for a month's 7 nights and a term's free trip, from the ledger. */
export function tally(entries: Entry[], month = drawMonth(), term = termFor().key): Tally {
  const live = entries.filter((e) => !e.voided_at);
  const sum = (pred: (e: Entry) => boolean) => live.filter(pred).reduce((s, e) => s + e.count, 0);
  const entered = sum((e) => e.source === "entered");
  const follow = sum((e) => e.source === "follow");
  const standing = entered + follow;
  const m = { referral: sum((e) => e.source === "referral" && e.draw_month === month), story: sum((e) => e.source === "story" && e.draw_month === month) };
  const t = { referral: sum((e) => e.source === "referral" && e.term === term), story: sum((e) => e.source === "story" && e.term === term) };
  return {
    entered,
    follow,
    standing,
    month: { ...m, total: standing + m.referral + m.story },
    term: { ...t, total: standing + t.referral + t.story },
  };
}

/** How many entries someone holds in one draw: standing ones plus what they earned in that period. */
export function entriesInDraw(entries: Entry[], kind: DrawKind, period: string) {
  return entries
    .filter((e) => !e.voided_at && (STANDING.includes(e.source) || (kind === "monthly" ? e.draw_month === period : e.term === period)))
    .reduce((s, e) => s + e.count, 0);
}

export function periodEnd(kind: DrawKind, period: string) {
  return kind === "monthly" ? endOfMonth(period) : termEnd(termByKey(period));
}

export function periodLabel(kind: DrawKind, period: string) {
  return kind === "monthly" ? monthLabel(period) : `${termByKey(period).label} ${period.slice(0, 4)}`;
}

/** The next two draws, for the prize tiles. */
export function nextDraws(now = new Date()) {
  const term = termFor(now);
  return {
    monthDate: longDate(drawDate(drawMonth(now))),
    termDate: longDate(termDrawDate(term.key)),
    termLabel: term.label,
    monthName: monthLabel(drawMonth(now)).split(" ")[0] ?? "",
  };
}

// ---------------------------------------------------------------------------
// Public actions: the student pages

/** `creator`: the creator's first name when this isn't a uni but a creator's own giveaway (creators.ts), else null.
 *  `opened`: when its giveaway opened, for the double week (entryValue). `doubleWeek`: that week, while it's on. */
export type PublicUni = { name: string; short: string; slug: string; creator: string | null; opened: string | null; doubleWeek: ReturnType<typeof doubleWeek> };

function publicUni(u: Uni, now = new Date()): PublicUni {
  const opened = u.giveaway_opened_at ?? null;
  return { name: u.name, short: shortUniName(u), slug: u.slug ?? "", creator: creatorFor(u.slug)?.name ?? null, opened, doubleWeek: doubleWeek(opened, now) };
}

export async function home(store: GiveawayStore) {
  // Real unis only: a creator's giveaway is reached through their own link, not the uni picker.
  const unis = (await store.liveUnis()).filter((u) => u.slug && !creatorFor(u.slug)).map((u) => publicUni(u)).sort((a, b) => a.short.localeCompare(b.short));
  return { unis, draws: nextDraws() };
}

/** "Unlock your uni": how close a giveaway page is to its own monthly winner. */
export type Unlock = { month: string; monthName: string; signups: number; needed: number; left: number; unlocked: boolean };

export function unlockFor(signups: number, month: string): Unlock {
  return { month, monthName: monthLabel(month).split(" ")[0] ?? "", signups, needed: OWN_DRAW_AT, left: Math.max(0, OWN_DRAW_AT - signups), unlocked: signups >= OWN_DRAW_AT };
}

/** New sign-ups on a giveaway page in a draw month, against the bar for its own winner. */
export async function unlockMeter(store: GiveawayStore, universityId: string, month = drawMonth()) {
  const signups = (await store.uniSignups(month)).find((c) => c.university_id === universityId)?.signups ?? 0;
  return unlockFor(signups, month);
}

/** The sign-up page: the uni, and who sent them if they came in on a mate's link. */
export async function uniPage(store: GiveawayStore, slug: string, ref?: string | null, token?: string | null) {
  const uni = await store.uniBySlug(slug);
  if (!uni || !uni.giveaway_live) return { uni: null };
  const code = cleanShareCode(ref);
  const referrer = code ? await store.entrantBy("referral_code", code) : null;
  // This phone's own entry, if it has one (a trip booking alone doesn't count).
  const mine = await entrantByToken(store, token);
  return {
    uni: publicUni(uni),
    unlock: await unlockMeter(store, uni.id),
    referrer: referrer?.entered_at ? { name: referrer.first_name ?? "A mate", code: referrer.referral_code ?? "" } : null,
    alreadyIn: !!mine?.entered_at,
    draws: nextDraws(),
  };
}

export type EnterInput = {
  slug: string;
  first_name: string;
  /** Their Instagram handle: optional, but needed for the follow tick and story shares to be checked. */
  instagram?: string | null;
  /** The WhatsApp box (UK or with a country code). Sent with `email` by the page since 1 Nov 2026; older pages sent it on its own. */
  whatsapp?: string | null;
  /** The email box. Its presence marks the current page, where WhatsApp and email are both required. */
  email?: string | null;
  /** The "WhatsApp or email" box of pages cached from before 1 Nov 2026. */
  contact?: string | null;
  ref?: string | null;
  src?: string | null;
  token?: string | null;
  /** Ticked "I follow @madmonkeyhostels": +1 straight away. The winner's follow is checked by hand. */
  follows?: boolean;
};
export type EnterContext = { ip?: string | null; userAgent?: string | null; now?: Date };
export type EnterResult =
  // token is null when they were already on the list from a trip booking made on another phone.
  | { ok: true; token: string | null; slug: string }
  | { ok: false; already: true; slug: string }
  | { ok: false; error: string; field?: "first_name" | "contact" | "whatsapp" | "email" | "instagram" };

/** How to reach them, from the two boxes of the current page or the one box of an older one. */
function reachFrom(input: EnterInput): { whatsapp: string | null; email: string | null; emailNormalised: string | null } | { error: string; field: "contact" | "whatsapp" | "email" } {
  if (typeof input.email === "string") {
    const number = parseWhatsapp(input.whatsapp ?? "");
    if ("error" in number) return { error: number.error, field: "whatsapp" };
    const mail = parseEmail(input.email);
    if ("error" in mail) return { error: mail.error, field: "email" };
    return { whatsapp: number.whatsapp, email: mail.email, emailNormalised: mail.emailNormalised };
  }
  const contact = parseContact(input.contact ?? input.whatsapp ?? "");
  if ("error" in contact) return { error: contact.error, field: "contact" };
  return contact.kind === "whatsapp"
    ? { whatsapp: contact.whatsapp, email: null, emailNormalised: null }
    : { whatsapp: null, email: contact.email, emailNormalised: contact.emailNormalised };
}

async function uniqueShareCode(store: GiveawayStore, firstName: string) {
  for (let i = 0; i < 20; i++) {
    const code = shareCode(firstName);
    if (!(await store.entrantBy("referral_code", code))) return code;
  }
  return shareCode(`${firstName}X`);
}

/**
 * The whole sign-up: a first name, a WhatsApp number and an email, with their Instagram handle optional (Ewan,
 * 1 Nov 2026). Numbers from anywhere are fine: international students count. The uni comes from the link. They're
 * in both draws straight away, their share link is issued, and whoever sent them gets their mate entries. Ewan
 * sends the welcome by hand later, on WhatsApp or by email.
 */
export async function enter(store: GiveawayStore, input: EnterInput, ctx: EnterContext = {}): Promise<EnterResult> {
  const uni = await store.uniBySlug(input.slug);
  if (!uni || !uni.giveaway_live || !uni.slug) return { ok: false, error: "That uni isn't live yet." };

  const firstName = cleanFirstName(input.first_name ?? "");
  if (!firstName) return { ok: false, error: "Pop your first name in, so your mates know it's you.", field: "first_name" };
  // Older sign-up pages (still cached in some browsers, and live until a publish lands) keep their own rules: the
  // first page sent the number alone, with Instagram only behind the follow tick; the next sent one contact box
  // with Instagram required. On the current page Instagram is optional unless they tick the follow box.
  const current = typeof input.email === "string";
  const legacy = !current && input.contact == null && typeof input.whatsapp === "string";
  const handle = cleanHandle(input.instagram ?? "");
  if (current) {
    if (!handle && (input.follows || (input.instagram ?? "").trim())) return { ok: false, error: "Add your Instagram, like @yourname, so we can check the follow.", field: "instagram" };
  } else if (!handle && (!legacy || input.follows)) {
    return { ok: false, error: "Add your Instagram, like @yourname. It's how we check story shares and the winner.", field: "instagram" };
  }
  const reach = reachFrom(input);
  if ("error" in reach) return { ok: false, error: reach.error, field: reach.field };
  const { whatsapp, email, emailNormalised } = reach;

  // One entry per person: per number, per email and per Instagram account. We never hand back someone else's
  // link for a typed-in number or email: only to the phone that already holds it.
  const byNumber = whatsapp ? await store.entrantBy("whatsapp", whatsapp) : null;
  const byEmail = emailNormalised ? await store.entrantBy("email_normalised", emailNormalised) : null;
  const entered = [byNumber, byEmail].find((e) => e?.entered_at);
  if (entered) return input.token && input.token === entered.token ? { ok: true, token: entered.token, slug: uni.slug } : { ok: false, already: true, slug: uni.slug };
  const existing = byNumber ?? byEmail;
  const byHandle = handle ? await store.entrantBy("instagram_handle", handle) : null;
  const mine = !!existing && !!input.token && input.token === existing.token;
  if (byHandle && byHandle.id !== existing?.id) {
    if (byHandle.entered_at) return input.token && input.token === byHandle.token ? { ok: true, token: byHandle.token, slug: uni.slug } : { ok: false, already: true, slug: uni.slug };
    return { ok: false, error: "That Instagram account is already on our list with different details. Use the number or email you gave before.", field: "instagram" };
  }

  const now = ctx.now ?? new Date();
  if (!isLoopback(ctx.ip)) {
    const recent = await store.entrantsFromIpSince(ctx.ip!, new Date(now.getTime() - 3_600_000));
    if (recent >= ENTRIES_PER_IP_PER_HOUR) return { ok: false, error: "Loads of people are entering on this Wi-Fi right now. Switch to mobile data, or try again in a bit." };
  }

  // Their mate's link. Nobody refers themselves.
  const code = cleanShareCode(input.ref);
  const found = code ? await store.entrantBy("referral_code", code) : null;
  const self = !!found && ((!!whatsapp && found.whatsapp === whatsapp) || (!!emailNormalised && found.email_normalised === emailNormalised) || (!!handle && found.instagram_handle === handle));
  const referrer = found && found.entered_at && !self ? found : null;
  const follows = input.follows === true;

  const at = now.toISOString();
  // On the list from a trip booking, not yet in the giveaway: enter them now, filling only the gaps.
  if (existing) {
    await store.updateEntrant(existing.id, {
      entered_at: at,
      ...(whatsapp ? { whatsapp_consent: true } : {}),
      ...(existing.whatsapp || !whatsapp ? {} : { whatsapp }),
      ...(existing.email || !email ? {} : { email, email_normalised: emailNormalised }),
      ...(existing.first_name ? {} : { first_name: firstName }),
      ...(existing.instagram_handle || !handle ? {} : { instagram_handle: handle }),
      ...(follows ? { declared_follow: true } : {}),
      ...(existing.referral_code ? {} : { referral_code: await uniqueShareCode(store, existing.first_name ?? firstName) }),
      ...(existing.referred_by || !referrer ? {} : { referred_by: referrer.id }),
      ...(existing.source && existing.source !== "trip" ? {} : { source: cleanSource(input.src) ?? existing.source }),
    });
    await creditEntry(store, existing.id, existing.referred_by ? null : referrer, now, follows, uni.giveaway_opened_at);
    return { ok: true, token: mine ? existing.token : null, slug: uni.slug };
  }

  const created = await store.insertEntrant({
    token: privateToken(),
    university_id: uni.id,
    first_name: firstName,
    last_name: null,
    email,
    email_normalised: emailNormalised,
    whatsapp,
    instagram_handle: handle,
    declared_follow: follows,
    follow_verified: false,
    whatsapp_consent: !!whatsapp, // part of the T&Cs; they can reply STOP any time
    over18: true, // confirmed by entering, per the T&Cs
    source: cleanSource(input.src),
    referral_code: await uniqueShareCode(store, firstName),
    referred_by: referrer?.id ?? null,
    entered_at: at,
    messaged_at: null,
    ip: ctx.ip ?? null,
    user_agent: ctx.userAgent?.slice(0, 300) ?? null,
  });
  if (created === "taken") return { ok: false, already: true, slug: uni.slug };
  await creditEntry(store, created.id, referrer, now, follows, uni.giveaway_opened_at);
  return { ok: true, token: created.token, slug: uni.slug };
}

/** Their entries for entering and for ticking the follow box, and the mate entries for whoever sent them. All double in
 *  the giveaway's own first week (`openedAt`), including the mate entries: the mate got in on this giveaway's page. */
async function creditEntry(store: GiveawayStore, entrantId: string, referrer: Entrant | null, now: Date, follows = false, openedAt?: string | null) {
  const period = periodOf(now);
  const rows: NewEntry[] = [{ entrant_id: entrantId, source: "entered", count: entryValue("entered", now, openedAt), referral_id: null, ...period }];
  if (follows) rows.push({ entrant_id: entrantId, source: "follow", count: entryValue("follow", now, openedAt), referral_id: null, ...period });
  if (referrer) {
    const referral = await store.insertReferral({ kind: "giveaway", referrer_id: referrer.id, referee_id: entrantId, status: "confirmed", confirmed_at: now.toISOString() });
    rows.push({ entrant_id: referrer.id, source: "referral", count: referralValue(now, openedAt), referral_id: referral.id, ...period });
  }
  await store.insertEntries(rows);
}

/** When someone's uni's giveaway opened, for its double week. */
async function openedAtFor(store: GiveawayStore, universityId: string) {
  return (await store.liveUnis()).find((u) => u.id === universityId)?.giveaway_opened_at ?? null;
}

async function entrantByToken(store: GiveawayStore, token: string | null | undefined) {
  if (!token || !TOKEN_PATTERN.test(token)) return null;
  return store.entrantBy("token", token);
}

export async function sharedStoryThisWeek(store: GiveawayStore, entrantId: string, now = new Date()) {
  const since = weekStart(now).getTime();
  return (await store.liveEntries(entrantId)).some((e) => e.source === "story" && new Date(e.created_at).getTime() >= since);
}

/** Top ten at a uni by mates brought in this term. */
export async function leaderboard(store: GiveawayStore, universityId: string, term = termFor().key, limit = 10) {
  const rows = await store.referralLeaders(universityId, term, limit);
  const people = await store.entrantsById(rows.map((r) => r.entrant_id));
  return rows.map((r) => {
    const p = people.find((x) => x.id === r.entrant_id);
    return { id: r.entrant_id, name: p ? displayName(p) : "Someone", mates: r.mates };
  });
}

/** Uni against uni: who has the most sign-ups this month. Every live uni is listed, even on zero (creators aren't unis, so they're left out). */
export async function standings(store: GiveawayStore, now = new Date()) {
  const month = drawMonth(now);
  const [unis, counts] = await Promise.all([store.liveUnis(), store.uniSignups(month)]);
  const by = new Map(counts.map((c) => [c.university_id, c.signups]));
  const rows = unis
    .filter((u) => u.slug && !creatorFor(u.slug))
    .map((u) => ({ slug: u.slug!, short: shortUniName(u), signups: by.get(u.id) ?? 0 }))
    .sort((a, b) => b.signups - a.signups || a.short.localeCompare(b.short));
  return { month, monthName: monthLabel(month).split(" ")[0] ?? "", rows };
}

/** Everything on someone's "my entries" page. */
export async function mePage(store: GiveawayStore, token: string | null | undefined, now = new Date()) {
  const me = await entrantByToken(store, token);
  // Booked the trip but never entered: the sign-up page enters them (and this phone keeps its link).
  if (!me || !me.entered_at) return { me: null };
  const uni = (await store.liveUnis()).find((u) => u.id === me.university_id) ?? null;
  const term = termFor(now);
  const entries = await store.liveEntries(me.id);
  const board = await leaderboard(store, me.university_id, term.key);
  return {
    me: {
      firstName: me.first_name,
      shareCode: me.referral_code ?? "",
      instagram: me.instagram_handle,
      follows: me.declared_follow,
    },
    uni: uni ? publicUni(uni, now) : null,
    uniSlug: uni?.slug ?? null,
    unlock: await unlockMeter(store, me.university_id, drawMonth(now)),
    tally: tally(entries, drawMonth(now), term.key),
    storyThisWeek: await sharedStoryThisWeek(store, me.id, now),
    board: board.map((r) => ({ name: r.name, mates: r.mates, isMe: r.id === me.id })),
    draws: nextDraws(now),
  };
}

export type ActionResult = { ok: true; result?: string } | { ok: false; error: string };

/** Optional, after entering: their Instagram unlocks the follow entry and the weekly story entry. */
export async function addInstagram(store: GiveawayStore, token: string, rawHandle: string, follows: boolean, now = new Date()): Promise<ActionResult> {
  const me = await entrantByToken(store, token);
  if (!me) return { ok: false, error: "We couldn't find your entry." };
  const handle = cleanHandle(rawHandle);
  if (!handle) return { ok: false, error: "Just your handle, like @yourname." };
  const clash = await store.entrantBy("instagram_handle", handle);
  if (clash && clash.id !== me.id) return { ok: false, error: "That Instagram account is already in the giveaway." };
  await store.updateEntrant(me.id, { instagram_handle: handle, declared_follow: follows || me.declared_follow });
  const hasFollow = (await store.liveEntries(me.id)).some((e) => e.source === "follow");
  if (follows && !hasFollow) {
    const opened = await openedAtFor(store, me.university_id);
    await store.insertEntries([{ entrant_id: me.id, source: "follow", count: entryValue("follow", now, opened), referral_id: null, ...periodOf(now) }]);
  }
  return { ok: true };
}

/**
 * Entries for sharing the post to their story, once a week. With no Instagram API
 * the student says they've done it; Ewan checks the winner against Mad
 * Monkey's story mentions before announcing, and can void it from the desk.
 */
export async function claimStory(store: GiveawayStore, token: string, now = new Date()): Promise<ActionResult> {
  const me = await entrantByToken(store, token);
  if (!me) return { ok: false, error: "We couldn't find your entry." };
  if (!me.instagram_handle) return { ok: false, error: "Add your Instagram first, so we can match your story." };
  if (await sharedStoryThisWeek(store, me.id, now)) return { ok: true, result: "already" };
  const opened = await openedAtFor(store, me.university_id);
  await store.insertEntries([{ entrant_id: me.id, source: "story", count: entryValue("story", now, opened), referral_id: null, ...periodOf(now), created_at: now.toISOString() }]);
  return { ok: true, result: "added" };
}

// ---------------------------------------------------------------------------
// Desk actions: the draw

/**
 * Who is in the hat, and with how many entries. Monthly: standing entries plus
 * what was earned that month. Termly: standing plus what was earned that term.
 * Only people who were in by the end of the period; `exclude` drops winners
 * who failed the check on an earlier go at the same draw.
 */
export async function drawSnapshot(store: GiveawayAdminStore, kind: DrawKind, period: string, universityId: string | null, exclude: string[] = []) {
  const pool = await store.drawPool(universityId, periodEnd(kind, period));
  return pool
    .filter((p) => !exclude.includes(p.id))
    .sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .map((p) => ({ id: p.id, name: displayName(p), entries: entriesInDraw(p.entries, kind, period) }))
    .filter((r) => r.entries > 0);
}

/** Runs a draw: snapshot, a fresh seed, a weighted pick. Saved with everything needed to prove it. */
export async function runDraw(store: GiveawayAdminStore, kind: DrawKind, period: string, universityId: string | null) {
  const earlier = await store.drawsFor(kind, period, universityId);
  const live = earlier.find((d) => d.status !== "voided");
  if (live) return { ok: false as const, error: "This draw has already been run. Redraw it if the winner didn't check out." };
  // A uni's own monthly winner has to be unlocked: OWN_DRAW_AT new sign-ups that month. Below it, they're in the shared draw.
  if (kind === "monthly" && universityId) {
    const meter = await unlockMeter(store, universityId, period);
    if (!meter.unlocked) {
      const uni = (await store.liveUnis()).find((u) => u.id === universityId);
      const name = uni ? (creatorFor(uni.slug)?.name ?? shortUniName(uni)) : "This page";
      return { ok: false as const, error: `${name} had ${meter.signups} new sign-up${meter.signups === 1 ? "" : "s"} in ${monthLabel(period)}, under the ${OWN_DRAW_AT} for its own winner. They're all in the shared draw (Every uni, one winner).` };
    }
  }
  // Nobody wins twice in a month: whoever won another monthly draw this month (and wasn't voided) sits this one out.
  const winners = kind === "monthly" ? (await store.drawsInPeriod(kind, period)).filter((d) => d.status !== "voided").map((d) => d.winner_id) : [];
  const exclude = [...earlier.filter((d) => d.status === "voided").map((d) => d.winner_id), ...winners];
  const snapshot = await drawSnapshot(store, kind, period, universityId, exclude);
  const seed = newSeed();
  const winner = await pickWinner(snapshot, seed);
  if (!winner) return { ok: false as const, error: "Nobody is in this draw yet." };
  const draw = await store.insertDraw({
    kind,
    period,
    university_id: universityId,
    prize: kind === "monthly" ? monthlyPrize(period) : TERMLY_PRIZE,
    seed,
    snapshot,
    total_entries: totalEntries(snapshot),
    winner_id: winner.id,
    status: "drawn",
  });
  return { ok: true as const, draw };
}

/** The winner checked out: they replied on WhatsApp, follow us, and their story shares were real. */
export async function confirmDraw(store: GiveawayAdminStore, drawId: string, now = new Date()): Promise<ActionResult> {
  const draw = await store.drawById(drawId);
  if (!draw || draw.status !== "drawn") return { ok: false, error: "That draw isn't waiting on a check." };
  await store.updateDraw(draw.id, { status: "confirmed", confirmed_at: now.toISOString() });
  await store.updateEntrant(draw.winner_id, { follow_verified: true });
  return { ok: true };
}

/** The winner didn't check out: void this go, and draw again without them. */
export async function redraw(store: GiveawayAdminStore, drawId: string, note: string) {
  const draw = await store.drawById(drawId);
  if (!draw || draw.status !== "drawn") return { ok: false as const, error: "Only a draw that's still being checked can be redrawn." };
  await store.updateDraw(draw.id, { status: "voided", note: note.trim().slice(0, 300) || null });
  return runDraw(store, draw.kind, draw.period, draw.university_id);
}

/** Re-runs a saved draw from its snapshot and seed. True when it lands on the same winner. */
export async function proveDraw(draw: Pick<Draw, "snapshot" | "seed" | "winner_id">) {
  return (await pickWinner(draw.snapshot, draw.seed))?.id === draw.winner_id;
}
