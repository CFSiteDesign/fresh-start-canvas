// What a booking earns an ambassador, and when it's paid (Ewan, 24 Oct 2026).
// - Every booking carries $50 of commission in total, split between Ewan and the ambassador. On ALL IN trips it's
//   $50 per traveller: a booking for 3 people is $150 (Ewan, 24 Oct 2026). The ambassador's
//   share is set per ambassador on the desk; until it is, the portal shows bookings without amounts.
// - Commission is paid by bank transfer once a booking can no longer be refunded: payments stop being
//   refundable 30 days before departure, so that's when it becomes payable.

import { finalBalanceDate } from "./dates.ts";
import { COMMISSION_USD } from "./money.ts";

export type CommissionState = "pending" | "ready" | "paid" | "refunded";

/** The first day a booking's commission can be paid: when its trip stops being refundable. */
export function payableFrom(departureDate: string): Date {
  return finalBalanceDate(new Date(`${departureDate}T00:00:00Z`));
}

export function commissionState(c: { status: string; paid_at?: string | null }, departureDate: string | null, now = new Date()): CommissionState {
  if (c.status === "voided") return "refunded";
  if (c.status === "paid" || c.paid_at) return "paid";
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
