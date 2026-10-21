// The ALL IN booking site tells us here when a uni trip payment clears on its
// Stripe (mm-squad-trips stripe-webhook -> _shared/uni-trip.ts). This is what
// gives a student their spot: the success page only shows it.
//
// Called by ALL IN only: x-api-secret must match integration_keys
// 'allin_ambassador_code' (the key ambassador codes already share). Answering
// anything but 200 makes ALL IN answer Stripe with a 500, so Stripe sends it again;
// everything here is safe to run twice.
//
// POST { event: "checkout.session.completed", purpose: deposit | instalments | extra,
//        booking_id, payment_ids, mode, amount_pence, session_id,
//        customer_id, payment_intent_id, payment_method_id }

import { createClient } from "npm:@supabase/supabase-js@2";

import { keyMatches, railKey } from "../_shared/student/rail.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { applyExtra, confirmDeposit, markPaid } from "../_shared/student/trip.ts";
import { sendBookingAlert } from "../_shared/student/notify.ts";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const store = new SupabaseStudentStore(db);

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const str = (v: unknown) => (typeof v === "string" && v.trim() ? v.trim() : null);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  const key = await railKey(db);
  if (!key) return json({ error: "not configured" }, 503);
  if (!keyMatches(req.headers.get("x-api-secret"), key)) return json({ error: "forbidden" }, 403);

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const bookingId = str(body.booking_id) ?? "";
    if (body.event !== "checkout.session.completed" || !UUID.test(bookingId)) return json({ error: "Not a uni trip payment" }, 400);
    const paymentIntentId = str(body.payment_intent_id);
    const paymentMethodId = str(body.payment_method_id);

    if (body.purpose === "instalments") {
      // A pay link for payments the card missed. Only this booking's payments, and the card they used is kept for the rest.
      const mine = new Set((await store.paymentsFor(bookingId)).map((p) => p.id));
      const ids = (str(body.payment_ids) ?? "").split(",").filter((id) => mine.has(id));
      await markPaid(store, ids, paymentIntentId);
      if (paymentMethodId) await store.updateBooking(bookingId, { stripe_payment_method_id: paymentMethodId });
      return json({ ok: true, paid: ids.length });
    }
    if (body.purpose === "extra") {
      // Paid more than was due: reshape what's left the way they chose. Safe if it comes twice.
      const r = await applyExtra(store, bookingId, Number(body.amount_pence), body.mode === "lower" ? "lower" : "ahead", paymentIntentId);
      if (!r.ok) console.error("applyExtra", bookingId, r.error);
      return json({ ok: true });
    }
    if (body.purpose === "deposit") {
      const r = await confirmDeposit(store, bookingId, {
        customerId: str(body.customer_id),
        paymentMethodId,
        paymentIntentId,
        sessionId: str(body.session_id),
      });
      if (!r.ok) {
        console.error("confirmDeposit", bookingId, r.error);
        return json({ ok: false, error: r.error });
      }
      // Tell Ewan, once: only the call that actually confirmed the booking. The email flags it if it went over the cap.
      if (r.result === "confirmed") {
        const alert = await sendBookingAlert(store, bookingId);
        if (!alert.sent) console.warn("booking alert not sent:", alert.reason);
      }
      return json({ ok: true, result: r.result });
    }
    return json({ error: "Unknown payment" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "error" }, 500);
  }
});
