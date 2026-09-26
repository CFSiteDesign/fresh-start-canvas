// Links the engine on Ewan's Mac to the desk.
//
// POST { action: "create" }  (team login)  -> { code, expires_at }
//   The Engine page's "Get the install command". A fresh one-time code, valid 30 minutes; any older unused
//   code stops working.
//
// POST { action: "pair", code, machine, public_key, version }  (no login: the code is the key)
//   -> { email, password }
//   The installer's last step. Spends the code, gives the engine its own team login (a new password every
//   time, so an older install stops working), and records the Mac and the engine's public key.
//
// One engine at a time. Codes are stored hashed.

import { createClient } from "npm:@supabase/supabase-js@2";

const ENGINE_EMAIL = "engine@madmonkeyhostels.com";
const CODE_MINUTES = 30;
// No 0/O, 1/I/L: Ewan may read it off a screen.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

async function sha256(s: string): Promise<string> {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  return [...d].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function newCode(): string {
  // 31 characters, rejection-sampled so each is equally likely: 8 of them is about 40 bits.
  const out: string[] = [];
  while (out.length < 8) {
    for (const b of crypto.getRandomValues(new Uint8Array(16))) {
      if (b < 248 && out.length < 8) out.push(ALPHABET[b % 31]!);
    }
  }
  return `${out.slice(0, 4).join("")}-${out.slice(4).join("")}`;
}

const normalise = (code: unknown) => (typeof code === "string" ? code.toUpperCase().replace(/[^A-Z0-9]/g, "") : "");
const pretty = (raw: string) => `${raw.slice(0, 4)}-${raw.slice(4, 8)}`;

function newPassword(): string {
  const b = crypto.getRandomValues(new Uint8Array(24));
  return btoa(String.fromCharCode(...b)).replace(/[^A-Za-z0-9]/g, "").slice(0, 32);
}

async function engineUserId(): Promise<string | null> {
  for (let page = 1; page <= 10; page++) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;
    const hit = data.users.find((u) => u.email?.toLowerCase() === ENGINE_EMAIL);
    if (hit) return hit.id;
    if (data.users.length < 200) break;
  }
  return null;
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
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);
  try {
    const body = (await req.json().catch(() => ({}))) as { action?: string; code?: unknown; machine?: unknown; public_key?: unknown; version?: unknown };

    if (body.action === "create") {
      const caller = await teamCaller(req);
      if (!caller) return json({ error: "Only the Mad Monkey team can connect the engine." }, 403);
      const code = newCode();
      const expires = new Date(Date.now() + CODE_MINUTES * 60_000).toISOString();
      // Only the newest code works.
      await supabase.from("engine_pairings").update({ expires_at: new Date().toISOString() }).is("used_at", null).gt("expires_at", new Date().toISOString());
      const { error } = await supabase.from("engine_pairings").insert({ code_hash: await sha256(normalise(code)), created_by: caller, expires_at: expires });
      if (error) throw error;
      return json({ code, expires_at: expires });
    }

    if (body.action === "pair") {
      const raw = normalise(body.code);
      const machine = typeof body.machine === "string" ? body.machine.slice(0, 80) : "A Mac";
      const publicKey = typeof body.public_key === "string" ? body.public_key.trim() : "";
      const version = typeof body.version === "string" ? body.version.slice(0, 40) : null;
      if (raw.length !== 8 || !publicKey || publicKey.length > 2000) {
        await new Promise((r) => setTimeout(r, 500));
        return json({ error: "That install code isn't right. Get a new one on the Engine page." }, 400);
      }
      // Spend the code in one step, so two installs can't both use it.
      const now = new Date().toISOString();
      const { data: spent } = await supabase
        .from("engine_pairings")
        .update({ used_at: now, machine })
        .eq("code_hash", await sha256(raw))
        .is("used_at", null)
        .gt("expires_at", now)
        .select("id");
      if (!spent?.length) {
        await new Promise((r) => setTimeout(r, 500));
        return json({ error: `Install code ${pretty(raw)} has expired or was already used. Get a new one on the Engine page.` }, 400);
      }

      const password = newPassword();
      let userId = await engineUserId();
      if (userId) {
        const { error } = await supabase.auth.admin.updateUserById(userId, { password, app_metadata: { role: "team" } });
        if (error) throw error;
      } else {
        const { data: created, error } = await supabase.auth.admin.createUser({ email: ENGINE_EMAIL, password, email_confirm: true, app_metadata: { role: "team" }, user_metadata: { name: "Engine" } });
        if (error || !created.user) throw error ?? new Error("could not create the engine login");
        userId = created.user.id;
      }
      await supabase.from("profiles").upsert({ user_id: userId, role: "team" });

      // A new install starts clean; the engine reports its proxy and Instagram state itself once it runs.
      const { error: statusError } = await supabase.from("engine_status").upsert({
        id: 1, machine, version, public_key: publicKey, paired_at: now, last_seen_at: now,
        proxy_label: null, proxy_ip: null, proxy_place: null, proxy_checked_at: null, ig_username: null, ig_connected_at: null,
      });
      if (statusError) throw statusError;
      return json({ email: ENGINE_EMAIL, password });
    }

    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "Something went wrong connecting the engine. Try again." }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
