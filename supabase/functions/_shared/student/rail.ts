// The uni trip's payments go through the ALL IN booking site's Stripe (Mad
// Monkey's live account), so no second Stripe account is needed (Charlie and
// Ewan, 21 Oct 2026). The trip itself stays here and stays separate from ALL IN
// trips: ALL IN only moves the money (mm-squad-trips/supabase/functions/uni-trip-pay)
// and tells trip-payment-relay when a payment clears.
//
// Both directions use the key ambassador codes already share: integration_keys
// 'allin_ambassador_code' here, app_config 'uni_advisors_api_key' there.

import type { SupabaseClient } from "npm:@supabase/supabase-js@2";

/** The ALL IN booking site's backend. Read when a call is made, so the pure parts load anywhere. */
const allinUrl = () => Deno.env.get("ALLIN_SUPABASE_URL") ?? "https://bilhhkzcmicygufsdfxi.supabase.co";

/** The shared key, or null while it isn't set (payments then say they aren't switched on). */
export async function railKey(db: SupabaseClient): Promise<string | null> {
  const { data } = await db.from("integration_keys").select("value").eq("name", "allin_ambassador_code").maybeSingle();
  return (data?.value as string | undefined)?.trim() || null;
}

/** Constant-time check of the key ALL IN presents when it relays a payment. */
export function keyMatches(presented: string | null, expected: string | null): boolean {
  const a = (presented ?? "").trim();
  const b = (expected ?? "").trim();
  if (!a || !b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Where Stripe sends people back to: the site they came from. https only, or localhost while testing. */
export function siteOrigin(req: Request, fallback?: string) {
  const raw = req.headers.get("origin") ?? fallback ?? Deno.env.get("SITE_URL") ?? "";
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" || u.hostname === "localhost" || u.hostname === "127.0.0.1") return u.origin;
  } catch {
    // fall through
  }
  return null;
}

export type RailResult<T> = { ok: true; data: T } | { ok: false; status: number; error: string };

async function call<T>(key: string, body: Record<string, unknown>): Promise<RailResult<T>> {
  try {
    const res = await fetch(`${allinUrl()}/functions/v1/uni-trip-pay`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-secret": key },
      body: JSON.stringify(body),
    });
    const data = (await res.json().catch(() => ({}))) as T & { error?: string };
    if (!res.ok) return { ok: false, status: res.status, error: data.error ?? `booking site said ${res.status}` };
    return { ok: true, data };
  } catch (e) {
    return { ok: false, status: 0, error: e instanceof Error ? e.message : String(e) };
  }
}

export type CheckoutInput = {
  booking_id: string;
  uni_slug: string;
  purpose: "deposit" | "instalments" | "extra";
  amount_pence: number;
  name: string;
  description?: string;
  email?: string | null;
  customer_id?: string | null;
  /** Keep the card for the instalments. */
  save_card: boolean;
  payment_ids?: string;
  mode?: string;
  success_url: string;
  cancel_url: string;
};

/** A GBP Stripe Checkout on the ALL IN site's Stripe. */
export function railCheckout(key: string, input: CheckoutInput) {
  return call<{ url: string; session_id: string; customer_id: string }>(key, { action: "checkout", ...input });
}

export type ChargeInput = {
  booking_id: string;
  payment_id: string;
  customer_id: string;
  payment_method_id: string;
  amount_pence: number;
  idempotency_key: string;
};

/** One instalment off the saved card. A decline comes back ok with status "failed"; an outage comes back not ok. */
export function railCharge(key: string, input: ChargeInput) {
  return call<{ status: string; payment_intent_id: string | null; error?: string }>(key, { action: "charge", ...input });
}

/** Money back to the card, one Stripe payment at a time. Safe to repeat: the same refunds come back. */
export function railRefund(key: string, bookingId: string, refunds: { payment_intent_id: string; amount_pence: number }[]) {
  return call<{ refunds: { payment_intent_id: string; refund_id: string; amount_pence: number; status: string | null }[] }>(key, {
    action: "refund",
    booking_id: bookingId,
    refunds,
  });
}
