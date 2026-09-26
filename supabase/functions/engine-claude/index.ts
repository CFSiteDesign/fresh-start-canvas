// Claude for the engine, on the desk's own ANTHROPIC_API_KEY, so the engine on Ewan's Mac never holds a key.
//
// The engine's Anthropic client points its base URL here, so it calls
//   POST /functions/v1/engine-claude/v1/messages   (an Anthropic Messages API body)
// and gets Anthropic's response back as is. Team logins only (the engine signs in as one), the engine's
// three models only, output capped, no streaming.

import { createClient } from "npm:@supabase/supabase-js@2";

const MODELS = new Set(["claude-opus-5-5", "claude-sonnet-5", "claude-haiku-4-5-20251001"]);
const MAX_TOKENS = 4096;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, anthropic-version, anthropic-beta, x-api-key",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST" || !new URL(req.url).pathname.endsWith("/v1/messages")) return error("not_found_error", "Only POST /v1/messages is available here.", 404);

  const key = Deno.env.get("ANTHROPIC_API_KEY");
  if (!key) return error("api_error", "ANTHROPIC_API_KEY isn't set in the project's secrets.", 500);

  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data } = await supabase.auth.getUser(token);
  const id = data?.user?.id;
  if (!id) return error("authentication_error", "Sign in first.", 401);
  const { data: p } = await supabase.from("profiles").select("role").eq("user_id", id).maybeSingle();
  if (p?.role !== "team") return error("permission_error", "Team logins only.", 403);

  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body.model !== "string" || !MODELS.has(body.model)) return error("invalid_request_error", "That model isn't available to the engine.", 400);
  if (body.stream) return error("invalid_request_error", "Streaming isn't available to the engine.", 400);
  body.max_tokens = Math.min(Number(body.max_tokens) || 1024, MAX_TOKENS);

  const headers: Record<string, string> = {
    "x-api-key": key,
    "anthropic-version": req.headers.get("anthropic-version") ?? "2023-06-01",
    "content-type": "application/json",
  };
  const beta = req.headers.get("anthropic-beta");
  if (beta) headers["anthropic-beta"] = beta;

  const res = await fetch("https://api.anthropic.com/v1/messages", { method: "POST", headers, body: JSON.stringify(body) });
  return new Response(await res.text(), { status: res.status, headers: { ...cors, "content-type": "application/json" } });
});

// Errors in Anthropic's own shape, so the engine's client reads them like any other API error.
function error(type: string, message: string, status: number) {
  return new Response(JSON.stringify({ type: "error", error: { type, message } }), { status, headers: { ...cors, "content-type": "application/json" } });
}
