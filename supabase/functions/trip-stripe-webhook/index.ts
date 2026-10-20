// Stripe tells us here when a uni trip payment clears or fails. This is what
// gives a student their spot: the success page only shows it.
//
// Endpoint (set by Dhany in Stripe): https://<project>.supabase.co/functions/v1/trip-stripe-webhook
// Events: checkout.session.completed, payment_intent.succeeded, payment_intent.payment_failed
// Needs STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET.

import { createClient } from "npm:@supabase/supabase-js@2";

import { savedCard, stripeOrNull, type Stripe } from "../_shared/student/stripe.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { applyExtra, confirmDeposit, markFailed, markPaid } from "../_shared/student/trip.ts";
import { sendBookingAlert } from "../_shared/student/notify.ts";

const store = new SupabaseStudentStore(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));

const idOf = (v: string | { id: string } | null | undefined) => (typeof v === "string" ? v : (v?.id ?? null));

Deno.serve(async (req) => {
  const stripe = stripeOrNull();
  const secret = Deno.env.get("STRIPE_WEBHOOK_SECRET")?.trim();
  if (!stripe || !secret) return new Response("not configured", { status: 503 });

  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch (e) {
    console.warn("bad signature", e instanceof Error ? e.message : e);
    return new Response("bad signature", { status: 400 });
  }

  try {
    if (event.type === "checkout.session.completed") {
      const s = event.data.object;
      const bookingId = s.metadata?.booking_id;
      if (bookingId && s.payment_status === "paid") {
        const paymentIntentId = idOf(s.payment_intent);
        if (s.metadata?.kind === "instalments") {
          await markPaid(store, (s.metadata.payment_ids ?? "").split(",").filter(Boolean), paymentIntentId);
        } else if (s.metadata?.kind === "extra") {
          // Paid more than was due: reshape what's left the way they chose. Safe if Stripe sends it twice.
          const r = await applyExtra(store, bookingId, Number(s.amount_total ?? s.metadata.amount_pence), s.metadata.mode === "lower" ? "lower" : "ahead", paymentIntentId);
          if (!r.ok) console.error("applyExtra", bookingId, r.error);
        } else {
          const r = await confirmDeposit(store, bookingId, {
            customerId: idOf(s.customer),
            paymentMethodId: await savedCard(stripe, paymentIntentId),
            paymentIntentId,
            sessionId: s.id,
          });
          if (!r.ok) console.error("confirmDeposit", bookingId, r.error);
          // Tell Ewan, once: only the call that actually confirmed the booking (Stripe can send the event twice).
          else if (r.result === "confirmed") {
            const alert = await sendBookingAlert(store, bookingId);
            if (!alert.sent) console.warn("booking alert not sent:", alert.reason);
          }
        }
      }
    } else if (event.type === "payment_intent.succeeded" || event.type === "payment_intent.payment_failed") {
      // Instalments charged by trip-charge carry their payment id. That job records the result
      // itself; this catches anything that settles later (a bank's extra check, say).
      const pi = event.data.object;
      const paymentId = pi.metadata?.payment_id;
      if (paymentId) {
        const payments = await store.paymentsFor(pi.metadata?.booking_id ?? "");
        const p = payments.find((x) => x.id === paymentId);
        if (p && !p.paid_at) {
          if (event.type === "payment_intent.succeeded") await markPaid(store, [p.id], pi.id);
          else await markFailed(store, p, pi.last_payment_error?.message ?? "The payment didn't go through.");
        }
      }
    }
    return new Response(JSON.stringify({ received: true }), { headers: { "Content-Type": "application/json" } });
  } catch (e) {
    console.error(e);
    // A 500 makes Stripe retry, which is what we want if the database hiccuped.
    return new Response("error", { status: 500 });
  }
});
