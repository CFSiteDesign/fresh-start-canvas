// Stripe for the uni trip, on Mad Monkey's new Stripe account (keys from Dhany,
// set as Lovable secrets STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET). Same
// library and API version as the ALL IN site.

import Stripe from "https://esm.sh/stripe@18.5.0";

export { Stripe };

export function stripeOrNull() {
  const key = Deno.env.get("STRIPE_SECRET_KEY")?.trim();
  return key ? new Stripe(key, { apiVersion: "2025-08-27.basil" }) : null;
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

/** The card a Checkout payment saved, for charging the instalments later. */
export async function savedCard(stripe: Stripe, paymentIntentId: string | null) {
  if (!paymentIntentId) return null;
  const pi = await stripe.paymentIntents.retrieve(paymentIntentId);
  return typeof pi.payment_method === "string" ? pi.payment_method : (pi.payment_method?.id ?? null);
}
