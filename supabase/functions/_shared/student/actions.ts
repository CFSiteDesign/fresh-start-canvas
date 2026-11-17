// One dispatcher per audience, so the edge functions and the local demo answer
// every action the same way. Bodies come from the browser: nothing here trusts
// a field without checking its type.

import {
  deskConfirm,
  deskDraws,
  deskEntrant,
  deskEntrants,
  deskProve,
  deskRedraw,
  deskRunDraw,
  deskSources,
  deskUnis,
  markMessaged,
  setTripEmails,
  updateUni,
  voidEntry,
  voidReferral,
  type GiveawayDeskStore,
} from "./desk.ts";
import { addInstagram, claimStory, enter, home, mePage, standings, uniPage, type EnterContext } from "./giveaway.ts";
import { deskSales, LIVE_SETTING } from "./sales-board.ts";
import { DEFAULT_SITE } from "./site.ts";
import {
  bookedPage,
  checkoutPage,
  deskBookings,
  deskCommissions,
  deskLadders,
  markCommissionsPaid,
  deskTrips,
  refundBooking,
  refundQuotes,
  startBooking,
  toggleHardCap,
  tripHome,
  tripPage,
  tripTeaser,
  updateTripSettings,
  type RefundReason,
  type TripPatch,
  type TripStore,
} from "./trip.ts";

type Body = Record<string, unknown>;

const str = (v: unknown) => (typeof v === "string" ? v : "");
const optStr = (v: unknown) => (typeof v === "string" && v ? v : undefined);
const uuidOrNull = (v: unknown) => (typeof v === "string" && /^[\w-]{1,64}$/.test(v) ? v : null);

export class BadRequest extends Error {}

/** The giveaway pages: no login. */
export async function publicAction(store: TripStore, action: string, body: Body, ctx: EnterContext) {
  switch (action) {
    case "home":
      return home(store);
    case "standings":
      return standings(store);
    case "uni":
      return uniPage(store, str(body["slug"]), optStr(body["ref"]), optStr(body["token"]));
    case "enter":
      return enter(
        store,
        {
          slug: str(body["slug"]),
          first_name: str(body["first_name"]),
          // Only pass these when they were sent, so the rules can tell the current page (WhatsApp and email) from
          // older ones (one "WhatsApp or email" box, or the number on its own).
          ...(typeof body["contact"] === "string" ? { contact: body["contact"] } : {}),
          ...(typeof body["whatsapp"] === "string" ? { whatsapp: body["whatsapp"] } : {}),
          ...(typeof body["email"] === "string" ? { email: body["email"] } : {}),
          ref: optStr(body["ref"]) ?? null,
          src: optStr(body["src"]) ?? null,
          token: optStr(body["token"]) ?? null,
          follows: body["follows"] === true,
          instagram: optStr(body["instagram"]) ?? null,
        },
        ctx,
      );
    case "me": {
      const page = await mePage(store, str(body["token"]));
      // A quiet cross-sell: their uni's trip, if it's open.
      return { ...page, teaser: page.uniSlug ? await tripTeaser(store, page.uniSlug) : null };
    }
    case "instagram":
      return addInstagram(store, str(body["token"]), str(body["handle"]), body["follows"] === true);
    case "story":
      return claimStory(store, str(body["token"]));
    default:
      throw new BadRequest(`Unknown action: ${action}`);
  }
}

/** The uni trip pages: no login. Paying is handled by the trip function itself (Stripe) or the demo. */
export async function tripPublicAction(store: TripStore, action: string, body: Body) {
  switch (action) {
    case "home":
      return tripHome(store);
    case "page":
      return tripPage(store, str(body["slug"]), { token: optStr(body["token"]) ?? null, ref: optStr(body["ref"]) ?? null });
    case "book":
      return startBooking(store, {
        slug: str(body["slug"]),
        token: optStr(body["token"]) ?? null,
        plan: str(body["plan"]),
        name: str(body["name"]),
        email: str(body["email"]),
        whatsapp: str(body["whatsapp"]),
        ref: optStr(body["ref"]) ?? null,
      });
    case "checkout_page":
      return checkoutPage(store, str(body["booking_id"]));
    case "booked":
      return bookedPage(store, str(body["booking_id"]));
    default:
      throw new BadRequest(`Unknown action: ${action}`);
  }
}

/** Who cancelled: anything but "mad_monkey" is the student, so the terms apply. */
export const refundReason = (v: unknown): RefundReason => (v === "mad_monkey" ? "mad_monkey" : "student");

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);

/** The desk's Uni trips page: team only, checked before this is called. */
export async function tripDeskAction(store: TripStore, action: string, body: Body) {
  switch (action) {
    case "trips":
      return deskTrips(store);
    case "update_trip": {
      const p: TripPatch = {};
      for (const k of ["destination", "route", "departure_date"] as const) if (typeof body[k] === "string") p[k] = body[k] as string;
      for (const k of ["trip_days", "price_gbp", "soft_cap", "hard_cap"] as const) if (num(body[k]) !== undefined) p[k] = num(body[k])!;
      for (const k of ["flights_included", "trip_live"] as const) if (typeof body[k] === "boolean") p[k] = body[k] as boolean;
      if ("itinerary_key" in body) p.itinerary_key = optStr(body["itinerary_key"]) ?? null;
      if ("trip_ambassador_id" in body) p.trip_ambassador_id = uuidOrNull(body["trip_ambassador_id"]);
      return updateTripSettings(store, str(body["id"]), p);
    }
    case "hard_cap":
      return toggleHardCap(store, str(body["id"]));
    case "sales": {
      // Links in the hot list's messages use the desk's own address, so a preview site links to itself.
      const site = typeof body["site"] === "string" && /^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(body["site"]) ? body["site"] : DEFAULT_SITE;
      return deskSales(store, site);
    }
    case "sales_live":
      await store.setSetting(LIVE_SETTING, body["on"] === true);
      return { ok: true };
    case "bookings":
      return deskBookings(store, optStr(body["university_id"]));
    case "refund_quote":
      return refundQuotes(store, str(body["booking_id"]));
    case "refund":
      // On the live desk trip-admin sends the money back first; here (and in the demo) it's recorded.
      return refundBooking(store, str(body["booking_id"]), refundReason(body["reason"]));
    case "ladders":
      return deskLadders(store);
    case "commissions":
      return deskCommissions(store);
    case "commission_paid":
      return markCommissionsPaid(store, Array.isArray(body["ids"]) ? (body["ids"] as unknown[]).filter((x): x is string => typeof x === "string") : []);
    default:
      throw new BadRequest(`Unknown action: ${action}`);
  }
}

/** The desk: team only, checked before this is called. */
export async function deskAction(store: GiveawayDeskStore & Pick<TripStore, "setTripEmailsOff">, action: string, body: Body) {
  const kind = body["kind"] === "termly" ? "termly" : "monthly";
  switch (action) {
    case "unis":
      return { unis: await deskUnis(store) };
    case "update_uni":
      return updateUni(store, str(body["id"]), {
        ...(typeof body["slug"] === "string" ? { slug: body["slug"] } : {}),
        ...(typeof body["live"] === "boolean" ? { live: body["live"] } : {}),
      });
    case "entrants":
      return deskEntrants(store, {
        universityId: optStr(body["university_id"]),
        q: optStr(body["q"]),
        toMessage: body["to_message"] === true,
        page: typeof body["page"] === "number" ? body["page"] : 0,
      });
    case "entrant":
      return deskEntrant(store, str(body["id"]));
    case "messaged":
      return markMessaged(store, str(body["id"]), body["messaged"] !== false);
    case "trip_emails":
      return setTripEmails(store, str(body["id"]), body["on"] === true);
    case "void_entry":
      return voidEntry(store, str(body["entry_id"]));
    case "void_referral":
      return voidReferral(store, str(body["referral_id"]));
    case "draws":
      return deskDraws(store);
    case "draw":
      if (!/^\d{4}-(\d{2}|autumn|spring|summer)$/.test(str(body["period"]))) throw new BadRequest("Pick a month or a term.");
      return deskRunDraw(store, kind, str(body["period"]), uuidOrNull(body["university_id"]));
    case "redraw":
      return deskRedraw(store, str(body["draw_id"]), str(body["note"]));
    case "confirm":
      return deskConfirm(store, str(body["draw_id"]));
    case "prove":
      return deskProve(store, str(body["draw_id"]));
    case "sources":
      return deskSources(store, uuidOrNull(body["university_id"]));
    default:
      throw new BadRequest(`Unknown action: ${action}`);
  }
}
