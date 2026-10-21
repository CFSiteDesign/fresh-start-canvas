// The uni trip's desk side: each uni's trip, bookings, refunds, the mates
// ladders and commission. Team only: the gateway checks the sign-in, and this checks
// it belongs to the team (ambassadors are turned away). A refund sends the money
// back to the card through the ALL IN site's Stripe before it's recorded.
//
// POST { action, ...fields }. See ../_shared/student/actions.ts for the list.

import { createClient } from "npm:@supabase/supabase-js@2";

import { BadRequest, refundReason, tripDeskAction } from "../_shared/student/actions.ts";
import { railKey, railRefund } from "../_shared/student/rail.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { refundBooking, refundQuotes } from "../_shared/student/trip.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

/** Money back first, then the record. If Stripe refuses, nothing is marked refunded; trying again won't refund twice. */
async function refund(store: SupabaseStudentStore, bookingId: string, reasonRaw: unknown) {
  const reason = refundReason(reasonRaw);
  const quotes = await refundQuotes(store, bookingId);
  if (!quotes.ok) return { ok: false, error: quotes.error };
  const quote = quotes[reason];
  if (quote.amount_pence > 0) {
    const key = await railKey(supabase);
    if (!key) return { ok: false, error: "The booking site key isn't set up, so the money can't go back. Nothing was changed." };
    const r = await railRefund(key, bookingId, quote.lines);
    if (!r.ok) return { ok: false, error: `The refund didn't go through: ${r.error}. Nothing was marked refunded; try again.` };
  }
  return refundBooking(store, bookingId, reason);
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: userData } = await supabase.auth.getUser(token);
    const callerId = userData?.user?.id;
    if (!callerId) return json({ error: "Sign in first." }, 401);
    const { data: caller } = await supabase.from("profiles").select("role").eq("user_id", callerId).maybeSingle();
    if (caller?.role !== "team") return json({ error: "Only the Mad Monkey team can run the uni trips." }, 403);

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const store = new SupabaseStudentStore(supabase, callerId);
    if (body.action === "refund") return json(await refund(store, typeof body.booking_id === "string" ? body.booking_id : "", body.reason));
    return json(await tripDeskAction(store, typeof body.action === "string" ? body.action : "", body));
  } catch (e) {
    if (e instanceof BadRequest) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: e instanceof Error ? e.message : "Something went wrong." }, 500);
  }
});
