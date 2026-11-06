// Hourly job: emails the next few giveaway sign-ups their uni's trip info pack (../_shared/student/pack-email.ts).
// - Only in UK daytime (9am to 9pm), so nobody gets it in the night.
// - At most PER_RUN a run, a few seconds apart, oldest sign-ups first; each person about a day after they signed up.
// - Stops at the first failed send and tries again next hour.
// Called by pg_cron with the x-cron-secret header matching TRIP_CRON_SECRET, like trip-charge.

import { createClient } from "npm:@supabase/supabase-js@2";

import { packHours, sendPackEmails } from "../_shared/student/pack-email.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { DEFAULT_SITE } from "../_shared/student/welcome-email.ts";

const PER_RUN = 8;

Deno.serve(async (req) => {
  const secret = Deno.env.get("TRIP_CRON_SECRET")?.trim();
  if (!secret) return new Response("not configured", { status: 503 });
  if ((req.headers.get("x-cron-secret") ?? "").trim() !== secret) return new Response("forbidden", { status: 403 });

  const now = new Date();
  if (!packHours(now)) return Response.json({ ran: now.toISOString(), waiting: "outside UK daytime" });

  const store = new SupabaseStudentStore(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));
  const results = await sendPackEmails(store, {
    site: Deno.env.get("SITE_URL")?.trim() || DEFAULT_SITE,
    limit: PER_RUN,
    now,
    pause: () => new Promise((r) => setTimeout(r, 3000 + Math.random() * 4000)),
  });
  for (const r of results) if (!r.sent && r.reason !== "already booked") console.error("Info pack email not sent:", r.entrant, r.reason);
  return Response.json({ ran: now.toISOString(), sent: results.filter((r) => r.sent).length, results });
});
