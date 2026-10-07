// Daily job: takes the uni trip instalments that have fallen due, off the card
// saved at checkout. Mirrors ALL IN's charge-trip-balances.
// - Due and scheduled: charged off-session.
// - Failed (declined, or the bank wants the student to confirm): marked late,
//   so the booked page offers a pay link and the desk shows Behind. Retried on
//   the next runs, three tries in all.
// Called by pg_cron with the x-cron-secret header matching TRIP_CRON_SECRET.

import { createClient } from "npm:@supabase/supabase-js@2";

import { stripeOrNull } from "../_shared/student/stripe.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { markFailed, markPaid } from "../_shared/student/trip.ts";

const MAX_TRIES = 3;

Deno.serve(async (req) => {
  const stripe = stripeOrNull();
  const secret = Deno.env.get("TRIP_CRON_SECRET")?.trim();
  if (!stripe || !secret) return new Response("not configured", { status: 503 });
  if ((req.headers.get("x-cron-secret") ?? "").trim() !== secret) return new Response("forbidden", { status: 403 });

  const store = new SupabaseStudentStore(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));
  const results: Record<string, unknown>[] = [];
  for (const p of await store.duePayments(new Date())) {
    if (p.kind !== "instalment" || p.attempts >= MAX_TRIES) continue;
    const b = await store.bookingById(p.booking_id);
    if (!b?.stripe_customer_id || !b.stripe_payment_method_id) {
      await markFailed(store, p, "No card on file. Pay from your booking page.");
      results.push({ payment: p.id, skipped: "no card" });
      continue;
    }
    try {
      const pi = await stripe.paymentIntents.create(
        {
          amount: p.amount_pence,
          currency: "gbp",
          customer: b.stripe_customer_id,
          payment_method: b.stripe_payment_method_id,
          off_session: true,
          confirm: true,
          description: "Mad Monkey uni trip instalment",
          metadata: { booking_id: b.id, payment_id: p.id, kind: "instalment" },
        },
        { idempotencyKey: `trip-instalment-${p.id}-${p.attempts}` },
      );
      if (pi.status === "succeeded") {
        await markPaid(store, [p.id], pi.id);
        results.push({ payment: p.id, charged: p.amount_pence });
      } else {
        await markFailed(store, p, "Your bank wants you to confirm this payment. Pay from your booking page.");
        results.push({ payment: p.id, status: pi.status });
      }
    } catch (e) {
      const msg = (e as { raw?: { message?: string } })?.raw?.message ?? (e instanceof Error ? e.message : String(e));
      await markFailed(store, p, msg);
      results.push({ payment: p.id, error: msg });
    }
  }
  return new Response(JSON.stringify({ ran: new Date().toISOString(), results }), { headers: { "Content-Type": "application/json" } });
});
