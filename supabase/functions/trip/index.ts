// The uni trip's public side: the student pages call this with no login.
// Everything a student can do goes through here, with the service role.
// Paying starts a Stripe Checkout on the ALL IN booking site's Stripe (see
// ../_shared/student/rail.ts); ALL IN relays the paid session to
// trip-payment-relay, which is what actually gives them the spot.
//
// POST { action: "home" | "page" | "book" | "checkout_page" | "booked" | "pay" | "pay_due", ...fields }
// The rules live in ../_shared/student/trip.ts.

import { createClient } from "npm:@supabase/supabase-js@2";

import { BadRequest, tripPublicAction } from "../_shared/student/actions.ts";
import { railCheckout, railKey, siteOrigin, type CheckoutInput } from "../_shared/student/rail.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { chargeToday, departureOf, extraProblem, planExtra, tripReady, type ExtraMode } from "../_shared/student/trip.ts";
import { spotsState } from "../_shared/student/spots.ts";
import { shortUniName } from "../_shared/student/giveaway.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const store = new SupabaseStudentStore(db);

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

const NOT_ON = { error: "Payments aren't switched on yet. Check back soon." };

/** Opens the payment on the ALL IN site's Stripe and hands back Stripe's address. */
async function checkoutOn(key: string, input: CheckoutInput) {
  const r = await railCheckout(key, input);
  if (!r.ok) {
    console.error("uni-trip-pay checkout", input.booking_id, r.status, r.error);
    return { error: r.status === 503 ? NOT_ON : { error: "The payment page wouldn't open. Try again in a minute." } } as const;
  }
  return { session: r.data } as const;
}

/** Stripe Checkout for the deposit, or the whole thing when paying in full. Saves the card for the instalments. */
async function pay(req: Request, bookingId: string) {
  const key = await railKey(db);
  if (!key) return json(NOT_ON, 503);
  const origin = siteOrigin(req);
  if (!origin) throw new BadRequest("Open the trip from its own page to pay.");
  const b = await store.bookingById(bookingId);
  if (!b) throw new BadRequest("That booking isn't on record.");
  const u = await store.tripUniById(b.university_id);
  if (!u || !tripReady(u)) throw new BadRequest("This trip isn't live.");
  if (b.deposit_paid_at) return json({ already: true, url: `${origin}/trip/${u.slug}/booked?b=${b.id}` });
  if (spotsState(u, await store.paidBookingCount(u.id)).remaining <= 0) return json({ error: "That's the last spot gone. Ask your ambassador about extra spots." }, 409);
  const [me] = await store.entrantsById([b.entrant_id]);
  const full = b.plan === "full";
  const name = `${shortUniName(u)} uni trip: ${u.destination}`;
  const r = await checkoutOn(key, {
    booking_id: b.id,
    uni_slug: u.slug,
    purpose: "deposit",
    amount_pence: chargeToday(b),
    name: full ? name : `Deposit: ${name}`,
    description: `${u.trip_days} days from ${departureOf(u).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}. ${full ? "Paid in full." : "The rest comes off your card on your plan's dates."}`,
    email: me?.email ?? null,
    customer_id: b.stripe_customer_id,
    // The card is kept for the weekly or monthly instalments.
    save_card: !full,
    success_url: `${origin}/trip/${u.slug}/booked?b=${b.id}&paid=1`,
    cancel_url: `${origin}/trip/${u.slug}/checkout?b=${b.id}`,
  });
  if ("error" in r) return json(r.error, 502);
  await store.updateBooking(b.id, { stripe_checkout_session_id: r.session.session_id, stripe_customer_id: r.session.customer_id });
  return json({ url: r.session.url });
}

/** A pay link for instalments that are due and didn't go through on the card. The card they pay with is kept for the rest. */
async function payDue(req: Request, bookingId: string) {
  const key = await railKey(db);
  if (!key) return json(NOT_ON, 503);
  const origin = siteOrigin(req);
  if (!origin) throw new BadRequest("Open your booking from its own page to pay.");
  const b = await store.bookingById(bookingId);
  if (!b || b.status !== "active") throw new BadRequest("That booking isn't active.");
  const u = await store.tripUniById(b.university_id);
  if (!u?.slug) throw new BadRequest("This trip isn't live.");
  const due = (await store.paymentsFor(b.id)).filter((p) => !p.paid_at && p.status !== "cancelled" && (p.status === "late" || new Date(p.due_date) <= new Date())).slice(0, 12);
  if (!due.length) return json({ nothing: true });
  const amount = due.reduce((s, p) => s + p.amount_pence, 0);
  const [me] = await store.entrantsById([b.entrant_id]);
  const r = await checkoutOn(key, {
    booking_id: b.id,
    uni_slug: u.slug,
    purpose: "instalments",
    amount_pence: amount,
    name: `${shortUniName(u)} trip: ${due.length === 1 ? "payment due" : `${due.length} payments due`}`,
    email: me?.email ?? null,
    customer_id: b.stripe_customer_id,
    // The card that failed is why they're here: keep this one for the payments still to come.
    save_card: true,
    payment_ids: due.map((p) => p.id).join(","),
    success_url: `${origin}/trip/${u.slug}/booked?b=${b.id}&paid=1`,
    cancel_url: `${origin}/trip/${u.slug}/booked?b=${b.id}`,
  });
  if ("error" in r) return json(r.error, 502);
  return json({ url: r.session.url });
}

/** Pay more than is due, whenever they like: Stripe Checkout for the amount, then the relay reshapes their plan. */
async function payExtra(req: Request, bookingId: string, amountPence: number, mode: ExtraMode) {
  const key = await railKey(db);
  if (!key) return json(NOT_ON, 503);
  const origin = siteOrigin(req);
  if (!origin) throw new BadRequest("Open your booking from its own page to pay.");
  const b = await store.bookingById(bookingId);
  if (!b || b.status !== "active") throw new BadRequest("That booking isn't active.");
  const u = await store.tripUniById(b.university_id);
  if (!u?.slug) throw new BadRequest("This trip isn't live.");
  const upcoming = (await store.paymentsFor(b.id)).filter((p) => p.kind === "instalment" && !p.paid_at && p.status !== "cancelled");
  const owed = upcoming.reduce((s, p) => s + p.amount_pence, 0);
  if (!owed) return json({ nothing: true });
  const problem = extraProblem(owed, amountPence);
  if (problem) throw new BadRequest(problem);
  const amount = Math.round(amountPence);
  const plan = planExtra(upcoming.map((p) => ({ amount_pence: p.amount_pence, due_date: p.due_date, late: p.status === "late" })), amount, mode);
  const what = plan.owedAfter === 0 ? "pays off your trip" : mode === "ahead" ? `covers your next ${plan.covered || "part of your next"} payment${plan.covered === 1 ? "" : "s"}` : "lowers your remaining payments";
  const [me] = await store.entrantsById([b.entrant_id]);
  const r = await checkoutOn(key, {
    booking_id: b.id,
    uni_slug: u.slug,
    purpose: "extra",
    amount_pence: amount,
    name: `${shortUniName(u)} trip: extra payment`,
    description: `This ${what}.`,
    email: me?.email ?? null,
    customer_id: b.stripe_customer_id,
    save_card: false,
    mode,
    success_url: `${origin}/trip/${u.slug}/booked?b=${b.id}&paid=1`,
    cancel_url: `${origin}/trip/${u.slug}/booked?b=${b.id}`,
  });
  if ("error" in r) return json(r.error, 502);
  return json({ url: r.session.url });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const action = typeof body.action === "string" ? body.action : "";
    const bookingId = typeof body.booking_id === "string" ? body.booking_id : "";
    if (action === "pay") return await pay(req, bookingId);
    if (action === "pay_due") return await payDue(req, bookingId);
    if (action === "pay_extra") return await payExtra(req, bookingId, Number(body.amount_pence), body.mode === "lower" ? "lower" : "ahead");
    return json(await tripPublicAction(store, action, body));
  } catch (e) {
    if (e instanceof BadRequest) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: "Something went wrong on our end. Try again in a minute." }, 500);
  }
});
