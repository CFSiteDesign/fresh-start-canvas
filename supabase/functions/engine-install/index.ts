// The one Terminal command on the desk's Engine page:
//   curl -fsSL "https://<project>.supabase.co/functions/v1/engine-install?code=K7QX-M2PD" | bash
// A current, unspent code gets the Mac installer with the engine inside it. Anything else gets a two-line
// script that says what to do. No login: the code is the key, and the installer's last step spends it
// (engine-pair). The engine itself is in bundle.ts, made by scripts/pack-engine.mjs from engine/.

import { createClient } from "npm:@supabase/supabase-js@2";
import { installer, message } from "./script.ts";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const normalise = (code: string | null) => (code ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");

async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

Deno.serve(async (req) => {
  const raw = normalise(new URL(req.url).searchParams.get("code"));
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
  return new Response(body, { headers: { "content-type": "text/x-shellscript; charset=utf-8", "cache-control": "no-store" } });
}
