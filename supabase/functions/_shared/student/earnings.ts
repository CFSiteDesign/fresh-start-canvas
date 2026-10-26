// What a booking earns an ambassador, and when it's paid (Ewan, 24 Oct 2026).
// - Every booking carries $50 of commission in total, split between Ewan and the ambassador. On ALL IN trips it's
//   $50 per traveller: a booking for 3 people is $150 (Ewan, 24 Oct 2026). The ambassador's
//   share is set per ambassador on the desk; until it is, the portal shows bookings without amounts.
// - Commission is paid once a booking can no longer be refunded (Mad Monkey pays it by bank transfer). From
//   26 Oct 2026 (Ewan) that's as soon as the student has paid 35% of their trip, deposit included, and at the
//   latest 30 days before departure, when nothing is refundable whatever they've paid.

import { finalBalanceDate } from "./dates.ts";
import { COMMISSION_USD } from "./money.ts";

export type CommissionState = "pending" | "ready" | "paid" | "refunded";

/** Once a student has paid this much of their trip (the deposit counts), nothing they've paid is refundable. */
export const NO_REFUND_SHARE = 0.35;

/** What a student has to have paid on a trip at this price before refunds stop, in pence. */
export function noRefundFrom(pricePence: number) {
  return Math.ceil(Math.max(0, pricePence) * NO_REFUND_SHARE);
}

/** They've paid enough that the booking can't be refunded any more. */
export function pastRefunds(paidPence: number, pricePence: number) {
  return pricePence > 0 && paidPence >= noRefundFrom(pricePence);
}

/** The last day a booking can be refunded, whatever's been paid: 30 days before departure. Commission is paid by then. */
export function payableFrom(departureDate: string): Date {
  return finalBalanceDate(new Date(`${departureDate}T00:00:00Z`));
}

/** `paid`: what the student's paid and their trip price, when known; 35% paid makes the commission payable. */
export function commissionState(
  c: { status: string; paid_at?: string | null },
  departureDate: string | null,
  now = new Date(),
  paid?: { paid_pence: number; price_pence: number } | null,
): CommissionState {
  if (c.status === "voided") return "refunded";
  if (c.status === "paid" || c.paid_at) return "paid";
  if (paid && pastRefunds(paid.paid_pence, paid.price_pence)) return "ready";
  if (!departureDate) return "pending";
  return now.getTime() >= payableFrom(departureDate).getTime() ? "ready" : "pending";
}

/** The total commission on an ALL IN booking: $50 for each traveller on it. */
export function allinCommissionUsd(travellers: number) {
  return COMMISSION_USD * Math.max(1, Math.round(travellers || 1));
}

/** The ambassador's own money from a booking, in dollars to the cent, or null while their share isn't set. */
export function ambassadorAmount(totalUsd: number, share: number | null | undefined): number | null {
  if (share == null || !Number.isFinite(share) || share < 0 || share > 1) return null;
  return Math.round(totalUsd * share * 100) / 100;
}

export function usd(n: number) {
  return Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`;
}
