// Gives an ambassador their own login, or resets / revokes it. Team only.
//
// POST { advisor_id, action: "create" | "reset" | "revoke" }
//   create -> { username, password }  (shown once to Ewan, never stored in plain text)
//   reset  -> { username, password }
//   revoke -> { ok }
//
// Ambassadors sign in with a bare username; the desk maps it to
// <username>@madmonkeyhostels.com. No email is ever sent to that address.

import { createClient } from "npm:@supabase/supabase-js@2";

const TEAM_DOMAIN = "madmonkeyhostels.com";
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

const WORDS = ["monkey", "island", "sunset", "loop", "surf", "jungle", "temple", "lantern", "rice", "coconut", "scooter", "hammock", "mango", "lagoon", "reef", "gecko"];

function password(): string {
  const r = crypto.getRandomValues(new Uint32Array(4));
  return `${WORDS[r[0] % WORDS.length]}-${WORDS[r[1] % WORDS.length]}-${(r[2] % 900) + 100}-${WORDS[r[3] % WORDS.length]}`;
}

function baseUsername(name: string): string {
  const parts = name.toLowerCase().normalize("NFKD").replace(/[^a-z\s]/g, "").trim().split(/\s+/);
  return ((parts[0] ?? "ambassador") + (parts[1] ? parts[1][0] : "")).slice(0, 24) || "ambassador";
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: userData } = await supabase.auth.getUser(token);
    const callerId = userData?.user?.id;
    if (!callerId) return json({ error: "Sign in first." }, 401);
    const { data: caller } = await supabase.from("profiles").select("role").eq("user_id", callerId).maybeSingle();
    if (caller?.role !== "team") return json({ error: "Only the Mad Monkey team can manage ambassador logins." }, 403);

    const { advisor_id, action } = (await req.json()) as { advisor_id?: string; action?: string };
    const { data: advisor } = await supabase.from("advisors").select("id, name, user_id, username").eq("id", advisor_id ?? "").maybeSingle();
    if (!advisor) return json({ error: "No ambassador with that id." }, 404);

    if (action === "create") {
      if (advisor.user_id) return json({ error: "This ambassador already has a login. Use reset instead." }, 409);
      const base = baseUsername(advisor.name);
      let username = base;
      for (let i = 2; i < 50; i++) {
        const { data: taken } = await supabase.from("advisors").select("id").eq("username", username).maybeSingle();
        if (!taken) break;
        username = `${base}${i}`;
      }
      const pw = password();
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: `${username}@${TEAM_DOMAIN}`,
        password: pw,
        email_confirm: true,
        app_metadata: { role: "ambassador", advisor_id: advisor.id },
        user_metadata: { name: advisor.name },
      });
      if (error || !created.user) return json({ error: error?.message ?? "Could not create the login." }, 500);
      await supabase.from("profiles").upsert({ user_id: created.user.id, role: "ambassador", advisor_id: advisor.id });
      await supabase.from("advisors").update({ user_id: created.user.id, username, status: "active", onboarded_at: new Date().toISOString() }).eq("id", advisor.id);
      return json({ username, password: pw });
    }

    if (action === "reset") {
      if (!advisor.user_id) return json({ error: "No login yet. Create one first." }, 409);
      const pw = password();
      const { error } = await supabase.auth.admin.updateUserById(advisor.user_id, { password: pw, ban_duration: "none" });
      return error ? json({ error: error.message }, 500) : json({ username: advisor.username, password: pw });
    }

    if (action === "revoke") {
      if (!advisor.user_id) return json({ ok: true });
      const { error } = await supabase.auth.admin.updateUserById(advisor.user_id, { ban_duration: "876000h" });
      if (!error) await supabase.from("advisors").update({ status: "ended" }).eq("id", advisor.id);
      return error ? json({ error: error.message }, 500) : json({ ok: true });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
