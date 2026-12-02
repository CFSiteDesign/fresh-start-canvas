// The sales engine's emails (Ewan, 16 and 18 Nov 2026). Every giveaway sign-up whose uni has a trip on sale gets five
// short, personal notes from Ewan selling them onto it, in the dashboard outreach's plain style:
//   1 First look      it's their uni's own trip, and if they're doing Southeast Asia this summer anyway, it starts here
//   2 Revision week   what's actually on the plan, from the day-by-day plan
//   3 Your crew       get the whole group chat on it, 6 to 10 mates, and the ladder for whoever does
//   4 Keep going      the trip is the start of their summer: 15% off Mad Monkey beds for 60 days after it
//   5 Cheapest now    the spots still open, and the weekly amount only goes up from here
// Who they are changes the words. Organisers (they've brought mates into the giveaway) hear "you've already got a crew",
// because those mates count for them when they book. A mate someone brought in hears who brought them and that they get
// £15 off for it, which is true: their first-touch referrer counts when they book.
// Two one-offs sit around a booking: a nudge the day after it stops before the £50 deposit, and "you're in, now get your
// crew" with their own link once the deposit clears.
// Nothing here makes a number up: spots, dates, price and today's weekly amount are read when each email goes. Links
// carry the person's private token (?t=), so the trip page knows them and the desk sees who opened it.
// The first goes 4 to 5 days after the info pack (pack-email.ts), then one every 4 to 5 days. Stops for anyone who
// books, or who replies "no thanks" and is switched off on the desk (entrants.trip_emails_off). Sent by the hourly
// trip-pack-email job, a few an hour in UK daytime, through Ewan's Gmail like the welcome email, and only while the
// desk's "trip emails" switch (settings.trip_emails_live) is on.
// Christmas 2026 (Ewan, 19 Nov): one more, while they're home, for their parents (christmasEmail), to everyone who
// hasn't booked, whether they've had all five or not. It goes 18 to 22 December, and the five pause from 18 to 27
// December so it's the only one over Christmas. None of the five promises it's the last email, so this breaks no promise.

import { tripPackFor } from "../portal/trip-videos.ts";
import { creatorFor } from "./creators.ts";
import { PRIVATE_SALE, type GiveawayDeskStore } from "./desk.ts";
import { christmasTrip, shortUniName } from "./giveaway.ts";
import { itineraryFor } from "./itineraries.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "./money.ts";
import { tripDates } from "./pack-email.ts";
import { salesEngineLive } from "./sales-board.ts";
import { spotsState } from "./spots.ts";
import {
  afterTripLine,
  crewLine,
  LADDER,
  TRIP_EMAIL_STEPS,
  tripReady,
  weeklyPrice,
  type Booking,
  type ReadyTrip,
  type TripStore,
  type UniTrip,
} from "./trip.ts";
import { esc, sendWelcomeMail, type Send } from "./welcome-email.ts";

export { TRIP_EMAIL_STEPS };
/** Days between emails: at least this, plus up to a day more, different for each person. */
export const TRIP_EMAIL_GAP_DAYS = 4;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

/** What each trip's emails say about it, all from its day-by-day plan (itineraries.ts). */
const MOMENTS: Record<string, { teaser: string; sorted: string; picture: string; list: string[] }> = {
  Indonesia: {
    teaser: "a sunrise hike up a volcano, swimming with manta rays, a boat party off Gili T and three days learning to surf in Lombok",
    sorted: "Every bed, boat and transfer sorted.",
    picture: "you're jumping off a boat in Indonesia",
    list: [
      "Mt Batur at sunrise, then ice baths to recover",
      "Snorkelling with manta rays off Nusa Penida",
      "A foam party with a live DJ, on an island with no cars",
      "The Mad Monkey boat party, then unlimited BBQ",
      "Three days of surf camp in Lombok",
    ],
  },
  Cambodia: {
    teaser: "Angkor Wat at sunrise, the Siem Reap pub crawl, a boat party on Koh Rong and a jungle rave till sunrise at Nestival",
    sorted: "Every bed, bus and ferry sorted.",
    picture: "you're running into the sea on Koh Rong",
    list: [
      "Angkor Wat at sunrise, with a guide",
      "The legendary Siem Reap pub crawl",
      "The Koh Rong boat party and beach fireshows",
      "Nestival: a beach and jungle rave till sunrise, ticket included",
      "Sunset cruises and your own private beach on Koh Sdach",
    ],
  },
  Vietnam: {
    teaser: "a boat party on Lan Ha Bay, the White Party in Hanoi, four days riding the Ha Giang Loop and a sunset pool party in Hoi An",
    sorted: "Every bed, boat, bus and transfer sorted.",
    picture: "you're riding the Ma Pi Leng Pass on the Ha Giang Loop",
    list: [
      "A boat party on Lan Ha Bay, then a night on the boat",
      "The White Party in Hanoi: two hours of free-flow beer and live DJs",
      "Four days on the Ha Giang Loop, staying with local families",
      "The caves of Ninh Binh by sampan boat",
      "A sunset pool party in Hoi An, with free beer and a BBQ",
    ],
  },
};

/** Where Mad Monkey is after the trip: the hostels in the facts (concierge_facts.hostels). */
const ONWARD = "Bangkok and Pai, Hanoi and Hoi An, Siem Reap and Koh Rong, Vang Vieng, Bali, Gili T and the Philippines";

export type TripEmailInput = {
  firstName: string | null;
  /** The uni's short name, or the creator's first name on a creator's own trip (`creator`: Amber's). */
  uni: string;
  creator?: boolean;
  destination: string;
  days: number;
  /** "12–24 June 2027". */
  dates: string;
  /** The month it leaves: "June". */
  month: string;
  price: string;
  /** Today's weekly amount: "£13.27 a week". */
  weekly: string;
  /** The trip's spots, and how many are still open right now. */
  spots: number;
  spotsLeft: number;
  /** Their uni's trip page, with their private token on so it knows them. */
  url: string;
  pack: string;
  /** Mates they've brought into the giveaway: one or more makes them an organiser. */
  brought?: number;
  /** First name of whoever brought them into the giveaway: they get £15 off when they book. */
  invitedBy?: string | null;
  /** While the Christmas Trip Giveaway is open: when it's drawn, "Thu 17 Dec" (giveaway.ts christmasTrip). */
  christmasDraw?: string | null;
  /** December, before the Christmas email takes over: "stick it on your Christmas list". */
  christmasList?: boolean;
};

const OPT_OUT = 'P.S. Not for you? Reply "no thanks" and I won\'t email about the trip again.';

type Email = { subject: string; text: string; html: string };

/** A paragraph, a list (string[]), or a heading that starts a new part of the email, in bold under a line. */
type Paragraph = string | string[] | { heading: string };

/** Paragraphs as plain text and as the same words in simple HTML. */
function render(subject: string, paragraphs: Paragraph[]): Email {
  const text = paragraphs.map((p) => (Array.isArray(p) ? p.map((x) => `- ${x}`).join("\n") : typeof p === "string" ? p : p.heading)).join("\n\n");
  const link = (s: string) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,:;)]/g, (u) => `<a href="${u}">${u}</a>`);
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222">${paragraphs
    .map((p) =>
      Array.isArray(p)
        ? `<ul style="margin:0 0 14px;padding-left:22px">${p.map((x) => `<li>${link(x)}</li>`).join("")}</ul>`
        : typeof p === "string"
          ? `<p style="margin:0 0 14px">${link(p).replace(/\n/g, "<br>")}</p>`
          : `<p style="margin:22px 0 14px;padding-top:16px;border-top:1px solid #ddd;font-weight:bold">${esc(p.heading)}</p>`,
    )
    .join("")}</div>`;
  return { subject, text, html };
}

/** "Amy, " in front of a subject, or the subject as it is when we don't have a name. */
function addressed(firstName: string | null) {
  const first = firstName?.trim() || "";
  return { first, hi: first ? `Hi ${first},` : "Hi there,", to: (s: string) => (first ? `${first}, ${s.charAt(0).toLowerCase()}${s.slice(1)}` : s) };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Email `step` (1 to 5): a subject and the email, as plain text and as the same words in simple HTML. Pure, so it's tested.
 *  Ewan, 2 Dec 2026: "make it good and make it sell things - these are students". So: the ALL IN site's voice (short
 *  lines, full stops, the life not the logistics), the money in student terms (£50 today, the rest weekly), the spots
 *  left, and the crew. While the Christmas Trip Giveaway is open (3 to 17 Dec) each one also kills the "I'll wait for
 *  the draw" excuse: if they book and then win, we refund them. Booking never adds entries, and none of this says so. */
export function tripEmail(step: number, i: TripEmailInput): Email {
  const m = MOMENTS[i.destination];
  if (!m) throw new Error(`No trip emails for ${i.destination}`);
  const { hi, to } = addressed(i.firstName);
  const deposit = gbp(DEPOSIT_PENCE);
  const mateOff = gbp(FRIEND_DISCOUNT_PENCE);
  const whose = `${i.uni}'s ${i.destination} trip`;
  const atUni = i.creator ? "on the trip" : `at ${i.uni}`;
  const brought = i.brought ?? 0;
  const invited = i.invitedBy?.trim() || null;
  const left = `${i.spotsLeft} of ${i.spots} spots left.`;
  const money = `${deposit} today holds your spot. Then it's ${i.weekly}, all paid off before you fly.${i.christmasList ? " Or stick it on your Christmas list." : ""}`;
  let subject: string;
  let body: Paragraph[];
  if (step === 1) {
    subject = to(`This summer: ${i.destination}. ${i.spots} spots.`);
    body = [
      "It's Ewan from Mad Monkey. You entered the giveaway, so you get first look at this.",
      i.creator
        ? `${i.uni} is taking a crew to ${i.destination}. ${i.days} days. ${i.dates}. ${i.spots} spots, and that's it.`
        : `${i.uni} has its own trip. ${i.days} days in ${i.destination}. ${i.dates}. ${i.spots} spots, and that's it.`,
      `The plan: ${m.teaser}. ${m.sorted}`,
      "Come solo. Leave with a crew.",
      ...(invited ? [`${invited} brought you in, so you're ${mateOff} off already.`] : []),
      money,
      `Grab yours: ${i.url}`,
      "Questions? Just reply. I read every one.",
    ];
  } else if (step === 2) {
    subject = to(i.creator ? "Nobody remembers a summer at home" : "Nobody remembers revision week");
    body = [
      `Picture ${i.month}.${i.creator ? "" : " Exams done."} Instead of another summer at home, ${m.picture} with people${i.creator ? "" : ` from ${i.uni}`} you didn't know a month ago.`,
      "What's actually on the plan:",
      m.list,
      `${i.price} all in. Beds, boats, transfers, the lot. Flights not included. Every day is in the pack: ${i.pack}`,
      `${deposit} holds your spot. ${left}`,
      i.url,
    ];
  } else if (step === 3) {
    const ladder = `Every mate who books on your link gets ${mateOff} off. You get ${crewLine()}. Whoever brings the most mates ${atUni} goes free too.`;
    if (brought > 0) {
      subject = to("You've already got a crew");
      body = [
        `You've brought ${plural(brought, "mate")} into the giveaway. That's a crew already.`,
        `So here's the deal for whoever gets the group chat onto ${whose}. ${ladder}`,
        `${brought === 1 ? "The mate you've already brought counts" : `The ${brought} mates you've already brought count`} too: when they book, it goes towards yours, even if they book first.`,
        `Book yours, then drop your link in the chat: ${i.url}`,
        `${deposit} each holds the spots. The rest is weekly.`,
      ];
    } else {
      subject = to("Who are you taking?");
      body = [
        `Every group chat has a "we should go travelling" thread. This is where it stops being talk.`,
        `Get six or ten of you on ${whose}.`,
        `Book, and you get your own link. ${ladder}`,
        ...(invited ? [`${invited} brought you in, so you're ${mateOff} off already. Book together.`] : []),
        `Send this to the chat: ${i.url}`,
        `${deposit} each holds the spots. The rest is weekly.`,
      ];
    }
  } else if (step === 4) {
    subject = to("The trip's just the start");
    body = [
      `Here's the bit people miss: ${whose} is where your summer starts. Not where it ends.`,
      `${i.days} days in ${i.destination}, a crew from day one, every bed and transfer sorted. Then keep going. Everyone on the trip gets ${afterTripLine()}.`,
      `That's Mad Monkey in ${ONWARD}. Same crew energy, wherever you go next.`,
      `${i.price} all in. ${deposit} today. ${cap(i.weekly)} after that: ${i.url}`,
    ];
  } else {
    subject = to("Now's the cheapest it'll be");
    body = [
      "Quick one, then I'll leave you to it.",
      `${whose}. ${i.dates}. ${left}`,
      `Right now it's ${deposit} to hold yours and ${i.weekly} after that. The weekly bit goes up as ${i.month} gets closer, because there are fewer weeks left to pay it off. Today's the cheapest it'll ever be.`,
      ...(i.christmasList ? ["Christmas is coming. A trip beats socks."] : []),
      `In? ${i.url}`,
      "Rather chat it through first? Just reply.",
    ];
  }
  const ps = i.christmasDraw
    ? [`P.S. Waiting on the Christmas Trip Giveaway first? No need. It's drawn ${i.christmasDraw}. Already booked? If you win, we refund you.`, `P.P.S. ${OPT_OUT.slice(5)}`]
    : [OPT_OUT];
  return render(subject, [hi, ...body, "Ewan\nMad Monkey", ...ps]);
}

/** The day after a booking stopped before the deposit: their spot isn't held yet. */
export function nudgeEmail(i: Pick<TripEmailInput, "firstName" | "uni" | "destination" | "spots" | "spotsLeft" | "url">): Email {
  const { hi, to } = addressed(i.firstName);
  return render(to("Your spot isn't held yet"), [
    hi,
    `You started booking ${i.uni}'s ${i.destination} trip but didn't get as far as the ${gbp(DEPOSIT_PENCE)} deposit, so your spot isn't held yet. ${i.spotsLeft} of the ${i.spots} are still open.`,
    `Pick up where you left off: ${i.url}`,
    "If something went wrong at checkout, just reply and I'll sort it.",
    "Ewan\nMad Monkey",
  ]);
}

/** Once their deposit clears: you're in, here's your link, now get the group chat on it. */
export function crewEmail(i: Pick<TripEmailInput, "firstName" | "uni" | "destination" | "dates"> & { share: string }): Email {
  const { hi, to } = addressed(i.firstName);
  const rungs = LADDER.map((r) => `${plural(r.mates, "mate")}: ${r.you.charAt(0).toLowerCase()}${r.you.slice(1)}`);
  return render(to("You're in. Now get your crew"), [
    hi,
    `Your spot on ${i.uni}'s ${i.destination} trip is held: ${i.dates}. Welcome aboard.`,
    `Now the fun bit. This is your own link: ${i.share}`,
    `Every mate who books on it gets ${gbp(FRIEND_DISCOUNT_PENCE)} off, and you get more for every one:`,
    rungs,
    "Drop it in the group chat. If you're all doing Southeast Asia this summer anyway, you may as well start it together.",
    `${cap(afterTripLine())}. We send your code before you fly.`,
    "Ewan\nMad Monkey",
  ]);
}

/** Christmas 2026: the email for their parents goes from 18 December to the end of the 22nd, and the five pause from
 *  the 18th until the 28th, so it's the only one over Christmas. UK midnight is UTC midnight in December. */
export const CHRISTMAS = {
  from: new Date("2026-12-18T00:00:00Z"),
  to: new Date("2026-12-23T00:00:00Z"),
  fiveBack: new Date("2026-12-28T00:00:00Z"),
};
/** How old our last email to them has to be before the Christmas one goes, so it never lands on top of another. */
export const CHRISTMAS_GAP_DAYS = 3;
const christmasSending = (now: Date) => now >= CHRISTMAS.from && now < CHRISTMAS.to;
const fivePaused = (now: Date) => now >= CHRISTMAS.from && now < CHRISTMAS.fiveBack;

export type ChristmasInput = Pick<
  TripEmailInput,
  "firstName" | "uni" | "creator" | "destination" | "days" | "dates" | "price" | "weekly" | "spots" | "spotsLeft" | "url" | "pack"
> & {
  /** What the trip's own day-by-day plan says is included, and isn't (itineraries.ts). */
  included: string[];
  notIncluded: string[];
};

/** Christmas: one for their parents, while they're home, written so it can be forwarded as it is. The trip in a
 *  parent's terms: only what its own plan says is included (the drinks left out: not what a parent's asking about),
 *  what isn't, and what it costs. A parent replying to a forward reaches their son or daughter, not Ewan, so questions
 *  come through them. */
export function christmasEmail(i: ChristmasInput): Email {
  const { first, hi, to } = addressed(i.firstName);
  const trip = i.creator
    ? `This is a Mad Monkey trip to ${i.destination} with ${i.uni}: ${i.days} days, ${i.dates}.`
    : `This is ${i.uni}'s end-of-year trip with Mad Monkey: ${i.days} days in ${i.destination}, ${i.dates}.`;
  const open = `${i.spotsLeft} of the ${i.spots} ${i.spotsLeft === 1 ? "places is" : "places are"} still open.`;
  return render(to("One for your parents this Christmas"), [
    hi,
    `If you're home for Christmas, this one's for your parents. Everything they'll want to know about ${i.uni}'s ${i.destination} trip is below, so you can forward it or just show them on your phone.`,
    { heading: first ? `For ${first}'s parents` : "For your parents" },
    `${trip} ${open}`,
    "What's included:",
    i.included.filter((x) => !/drink/i.test(x)),
    "Not included:",
    i.notIncluded,
    `The trip is ${i.price}. ${gbp(DEPOSIT_PENCE)} holds a place, then it's ${i.weekly}, all paid off before the trip.`,
    `Every day of the plan is in the info pack: ${i.pack}`,
    `The trip page: ${i.url}`,
    first
      ? `Any questions, ask ${first} to reply to me on this email and I'll answer them myself.`
      : "Any questions, reply to me on this email and I'll answer them myself.",
    "Have a great Christmas,\nEwan\nMad Monkey",
    OPT_OUT,
  ]);
}

/** 4 to 5 days, different for each person, so the emails don't all land in step. */
export function gapFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (TRIP_EMAIL_GAP_DAYS * 24 + (h % 24)) * HOUR;
}

type EmailTrip = { u: ReadyTrip; pack: string; spots: number; spotsLeft: number };

/** The trips with emails, by uni id: on sale, a pack to link to, and not Thailand (private sale only). */
async function emailTrips(store: TripStore, unis: UniTrip[], site: string) {
  const out = new Map<string, EmailTrip>();
  for (const u of unis) {
    if (!tripReady(u) || PRIVATE_SALE.has(u.destination) || !MOMENTS[u.destination]) continue;
    const pack = tripPackFor({ slug: u.slug, destination: u.destination, days: u.trip_days, price_pence: u.price_pence, route: u.route.split(","), flights_included: u.flights_included });
    if (!pack) continue;
    const s = spotsState(u, await store.paidBookingCount(u.id));
    out.set(u.id, { u, pack: `${site}${pack}`, spots: s.tiles, spotsLeft: s.remaining });
  }
  return out;
}

type Opts = { site: string; limit: number; now?: Date; send?: Send; pause?: () => Promise<void> };
type Result = { entrant: string; step?: number; kind?: "nudge" | "crew" | "christmas"; sent: boolean; reason?: string };

const monthOf = (u: ReadyTrip) => new Date(`${u.departure_date}T00:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
const nameOf = (u: ReadyTrip) => creatorFor(u.slug)?.name ?? shortUniName(u);

/**
 * Sends the next trip emails: each person's next step, once their last email from us is 4 to 5 days old, oldest
 * first, at most `limit`. Stops at the first failed send, so a Gmail problem doesn't burn through the list. Paused over
 * Christmas (18 to 27 December), when the Christmas email is the only one.
 */
export async function sendTripEmails(store: TripStore & Pick<GiveawayDeskStore, "referralsBy">, opts: Opts) {
  const now = opts.now ?? new Date();
  const send = opts.send ?? sendWelcomeMail;
  const results: Result[] = [];
  if (opts.limit <= 0 || fivePaused(now) || !(await salesEngineLive(store))) return results;
  const trips = await emailTrips(store, await store.tripUnis(), opts.site);
  if (!trips.size) return results;
  const due = await store.entrantsDueTripEmail([...trips.keys()], new Date(now.getTime() - TRIP_EMAIL_GAP_DAYS * DAY), opts.limit * 4);
  const seen = new Set<string>();
  for (const e of due) {
    if (results.filter((r) => r.sent).length >= opts.limit) break;
    const last = e.trip_emailed_at ?? e.pack_emailed_at;
    if (!e.email || !last || now.getTime() - new Date(last).getTime() < gapFor(e.id)) continue;
    const key = e.email_normalised ?? e.email.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const trip = trips.get(e.university_id);
    if (!trip) continue;
    // Booked: nothing more to sell them.
    if ((await store.bookingsFor({ entrantId: e.id })).some((b) => b.status === "active")) {
      await store.setTripEmailsOff(e.id, true);
      results.push({ entrant: e.id, sent: false, reason: "booked" });
      continue;
    }
    const { u, pack } = trip;
    const step = (e.trip_emails_sent ?? 0) + 1;
    const brought = (await store.referralsBy(e.id)).filter((r) => r.status !== "voided").length;
    const [inviter] = e.referred_by ? await store.entrantsById([e.referred_by]) : [];
    const creator = creatorFor(u.slug);
    const mail = tripEmail(step, {
      firstName: e.first_name,
      uni: nameOf(u),
      creator: !!creator,
      destination: u.destination,
      days: u.trip_days,
      dates: tripDates(u.departure_date, u.return_date),
      month: monthOf(u),
      price: gbp(u.price_pence),
      weekly: weeklyPrice(u, now).hook,
      spots: trip.spots,
      spotsLeft: trip.spotsLeft,
      url: `${opts.site}/trip/${u.slug}?t=${e.token}`,
      pack,
      brought,
      invitedBy: inviter?.first_name ?? null,
      christmasDraw: christmasTrip(now)?.drawnShort ?? null,
      christmasList: now < CHRISTMAS.from && now.getUTCMonth() === 11,
    });
    if (results.length) await opts.pause?.();
    const r = await send({ to: e.email, subject: mail.subject, html: mail.html, text: mail.text });
    results.push({ entrant: e.id, step, ...r });
    if (!r.sent) break;
    await store.markTripEmailed(e.id, e.email_normalised, step, now.toISOString());
  }
  return results;
}

/**
 * The two one-offs around a booking, at most `limit`: "you're in, now get your crew" for deposits that cleared in the
 * last fortnight, then a nudge for bookings that stopped before the deposit 18 hours to a week ago. Each goes once.
 */
export async function sendBookingEmails(store: TripStore, opts: Opts) {
  const now = opts.now ?? new Date();
  const send = opts.send ?? sendWelcomeMail;
  const results: Result[] = [];
  if (opts.limit <= 0 || !(await salesEngineLive(store))) return results;
  const unis = new Map((await store.tripUnis()).filter(tripReady).map((u) => [u.id, u]));
  const at = now.toISOString();
  const go = async (b: Booking, kind: "nudge" | "crew", mail: (u: ReadyTrip, e: { first_name: string | null; token: string; referral_code: string | null }) => Promise<Email | null>) => {
    const u = unis.get(b.university_id);
    const [e] = await store.entrantsById([b.entrant_id]);
    const email = e?.email && u ? await mail(u, e) : null;
    if (!e?.email || !email) {
      // Nothing to send (no email, the trip's off sale, or they've booked since): don't look at it again.
      await store.updateBooking(b.id, kind === "crew" ? { crew_emailed_at: at } : { nudged_at: at });
      return null;
    }
    if (results.length) await opts.pause?.();
    const r = await send({ to: e.email, subject: email.subject, html: email.html, text: email.text });
    results.push({ entrant: e.id, kind, ...r });
    if (r.sent) await store.updateBooking(b.id, kind === "crew" ? { crew_emailed_at: at } : { nudged_at: at });
    return r.sent;
  };

  for (const b of await store.bookingsToCrewEmail(new Date(now.getTime() - 14 * DAY), opts.limit)) {
    if (results.filter((r) => r.sent).length >= opts.limit) return results;
    const ok = await go(b, "crew", async (u, e) =>
      e.referral_code
        ? crewEmail({ firstName: e.first_name, uni: nameOf(u), destination: u.destination, dates: tripDates(u.departure_date, u.return_date), share: `${opts.site}/trip/${u.slug}?r=${e.referral_code}` })
        : null,
    );
    if (ok === false) return results;
  }
  for (const b of await store.bookingsToNudge(new Date(now.getTime() - 7 * DAY), new Date(now.getTime() - 18 * HOUR), opts.limit)) {
    if (results.filter((r) => r.sent).length >= opts.limit) return results;
    const ok = await go(b, "nudge", async (u, e) => {
      // Booked since (a second try that went through): nothing to nudge.
      if ((await store.bookingsFor({ entrantId: b.entrant_id, universityId: u.id, paidOnly: true })).some((x) => x.status === "active")) return null;
      const s = spotsState(u, await store.paidBookingCount(u.id));
      return nudgeEmail({ firstName: e.first_name, uni: nameOf(u), destination: u.destination, spots: s.tiles, spotsLeft: s.remaining, url: `${opts.site}/trip/${u.slug}?t=${e.token}` });
    });
    if (ok === false) return results;
  }
  return results;
}

/**
 * Christmas: the email for their parents, once each, 18 to 22 December, at most `limit`. Everyone at a trip on sale
 * with places left who's had the info pack, isn't switched off and hasn't booked, whether they've had all five trip
 * emails or not, once our last email to them is 3 days old. It becomes their latest trip email (trip_emailed_at), so
 * the five carry on 4 to 5 days after it, from the 28th. That's also how nobody gets it twice: with the five paused,
 * only the Christmas email sets that after the 18th. Stops at the first failed send.
 */
export async function sendChristmasEmails(store: TripStore, opts: Opts) {
  const now = opts.now ?? new Date();
  const send = opts.send ?? sendWelcomeMail;
  const results: Result[] = [];
  if (opts.limit <= 0 || !christmasSending(now) || !(await salesEngineLive(store))) return results;
  const all = await emailTrips(store, await store.tripUnis(), opts.site);
  const trips = new Map([...all].filter(([, t]) => t.spotsLeft > 0 && itineraryFor(t.u)));
  if (!trips.size) return results;
  const lastBy = new Date(Math.min(now.getTime() - CHRISTMAS_GAP_DAYS * DAY, CHRISTMAS.from.getTime() - 1));
  const due = await store.entrantsDueChristmasEmail([...trips.keys()], lastBy, opts.limit * 4);
  const seen = new Set<string>();
  for (const e of due) {
    if (results.filter((r) => r.sent).length >= opts.limit) break;
    if (!e.email) continue;
    const key = e.email_normalised ?? e.email.trim().toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const trip = trips.get(e.university_id);
    if (!trip) continue;
    // Booked: they don't need selling to, and the five stop for them too.
    if ((await store.bookingsFor({ entrantId: e.id })).some((b) => b.status === "active")) {
      await store.setTripEmailsOff(e.id, true);
      results.push({ entrant: e.id, kind: "christmas", sent: false, reason: "booked" });
      continue;
    }
    const { u, pack } = trip;
    const plan = itineraryFor(u)!;
    const mail = christmasEmail({
      firstName: e.first_name,
      uni: nameOf(u),
      creator: !!creatorFor(u.slug),
      destination: u.destination,
      days: u.trip_days,
      dates: tripDates(u.departure_date, u.return_date),
      price: gbp(u.price_pence),
      weekly: weeklyPrice(u, now).hook,
      spots: trip.spots,
      spotsLeft: trip.spotsLeft,
      url: `${opts.site}/trip/${u.slug}?t=${e.token}`,
      pack,
      included: plan.included,
      notIncluded: plan.notIncluded,
    });
    if (results.length) await opts.pause?.();
    const r = await send({ to: e.email, subject: mail.subject, html: mail.html, text: mail.text });
    results.push({ entrant: e.id, kind: "christmas", ...r });
    if (!r.sent) break;
    await store.markChristmasEmailed(e.id, e.email_normalised, now.toISOString());
  }
  return results;
}
