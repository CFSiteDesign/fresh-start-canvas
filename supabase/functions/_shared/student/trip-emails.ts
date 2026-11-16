// The trip emails: four short, personal notes from Ewan to every giveaway sign-up whose uni has a trip on sale, pushing
// them onto it. Memories and the good stuff, in the same plain style as the dashboard's outreach (Ewan, 16 Nov 2026):
//   1 The summer you'll still talk about   2 Nobody remembers revision week   3 Who are you taking?   4 Last one from me
// The first goes 4 to 5 days after the info pack (pack-email.ts), then one every 4 to 5 days. Dates, price and today's
// weekly amount are read when each one goes, so they're never out of date. Stops for anyone who books, or who replies
// "no thanks" and is switched off on the desk (entrants.trip_emails_off). Sent by the trip-pack-email job, a few an hour
// in UK daytime, through Ewan's Gmail like the welcome email.

import { tripPackFor } from "../portal/trip-videos.ts";
import { creatorFor } from "./creators.ts";
import { PRIVATE_SALE } from "./desk.ts";
import { shortUniName } from "./giveaway.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "./money.ts";
import { tripDates } from "./pack-email.ts";
import { LADDER, tripReady, weeklyPrice, type ReadyTrip, type TripStore, type UniTrip } from "./trip.ts";
import { esc, sendWelcomeMail, type Send } from "./welcome-email.ts";

export const TRIP_EMAIL_STEPS = 4;
/** Days between emails: at least this, plus up to a day more, different for each person. */
export const TRIP_EMAIL_GAP_DAYS = 4;
const HOUR = 3_600_000;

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
};

export type TripEmailInput = {
  firstName: string | null;
  /** The uni's short name, or the creator's first name on a creator's own trip (`creator`: Amber's). */
  uni: string;
  creator?: boolean;
  destination: string;
  /** "12–24 June 2027". */
  dates: string;
  /** The month it leaves: "June". */
  month: string;
  price: string;
  /** Today's weekly amount: "£13.27 a week". */
  weekly: string;
  spots: number;
  url: string;
  pack: string;
};

const OPT_OUT = 'P.S. Not for you? Reply "no thanks" and I won\'t email about the trip again.';

/** Email `step` (1 to 4): a subject and the email, as plain text and as the same words in simple HTML. Pure, so it's tested. */
export function tripEmail(step: number, i: TripEmailInput): { subject: string; text: string; html: string } {
  const m = MOMENTS[i.destination];
  if (!m) throw new Error(`No trip emails for ${i.destination}`);
  const first = i.firstName?.trim() || "";
  const hi = first ? `Hi ${first},` : "Hi there,";
  const to = (s: string) => (first ? `${first}, ${s.charAt(0).toLowerCase()}${s.slice(1)}` : s);
  const deposit = gbp(DEPOSIT_PENCE);
  // "Three mates gets you £30 off your trip, four gets you £60 off, ": the ladder's money rungs.
  const words = ["no", "one", "two", "three", "four", "five", "six"];
  const mates = LADDER.filter((r) => r.cashPence > 0)
    .map((r, n) => (n ? `${words[r.mates] ?? r.mates} gets you ${gbp(r.cashPence)} off, ` : `${(words[r.mates] ?? String(r.mates)).replace(/^./, (c) => c.toUpperCase())} mates gets you ${gbp(r.cashPence)} off your trip, `))
    .join("");
  // Paragraphs; a list is a string[].
  let subject: string;
  let body: (string | string[])[];
  if (step === 1) {
    subject = to("The summer you'll still talk about");
    body = [
      "It's Ewan from Mad Monkey again. Quick one.",
      `${i.creator ? "Ask anyone about their best summer and it's never the one they stayed home." : "Ask anyone what they remember from uni and it's never a lecture."} It's the trip. The sunrise you nearly didn't get up for, the night that went on way too long, the people you met on day one who end up being your best mates.`,
      `That's ${i.uni}'s ${i.destination} trip, ${i.dates}: ${m.teaser}. ${m.sorted}`,
      `${deposit} holds your spot, then it's ${i.weekly} if you book now: ${i.url}`,
      "Any questions, just reply. I read every one.",
    ];
  } else if (step === 2) {
    subject = to(i.creator ? "Nobody remembers a summer at home" : "Nobody remembers revision week");
    body = [
      `Picture ${i.month}.${i.creator ? "" : " Exams done."} Instead of another summer at home, ${m.picture} with people${i.creator ? "" : ` from ${i.uni}`} you didn't know a month ago.`,
      "What's actually on the plan:",
      m.list,
      `All in for ${i.price} (flights not included). Every day is in the info pack: ${i.pack}`,
      `${deposit} holds your spot: ${i.url}`,
    ];
  } else if (step === 3) {
    subject = to("Who are you taking?");
    body = [
      "The best trips are the ones you do with your people.",
      `When you book your spot on ${i.uni}'s ${i.destination} trip, you get your own link. Every mate who books on it gets ${gbp(FRIEND_DISCOUNT_PENCE)} off. ${mates}and whoever brings the most mates ${i.creator ? "on the trip" : `at ${i.uni}`} goes free.`,
      `So get the group chat going: ${i.url}`,
      `${deposit} holds a spot each, and you can pay the rest weekly.`,
    ];
  } else {
    subject = to("Last one from me on this");
    body = [
      "I'll leave you alone after this one, promise.",
      `${i.uni}'s trip to ${i.destination} is ${i.dates}, and there are ${i.spots} spots. Right now it's ${deposit} to hold yours and ${i.weekly} after that. The weekly amount goes up a little each week as ${i.month} gets closer, because there are fewer weeks left to pay it off, so now's the cheapest it'll be.`,
      `If you've been thinking about it: ${i.url}`,
      "If you'd rather chat it through first, just reply.",
    ];
  }
  const all = [hi, ...body, "Ewan\nMad Monkey", OPT_OUT];
  const text = all.map((p) => (Array.isArray(p) ? p.map((x) => `- ${x}`).join("\n") : p)).join("\n\n");
  const link = (s: string) => esc(s).replace(/https?:\/\/[^\s<]+[^\s<.,:;)]/g, (u) => `<a href="${u}">${u}</a>`);
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;font-size:15px;line-height:1.55;color:#222">${all
    .map((p) => (Array.isArray(p) ? `<ul style="margin:0 0 14px;padding-left:22px">${p.map((x) => `<li>${link(x)}</li>`).join("")}</ul>` : `<p style="margin:0 0 14px">${link(p).replace(/\n/g, "<br>")}</p>`))
    .join("")}</div>`;
  return { subject, text, html };
}

/** 4 to 5 days, different for each person, so the emails don't all land in step. */
export function gapFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (TRIP_EMAIL_GAP_DAYS * 24 + (h % 24)) * HOUR;
}

/** The trips with emails, by uni id: on sale, a pack to link to, and not Thailand (private sale only). */
function emailTrips(unis: UniTrip[], site: string) {
  const out = new Map<string, { u: ReadyTrip; pack: string }>();
  for (const u of unis) {
    if (!tripReady(u) || PRIVATE_SALE.has(u.destination) || !MOMENTS[u.destination]) continue;
    const pack = tripPackFor({ slug: u.slug, destination: u.destination, days: u.trip_days, price_pence: u.price_pence, route: u.route.split(","), flights_included: u.flights_included });
    if (pack) out.set(u.id, { u, pack: `${site}${pack}` });
  }
  return out;
}

/**
 * Sends the next trip emails: each person's next step, once their last email from us is 4 to 5 days old, oldest
 * first, at most `limit`. Stops at the first failed send, so a Gmail problem doesn't burn through the list.
 */
export async function sendTripEmails(store: TripStore, opts: { site: string; limit: number; now?: Date; send?: Send; pause?: () => Promise<void> }) {
  const now = opts.now ?? new Date();
  const send = opts.send ?? sendWelcomeMail;
  const results: { entrant: string; step?: number; sent: boolean; reason?: string }[] = [];
  if (opts.limit <= 0) return results;
  const trips = emailTrips(await store.tripUnis(), opts.site);
  if (!trips.size) return results;
  const due = await store.entrantsDueTripEmail([...trips.keys()], new Date(now.getTime() - TRIP_EMAIL_GAP_DAYS * 24 * HOUR), opts.limit * 4);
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
    const departs = new Date(`${u.departure_date}T00:00:00Z`);
    const creator = creatorFor(u.slug);
    const mail = tripEmail(step, {
      firstName: e.first_name,
      uni: creator?.name ?? shortUniName(u),
      creator: !!creator,
      destination: u.destination,
      dates: tripDates(u.departure_date, u.return_date),
      month: departs.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" }),
      price: gbp(u.price_pence),
      weekly: weeklyPrice(u, now).hook,
      spots: u.soft_cap,
      url: `${opts.site}/trip/${u.slug}?src=trip-email-${step}`,
      pack,
    });
    if (results.length) await opts.pause?.();
    const r = await send({ to: e.email, subject: mail.subject, html: mail.html, text: mail.text });
    results.push({ entrant: e.id, step, ...r });
    if (!r.sent) break;
    await store.markTripEmailed(e.id, e.email_normalised, step, now.toISOString());
  }
  return results;
}
