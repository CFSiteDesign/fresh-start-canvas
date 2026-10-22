// Daily job: takes the uni trip instalments that have fallen due, off the card
// saved at checkout, through the ALL IN booking site's Stripe (see
// ../_shared/student/rail.ts). Mirrors ALL IN's charge-trip-balances.
// - Due and scheduled: charged off-session.
// - Failed (declined, or the bank wants the student to confirm): marked late,
//   so the booked page offers a pay link and the desk shows Behind. Retried on
//   the next runs, three tries in all.
// - The booking site down: left alone for the next run, without using up a try.
// Called by pg_cron with the x-cron-secret header matching TRIP_CRON_SECRET.

import { createClient } from "npm:@supabase/supabase-js@2";

import { railCharge, railKey } from "../_shared/student/rail.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { markFailed, markPaid } from "../_shared/student/trip.ts";

const MAX_TRIES = 3;

Deno.serve(async (req) => {
  const secret = Deno.env.get("TRIP_CRON_SECRET")?.trim();
  if (!secret) return new Response("not configured", { status: 503 });
  if ((req.headers.get("x-cron-secret") ?? "").trim() !== secret) return new Response("forbidden", { status: 403 });

  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
  const key = await railKey(db);
  if (!key) return new Response("not configured", { status: 503 });
  const store = new SupabaseStudentStore(db);
  const results: Record<string, unknown>[] = [];
  for (const p of await store.duePayments(new Date())) {
    if (p.kind !== "instalment" || p.attempts >= MAX_TRIES) continue;
    const b = await store.bookingById(p.booking_id);
    if (!b?.stripe_customer_id || !b.stripe_payment_method_id) {
      await markFailed(store, p, "No card on file. Pay from your booking page.");
      results.push({ payment: p.id, skipped: "no card" });
      continue;
    }
    const r = await railCharge(key, {
      booking_id: b.id,
      payment_id: p.id,
      customer_id: b.stripe_customer_id,
      payment_method_id: b.stripe_payment_method_id,
      amount_pence: p.amount_pence,
      idempotency_key: `trip-instalment-${p.id}-${p.attempts}`,
    });
    if (!r.ok) {
      if (r.status === 400) {
        // The booking site refused the card details themselves: no point retrying with them.
        await markFailed(store, p, "Your saved card can't be charged. Pay from your booking page.");
        results.push({ payment: p.id, refused: r.error });
      } else {
        results.push({ payment: p.id, waiting: r.error });
      }
      continue;
    }
    if (r.data.status === "succeeded") {
      await markPaid(store, [p.id], r.data.payment_intent_id);
      results.push({ payment: p.id, charged: p.amount_pence });
    } else if (r.data.status === "failed") {
      await markFailed(store, p, r.data.error ?? "The payment didn't go through.");
      results.push({ payment: p.id, error: r.data.error });
    } else {
      await markFailed(store, p, "Your bank wants you to confirm this payment. Pay from your booking page.");
      results.push({ payment: p.id, status: r.data.status });
    }
  }
  return new Response(JSON.stringify({ ran: new Date().toISOString(), results }), { headers: { "Content-Type": "application/json" } });
});
