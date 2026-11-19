// Hourly job: emails the next few giveaway sign-ups their uni's trip info pack (../_shared/student/pack-email.ts), then
// the sales engine (../_shared/student/trip-emails.ts): "now get your crew" to new bookers and a nudge to bookings that
// stopped before the deposit, then the next of the five trip emails to whoever is due one. From 18 to 22 December the
// Christmas email for their parents goes instead (the five pause until the 28th). Nothing here runs, info packs
// included, while the desk's trip emails switch is off.
// - Only in UK daytime (9am to 9pm), so nobody gets it in the night.
// - At most PER_RUN a run, a few seconds apart, oldest sign-ups first; each person about a day after they signed up.
// - Stops at the first failed send and tries again next hour.
// Called by pg_cron with the x-cron-secret header matching TRIP_CRON_SECRET, like trip-charge.

import { createClient } from "npm:@supabase/supabase-js@2";

import { packHours, sendPackEmails } from "../_shared/student/pack-email.ts";
import { salesEngineLive } from "../_shared/student/sales-board.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { sendBookingEmails, sendChristmasEmails, sendTripEmails } from "../_shared/student/trip-emails.ts";
import { DEFAULT_SITE } from "../_shared/student/welcome-email.ts";

// At most this many emails a run in all, info packs first.
const PER_RUN = 10;
const PACKS_PER_RUN = 6;

Deno.serve(async (req) => {
  const secret = Deno.env.get("TRIP_CRON_SECRET")?.trim();
  if (!secret) return new Response("not configured", { status: 503 });
  if ((req.headers.get("x-cron-secret") ?? "").trim() !== secret) return new Response("forbidden", { status: 403 });

  const now = new Date();
  if (!packHours(now)) return Response.json({ ran: now.toISOString(), waiting: "outside UK daytime" });

  const store = new SupabaseStudentStore(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));
  // The desk's trip emails switch pauses every giveaway email, info packs included.
  if (!(await salesEngineLive(store))) return Response.json({ ran: now.toISOString(), waiting: "trip emails switched off on the desk" });
  const site = Deno.env.get("SITE_URL")?.trim() || DEFAULT_SITE;
  const pause = () => new Promise<void>((r) => setTimeout(r, 3000 + Math.random() * 4000));
  const packs = await sendPackEmails(store, { site, limit: PACKS_PER_RUN, now, pause });
  for (const r of packs) if (!r.sent && r.reason !== "already booked") console.error("Info pack email not sent:", r.entrant, r.reason);
  // A failed pack send means Gmail's unhappy: leave the trip emails for the next run.
  const packsSent = packs.filter((r) => r.sent).length;
  const gmailOk = !packs.some((r) => !r.sent && r.reason !== "already booked");
  // Bookings first: they're about a booking that just happened, so they shouldn't wait behind the drip.
  const bookings = gmailOk ? await sendBookingEmails(store, { site, limit: PER_RUN - packsSent, now, pause }) : [];
  const bookingsSent = bookings.filter((r) => r.sent).length;
  const okSoFar = gmailOk && bookings.every((r) => r.sent);
  // Christmas, 18 to 22 December: the email for their parents (the five are paused then, so nothing competes with it).
  const christmas = okSoFar ? await sendChristmasEmails(store, { site, limit: PER_RUN - packsSent - bookingsSent, now, pause }) : [];
  const christmasSent = christmas.filter((r) => r.sent).length;
  const trips = okSoFar && christmas.every((r) => r.sent || r.reason === "booked") ? await sendTripEmails(store, { site, limit: PER_RUN - packsSent - bookingsSent - christmasSent, now, pause }) : [];
  for (const r of [...bookings, ...christmas, ...trips]) if (!r.sent && r.reason !== "booked") console.error("Trip email not sent:", r.entrant, r.kind ?? r.step, r.reason);
  return Response.json({ ran: now.toISOString(), packs: packsSent, booking_emails: bookingsSent, christmas_emails: christmasSent, trip_emails: trips.filter((r) => r.sent).length, results: [...packs, ...bookings, ...christmas, ...trips] });
});
