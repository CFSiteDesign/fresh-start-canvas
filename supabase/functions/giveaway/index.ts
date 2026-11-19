// The giveaway's public side: the student pages call this with no login.
// Everything a student can do goes through here, with the service role, so
// the entrant list itself is never readable from the browser.
//
// POST { action: "home" | "standings" | "uni" | "enter" | "me" | "instagram" | "story", ...fields }
// The rules live in ../_shared/student/giveaway.ts.

import { createClient } from "npm:@supabase/supabase-js@2";

import { BadRequest, publicAction } from "../_shared/student/actions.ts";
import { salesEngineLive } from "../_shared/student/sales-board.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { DEFAULT_SITE, sendWelcomeEmail } from "../_shared/student/welcome-email.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const store = new SupabaseStudentStore(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));

// Lets the welcome email finish after the sign-up has answered, so nobody waits on it.
const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
const site = (Deno.env.get("SITE_URL")?.trim() || DEFAULT_SITE).replace(/\/$/, "");

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || null;
    const result = await publicAction(store, typeof body.action === "string" ? body.action : "", body, {
      ip,
      userAgent: req.headers.get("user-agent"),
    });
    // A new sign-up gets the welcome email straight away (once; nothing goes until it's set up, or while the desk's
    // trip emails switch is off, which pauses every giveaway email).
    const done = result as { ok?: boolean; token?: string | null };
    if (body.action === "enter" && done?.ok && done.token && (await salesEngineLive(store))) {
      const job = sendWelcomeEmail(store, done.token, site).then((r) => {
        if (!r.sent && !/isn't set|already sent|no email/.test(r.reason ?? "")) console.error("welcome email:", r.reason);
      });
      if (runtime) runtime.waitUntil(job);
      else await job;
    }
    return json(result);
  } catch (e) {
    if (e instanceof BadRequest) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: "Something went wrong on our end. Try again in a minute." }, 500);
  }
});
