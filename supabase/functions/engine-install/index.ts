// The one Terminal command on the desk's Engine page:
//   curl -fsSL "https://<project>.supabase.co/functions/v1/engine-install?code=K7QX-M2PD" | bash
// A current, unspent code gets the Mac installer with the engine inside it. Anything else gets a two-line
// script that says what to do. No login: the code is the key, and the installer's last step spends it
// (engine-pair). The engine itself is in bundle.ts, made by scripts/pack-engine.mjs from engine/.
//
// It also keeps installed engines on this version (engine/uni/update.py):
//   GET ?version                          -> { version }                    no login; the Engine page shows a Mac that's behind
//   GET ?bundle   (a team login: the engine's own)  -> { version, sha256, bundle }

import { createClient } from "npm:@supabase/supabase-js@2";
import { BUNDLE, BUNDLE_SHA256, VERSION } from "./bundle.ts";
import { installer, message } from "./script.ts";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Expose-Headers": "x-engine-version",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const normalise = (code: string | null) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function teamCaller(req: Request): Promise<string | null> {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token) return null;
  const { data } = await supabase.auth.getUser(token);
  const id = data?.user?.id;
  if (!id) return null;
  const { data: p } = await supabase.from("profiles").select("role").eq("user_id", id).maybeSingle();
  return p?.role === "team" ? id : null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const params = new URL(req.url).searchParams;

  if (params.has("version")) return json({ version: VERSION });
  if (params.has("bundle")) {
    if (!(await teamCaller(req))) return json({ error: "Only the engine can download itself." }, 403);
    return json({ version: VERSION, sha256: BUNDLE_SHA256, bundle: BUNDLE });
  }

  const raw = normalise(params.get("code"));
  if (raw.length !== 8) return script(message("That command is missing its install code. Copy it again from the Engine page in the desk."));
  const { data } = await supabase
    .from("engine_pairings")
    .select("id")
    .eq("code_hash", await sha256(raw))
    .is("used_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle();
  const code = `${raw.slice(0, 4)}-${raw.slice(4)}`;
  if (!data) return script(message(`Install code ${code} has expired or was already used. Get a new command on the Engine page in the desk.`));
  return script(installer(code));
});

function script(body: string) {
  return new Response(body, { headers: { "content-type": "text/x-shellscript; charset=utf-8", "cache-control": "no-store", "x-engine-version": VERSION } });
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json", "cache-control": "no-store", "x-engine-version": VERSION } });
}
