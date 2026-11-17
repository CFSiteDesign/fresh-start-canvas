// Calls from the student pages and the desk's Giveaway page to the giveaway
// edge functions. In local demo mode (VITE_STUDENT_DEMO=1 in .env.local, dev
// only) the same rules run against made-up data in this browser instead.

import { supabase } from "@/integrations/supabase/client";
import { PREVIEW } from "@/lib/preview/mode";
import type {
  ActionResult,
  DeskDraw,
  DeskEntrant,
  DeskUni,
  DrawKind,
  EnterInput,
  EnterResult,
  home,
  standings,
  mePage,
  uniPage,
  deskEntrant,
  SnapshotRow,
  tripTeaser,
  tripHome,
  tripPage,
  checkoutPage,
  bookedPage,
  BookInput,
  BookResult,
  deskTrips,
  deskBookings,
  deskLadders,
  deskCommissions,
  refundQuotes,
  RefundReason,
  TripPatch,
} from "./shared";

export const DEMO = import.meta.env.DEV && (import.meta.env["VITE_STUDENT_DEMO"] === "1" || !!PREVIEW);

type Body = Record<string, unknown>;

type Fn = "giveaway" | "giveaway-admin" | "trip" | "trip-admin";

async function invoke<T>(fn: Fn, action: string, body: Body = {}): Promise<T> {
  if (DEMO) {
    const demo = await import("./demo");
    return demo.demoCall(fn, action, body) as Promise<T>;
  }
  const { data, error } = await supabase.functions.invoke(fn, { body: { action, ...body } });
  if (error) {
    let message = "Something went wrong on our end. Try again in a minute.";
    try {
      const got = await (error as { context?: Response }).context?.json();
      if (got?.error) message = got.error;
    } catch {
      // keep the friendly message
    }
    throw new Error(message);
  }
  return data as T;
}

/** Desk calls: a refused action becomes an error the page can toast. */
async function desk<T>(action: string, body: Body = {}, fn: Fn = "giveaway-admin"): Promise<T> {
  const data = await invoke<T & { ok?: boolean; error?: string }>(fn, action, body);
  if (data && (data.ok === false || typeof data.error === "string")) throw new Error(data.error ?? "That didn't work.");
  return data;
}

export type HomeData = Awaited<ReturnType<typeof home>>;
export type StandingsData = Awaited<ReturnType<typeof standings>>;
export type UniData = Awaited<ReturnType<typeof uniPage>>;
export type MeData = Awaited<ReturnType<typeof mePage>> & { teaser?: Awaited<ReturnType<typeof tripTeaser>> };
export type EntrantDetail = Awaited<ReturnType<typeof deskEntrant>>;

export const studentApi = {
  home: () => invoke<HomeData>("giveaway", "home"),
  standings: () => invoke<StandingsData>("giveaway", "standings"),
  uni: (slug: string, ref: string | null, token: string | null) => invoke<UniData>("giveaway", "uni", { slug, ref, token }),
  enter: (input: EnterInput) => invoke<EnterResult>("giveaway", "enter", input),
  me: (token: string) => invoke<MeData>("giveaway", "me", { token }),
  instagram: (token: string, handle: string, follows: boolean) => invoke<ActionResult>("giveaway", "instagram", { token, handle, follows }),
  story: (token: string) => invoke<ActionResult>("giveaway", "story", { token }),
};

export const deskApi = {
  unis: () => desk<{ unis: DeskUni[] }>("unis"),
  updateUni: (id: string, patch: { slug?: string; live?: boolean }) => desk<ActionResult>("update_uni", { id, ...patch }),
  entrants: (f: { university_id?: string; q?: string; to_message?: boolean; page?: number }) =>
    desk<{ rows: DeskEntrant[]; total: number; page: number; pageSize: number }>("entrants", f),
  entrant: (id: string) => desk<EntrantDetail>("entrant", { id }),
  messaged: (id: string, messaged: boolean) => desk<ActionResult>("messaged", { id, messaged }),
  tripEmails: (id: string, on: boolean) => desk<ActionResult>("trip_emails", { id, on }),
  voidEntry: (entry_id: string) => desk<ActionResult>("void_entry", { entry_id }),
  voidReferral: (referral_id: string) => desk<ActionResult>("void_referral", { referral_id }),
  draws: () => desk<{ draws: DeskDraw[] }>("draws"),
  draw: (kind: DrawKind, period: string, university_id: string | null) => desk<{ ok: true; draw: DeskDraw }>("draw", { kind, period, university_id }),
  redraw: (draw_id: string, note: string) => desk<{ ok: true; draw: DeskDraw }>("redraw", { draw_id, note }),
  confirm: (draw_id: string) => desk<ActionResult>("confirm", { draw_id }),
  prove: (draw_id: string) => desk<{ ok: true; same: boolean; snapshot: SnapshotRow[]; seed: string; winnerId: string }>("prove", { draw_id }),
  sources: (university_id: string | null) => desk<{ sources: { source: string | null; entrants: number }[] }>("sources", { university_id }),
};

export type TripHomeData = Awaited<ReturnType<typeof tripHome>>;
export type TripPageData = Awaited<ReturnType<typeof tripPage>>;
export type CheckoutData = Awaited<ReturnType<typeof checkoutPage>>;
export type BookedData = Awaited<ReturnType<typeof bookedPage>>;

export const tripApi = {
  home: () => invoke<TripHomeData>("trip", "home"),
  page: (slug: string, token: string | null, ref: string | null) => invoke<TripPageData>("trip", "page", { slug, token, ref }),
  book: (input: BookInput) => invoke<BookResult>("trip", "book", input),
  checkoutPage: (booking_id: string) => invoke<CheckoutData>("trip", "checkout_page", { booking_id }),
  booked: (booking_id: string) => invoke<BookedData>("trip", "booked", { booking_id }),
  /** Stripe Checkout's address for the deposit (or full price). */
  pay: (booking_id: string) => invoke<{ url?: string; already?: boolean; error?: string }>("trip", "pay", { booking_id }),
  /** A pay link for instalments the card didn't cover. */
  payDue: (booking_id: string) => invoke<{ url?: string; nothing?: boolean; error?: string }>("trip", "pay_due", { booking_id }),
  /** Pay more than is due: "ahead" covers the next payments, "lower" shrinks every remaining one. */
  payExtra: (booking_id: string, amount_pence: number, mode: "ahead" | "lower") => invoke<{ url?: string; nothing?: boolean; error?: string }>("trip", "pay_extra", { booking_id, amount_pence, mode }),
};

const tripDesk = <T,>(action: string, body: Body = {}) => desk<T>(action, body, "trip-admin");
type DeskSales = Awaited<ReturnType<typeof import("../../../supabase/functions/_shared/student/sales-board.ts").deskSales>>;

export const tripDeskApi = {
  trips: () => tripDesk<Awaited<ReturnType<typeof deskTrips>>>("trips"),
  updateTrip: (id: string, patch: TripPatch) => tripDesk<ActionResult>("update_trip", { id, ...patch }),
  hardCap: (id: string) => tripDesk<ActionResult>("hard_cap", { id }),
  bookings: (university_id?: string) => tripDesk<Awaited<ReturnType<typeof deskBookings>>>("bookings", university_id ? { university_id } : {}),
  /** What goes back to the card if the student cancelled (the terms) or Mad Monkey did (everything). */
  refundQuote: (booking_id: string) => tripDesk<Awaited<ReturnType<typeof refundQuotes>>>("refund_quote", { booking_id }),
  /** Sends the money back to the card through the ALL IN site's Stripe, then frees the spot. */
  refund: (booking_id: string, reason: RefundReason) => tripDesk<ActionResult>("refund", { booking_id, reason }),
  ladders: () => tripDesk<Awaited<ReturnType<typeof deskLadders>>>("ladders"),
  /** The sales board: each uni's funnel, and who's worth a WhatsApp today. */
  sales: () => tripDesk<DeskSales>("sales", { site: window.location.origin }),
  /** The sales engine's switch: the trip emails, the booking nudges and "now get your crew". */
  salesLive: (on: boolean) => tripDesk<ActionResult>("sales_live", { on }),
  commissions: () => tripDesk<Awaited<ReturnType<typeof deskCommissions>>>("commissions"),
  /** Sent by bank transfer: marks the commission paid, so the ambassador's Earnings tab shows it. */
  commissionPaid: (ids: string[]) => tripDesk<ActionResult>("commission_paid", { ids }),
};
