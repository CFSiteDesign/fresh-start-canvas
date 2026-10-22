// The giveaway's public side: the student pages call this with no login.
// Everything a student can do goes through here, with the service role, so
// the entrant list itself is never readable from the browser.
//
// POST { action: "home" | "standings" | "uni" | "enter" | "me" | "instagram" | "story", ...fields }
// The rules live in ../_shared/student/giveaway.ts.

import { createClient } from "npm:@supabase/supabase-js@2";

import { BadRequest, publicAction } from "../_shared/student/actions.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const store = new SupabaseStudentStore(createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!));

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
    return json(result);
  } catch (e) {
    if (e instanceof BadRequest) return json({ error: e.message }, 400);
    console.error(e);
    return json({ error: "Something went wrong on our end. Try again in a minute." }, 500);
  }
});
