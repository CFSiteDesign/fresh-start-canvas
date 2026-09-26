// Password-only sign in for the desk admin (Ewan). /admin sends just a password;
// this checks it against the ADMIN_PASSWORD secret and, if it matches, hands back
// a one-time sign-in token for the admin account. The browser swaps that token
// for a normal session with supabase.auth.verifyOtp.
//
// POST { password } -> { token_hash } | { error }
//
// Change the password: change the ADMIN_PASSWORD secret. Nothing else to do.
// Guessing is limited: 8 wrong tries per address, 40 overall, in any 15 minutes.

import { createClient } from "npm:@supabase/supabase-js@2";

const ADMIN_EMAIL = (Deno.env.get("ADMIN_LOGIN_EMAIL") ?? "admin@madmonkeyhostels.com").trim().toLowerCase();
const WINDOW_MIN = 15;
const MAX_PER_IP = 8;
const MAX_TOTAL = 40;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function digest(s: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
}

/** Constant-time compare of two strings (hashed first so length doesn't leak). */
async function same(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([digest(a), digest(b)]);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i]! ^ y[i]!;
  return diff === 0;
}

async function adminUserId(): Promise<string> {
  // Find the admin account; create it (as team) the first time on a fresh project.
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === ADMIN_EMAIL);
    if (hit) return hit.id;
    if (data.users.length < 200) break;
  }
  const { data: created, error } = await supabase.auth.admin.createUser({
    email: ADMIN_EMAIL,
    password: crypto.randomUUID() + crypto.randomUUID(),
    email_confirm: true,
    app_metadata: { role: "team" },
  });
  if (error || !created.user) throw error ?? new Error("could not create the admin account");
  return created.user.id;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const secret = (Deno.env.get("ADMIN_PASSWORD") ?? "").trim();
    if (secret.length < 8) return json({ error: "The admin password hasn't been set up yet." }, 503);

    const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0]?.trim() || "unknown";
    const since = new Date(Date.now() - WINDOW_MIN * 60_000).toISOString();

    const [{ count: mine }, { count: all }] = await Promise.all([
      supabase.from("admin_login_attempts").select("id", { count: "exact", head: true }).eq("ip", ip).eq("ok", false).gte("at", since),
      supabase.from("admin_login_attempts").select("id", { count: "exact", head: true }).eq("ok", false).gte("at", since),
    ]);
    if ((mine ?? 0) >= MAX_PER_IP || (all ?? 0) >= MAX_TOTAL) {
      return json({ error: `Too many tries. Wait ${WINDOW_MIN} minutes and try again.` }, 429);
    }

    const body = (await req.json().catch(() => ({}))) as { password?: unknown };
    const password = typeof body.password === "string" ? body.password : "";
    const ok = password.length > 0 && password.length <= 200 && (await same(password, secret));

    await supabase.from("admin_login_attempts").insert({ ip, ok });
    // Keep the log small.
    await supabase.from("admin_login_attempts").delete().lt("at", new Date(Date.now() - 7 * 86_400_000).toISOString());

    if (!ok) {
      await new Promise((r) => setTimeout(r, 600));
      return json({ error: "That password isn't right." }, 401);
    }

    const userId = await adminUserId();
    // Belt and braces: the admin account is always team.
    await supabase.from("profiles").upsert({ user_id: userId, role: "team" });

    const { data: link, error } = await supabase.auth.admin.generateLink({ type: "magiclink", email: ADMIN_EMAIL });
    if (error || !link.properties?.hashed_token) return json({ error: error?.message ?? "Couldn't start the session." }, 500);
    return json({ token_hash: link.properties.hashed_token });
  } catch (e) {
    console.error(e);
    return json({ error: "Something went wrong signing in." }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
