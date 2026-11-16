// The info pack email: about a day after someone signs up to the giveaway, their uni's own trip in full. The info pack
// PDF (public/packs, see tripPackFor), the trip's live dates, the price and today's weekly price, a button to book, and
// their ambassador. Everyone signed up before it started gets it too, oldest first.
//
// Once per email address (entrants.pack_emailed_at). Sent by the trip-pack-email job: a few an hour, in UK daytime
// only, through the same Gmail as the welcome email (welcome-email.ts). Nobody whose uni has no pack, or who has
// already booked, gets one.

import { tripPackFor } from "../portal/trip-videos.ts";
import { longDate } from "./dates.ts";
import { PRIVATE_SALE } from "./desk.ts";
import { creatorFor } from "./creators.ts";
import { shortUniName } from "./giveaway.ts";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, gbp } from "./money.ts";
import { tripReady, weeklyPrice, type ReadyTrip, type TripStore, type UniTrip } from "./trip.ts";
import { FONT, TRIP_PHOTO, TRIP_STRIP, button, esc, sendWelcomeMail, uniAmbassador, type Send } from "./welcome-email.ts";

/** How long after signing up the pack goes: the welcome lands first, the pack the next day. */
export const PACK_DELAY_HOURS = 20;
/** Sent between these UK hours, so nobody gets it at 3am. */
export const PACK_HOURS = { from: 9, to: 21 };

export type PackEmailInput = {
  firstName: string | null;
  /** The uni's short name, or the creator's first name for a creator's own trip (`creator`). */
  uni: string;
  creator?: boolean;
  site: string;
  /** Their giveaway entries page. */
  me: string;
  trip: { destination: string; days: number; route: string[]; when: string; price: string; weekly: string; url: string; pack: string };
  ambassador: { name: string; instagram: string | null } | null;
};

/** "12–24 June 2027", "26 June to 8 July 2027". */
export function tripDates(departs: string, returns: string | null) {
  const a = new Date(`${departs}T00:00:00Z`);
  if (!returns) return `from ${longDate(a)}`;
  const b = new Date(`${returns}T00:00:00Z`);
  const month = (d: Date) => d.toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${longDate(a)} to ${longDate(b)}`;
  if (month(a) === month(b)) return `${a.getUTCDate()}–${b.getUTCDate()} ${month(b)} ${b.getUTCFullYear()}`;
  return `${a.getUTCDate()} ${month(a)} to ${b.getUTCDate()} ${month(b)} ${b.getUTCFullYear()}`;
}

/** The email: a subject, the designed version and plain text. Pure, so it's tested. */
export function packEmail(i: PackEmailInput): { subject: string; html: string; text: string } {
  const first = i.firstName?.trim() || "there";
  const t = i.trip;
  const subject = `${i.uni}'s ${t.destination} trip, all in one place 🌴`;
  const intro = `It's Ewan from Mad Monkey again. As well as the giveaway, ${i.creator ? `${i.uni} is taking a crew to ${t.destination}: ${t.days} days, ${t.when}` : `${i.uni} has its own end-of-year trip: ${t.days} days in ${t.destination}, ${t.when}`}. I've put the whole thing in one PDF, so you can see exactly what you'd get up to.`;
  const inside = "Every day of the trip, what's included, how paying works, and a page for your parents.";
  const money = `${t.price} all in. ${gbp(DEPOSIT_PENCE)} holds your spot, then it's ${t.weekly} if you book now. Flights aren't included.`;
  const mates = `Every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off, and whoever brings the most goes free.`;
  const ask = i.ambassador
    ? i.creator
      ? `Questions? Just message ${i.ambassador.name}${i.ambassador.instagram ? ` on Instagram, @${i.ambassador.instagram}` : ""}.`
      : `Questions? ${i.ambassador.name} is your ${i.uni} ambassador${i.ambassador.instagram ? `: message them on Instagram, @${i.ambassador.instagram}` : ""}.`
    : null;
  const photo = TRIP_PHOTO[t.destination];

  const text = [
    `Hi ${first}!`,
    intro,
    `The info pack (PDF): ${t.pack}`,
    inside,
    money,
    `Book your spot: ${t.url}`,
    mates,
    ...(ask ? [ask] : []),
    "Ewan, Mad Monkey",
    `You're getting this because you entered the Mad Monkey giveaway with ${i.uni}. Your entries: ${i.me}. Don't want emails from us? Just reply and say so. T&Cs: ${i.site}/terms`,
  ].join("\n\n");

  // The welcome email's look: a white top with the photo and a note from Ewan, then the trip as a ticket on black.
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f5efe2">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(`${t.days} days in ${t.destination}, ${t.when}. The whole trip in one PDF.`)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5efe2"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
  ${photo ? `<tr><td style="background:#ffffff;padding:0"><img src="${esc(`${i.site}${photo}`)}" width="560" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>` : ""}
  <tr><td style="${FONT}background:#ffffff;padding:26px 24px 28px;color:#0a0a0a">
    <div style="${FONT}font-size:12px;font-weight:800;letter-spacing:.08em;color:#ff01aa;text-transform:uppercase">${esc(i.uni)}${i.creator ? "'s trip" : " uni trip"}</div>
    <h1 style="${FONT}margin:6px 0 14px;font-size:28px;line-height:1.15;font-weight:900">${esc(first)}, here's ${esc(i.uni)}'s trip. 🌴</h1>
    <p style="${FONT}margin:0 0 18px;font-size:16px;line-height:1.55">Hi ${esc(first)}, ${esc(intro.charAt(0).toLowerCase() + intro.slice(1))}</p>
    ${button(t.pack, "Open the info pack (PDF)", "#ccff01")}
    <p style="${FONT}margin:12px 0 0;font-size:14px;line-height:1.5;color:#3d3a33">${esc(inside)}</p>
  </td></tr>
  <tr><td style="${FONT}background:#0a0a0a;padding:26px 20px 22px;color:#f5efe2">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5efe2;border:2px dashed #ccff01">${
      TRIP_STRIP[t.destination]
        ? `<tr><td style="padding:0"><img src="${esc(`${i.site}${TRIP_STRIP[t.destination]}`)}" width="516" alt="${esc(`${t.destination}: three moments from the trip`)}" style="display:block;width:100%;height:auto;border:0"></td></tr>`
        : ""
    }<tr><td style="${FONT}padding:18px;color:#0a0a0a">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="${FONT}vertical-align:top"><div style="font-size:11px;font-weight:800;letter-spacing:.08em;color:#6b6555">FROM</div><div style="font-size:22px;font-weight:900;text-transform:uppercase">${esc(i.uni)}</div></td>
        <td style="${FONT}vertical-align:top;text-align:right"><div style="font-size:11px;font-weight:800;letter-spacing:.08em;color:#6b6555">TO</div><div style="font-size:22px;font-weight:900;text-transform:uppercase">${esc(t.destination)}</div></td>
      </tr></table>
      <div style="border-top:2px dashed #0a0a0a;margin:14px 0"></div>
      <div style="${FONT}font-size:13px;font-weight:800;text-transform:uppercase">${esc(t.when)} · ${t.days} days</div>
      <div style="${FONT}font-size:14px;font-weight:600;line-height:1.5;margin-top:4px">${t.route.map(esc).join(" → ")}</div>
      <div style="${FONT}font-size:14px;font-weight:600;line-height:1.5;margin-top:8px">${esc(money)}</div>
      <div style="margin-top:16px">${button(t.url, "BOOK MY SPOT", "#0a0a0a", "#f5efe2")}</div>
      <p style="${FONT}margin:12px 0 0;font-size:13px;line-height:1.5">${esc(mates)}</p>
    </td></tr></table>
    ${
      ask
        ? `<p style="${FONT}margin:24px 0 0;font-size:15px;line-height:1.5;color:#f5efe2">Questions? ${i.creator ? "Just message " : ""}<b>${esc(i.ambassador!.name)}</b>${i.creator ? "" : ` is your ${esc(i.uni)} ambassador`}${
            i.ambassador!.instagram
              ? `${i.creator ? " on Instagram, " : ": message them on Instagram, "}<a href="https://instagram.com/${esc(i.ambassador!.instagram)}" style="color:#ccff01;font-weight:800">@${esc(i.ambassador!.instagram)}</a>`
              : ""
          }.</p>`
        : ""
    }
    <p style="${FONT}margin:22px 0 0;font-size:15px;color:#f5efe2">Ewan, Mad Monkey 🐒</p>
    <p style="${FONT}margin:22px 0 0;font-size:12px;line-height:1.5;color:#9a947f">You're getting this because you entered the Mad Monkey giveaway with ${esc(i.uni)}. <a href="${esc(i.me)}" style="color:#9a947f">Your entries</a>. Don't want emails from us? Just reply and say so. <a href="${esc(i.site)}/terms" style="color:#9a947f">T&amp;Cs</a></p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  return { subject, html, text };
}

/** The trips that have a pack to send, by uni id. Thailand never: it's private sale only. */
function packTrips(unis: UniTrip[], site: string) {
  const out = new Map<string, { u: ReadyTrip; pack: string }>();
  for (const u of unis) {
    if (!tripReady(u) || PRIVATE_SALE.has(u.destination)) continue;
    const pack = tripPackFor({ slug: u.slug, destination: u.destination, days: u.trip_days, price_pence: u.price_pence, route: u.route.split(","), flights_included: u.flights_included });
    if (pack) out.set(u.id, { u, pack: `${site}${pack}` });
  }
  return out;
}

/** True between PACK_HOURS in the UK. */
export function packHours(now: Date) {
  const h = Number(new Intl.DateTimeFormat("en-GB", { hour: "numeric", hourCycle: "h23", timeZone: "Europe/London" }).format(now));
  return h >= PACK_HOURS.from && h < PACK_HOURS.to;
}

/**
 * Sends the next few pack emails: people signed up at least PACK_DELAY_HOURS ago whose uni has a pack, oldest first.
 * Stops at the first failed send, so a Gmail problem doesn't burn through the list. `pause` waits between emails.
 */
export async function sendPackEmails(
  store: TripStore,
  opts: { site: string; limit: number; now?: Date; send?: Send; pause?: () => Promise<void> },
) {
  const now = opts.now ?? new Date();
  const send = opts.send ?? sendWelcomeMail;
  const trips = packTrips(await store.tripUnis(), opts.site);
  const results: { entrant: string; sent: boolean; reason?: string }[] = [];
  if (!trips.size) return results;
  const due = await store.entrantsDuePack([...trips.keys()], new Date(now.getTime() - PACK_DELAY_HOURS * 3_600_000), opts.limit * 4);
  const advisors = await store.advisors();
  const seen = new Set<string>();
  for (const e of due) {
    if (results.filter((r) => r.sent).length >= opts.limit) break;
    const key = e.email_normalised ?? e.email?.trim().toLowerCase() ?? "";
    if (!e.email || seen.has(key)) continue;
    seen.add(key);
    const trip = trips.get(e.university_id);
    if (!trip) continue;
    // Booked already: nothing to sell them. Marked so they drop off the list.
    if ((await store.bookingsFor({ entrantId: e.id })).some((b) => b.status === "active")) {
      await store.markPackEmailed(e.id, e.email_normalised, now.toISOString());
      results.push({ entrant: e.id, sent: false, reason: "already booked" });
      continue;
    }
    const { u, pack } = trip;
    const creator = creatorFor(u.slug);
    const mail = packEmail({
      firstName: e.first_name,
      uni: creator?.name ?? shortUniName(u),
      creator: !!creator,
      site: opts.site,
      me: `${opts.site}/win/${u.slug}/me?t=${e.token}`,
      trip: {
        destination: u.destination,
        days: u.trip_days,
        route: u.route.split(","),
        when: tripDates(u.departure_date, u.return_date),
        price: gbp(u.price_pence),
        weekly: weeklyPrice(u, now).hook,
        url: `${opts.site}/trip/${u.slug}?src=pack-email`,
        pack,
      },
      ambassador: uniAmbassador(advisors, u),
    });
    if (results.length) await opts.pause?.();
    const r = await send({ to: e.email, ...mail });
    results.push({ entrant: e.id, ...r });
    if (!r.sent) break;
    await store.markPackEmailed(e.id, e.email_normalised, now.toISOString());
  }
  return results;
}
