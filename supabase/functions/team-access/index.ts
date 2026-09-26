// Team logins for the desk (/admin). Public sign-up is off, so this is how
// Ewan and anyone else on the Mad Monkey team gets in. Team only.
//
// POST { action: "list" }                 -> { members: [{ user_id, username, created_at, last_sign_in_at }] }
// POST { action: "create", name }         -> { username, password }  (password shown once)
// POST { action: "reset", user_id }       -> { username, password }
// POST { action: "remove", user_id }      -> { ok }  (cannot remove yourself)

import { createClient } from "npm:@supabase/supabase-js@2";

const DOMAIN = "madmonkeyhostels.com";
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

const usernameOf = (email: string | undefined) => (email ?? "").replace(`@${DOMAIN}`, "");

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: userData } = await supabase.auth.getUser(token);
    const callerId = userData?.user?.id;
    if (!callerId) return json({ error: "Sign in first." }, 401);
    const { data: caller } = await supabase.from("profiles").select("role").eq("user_id", callerId).maybeSingle();
    if (caller?.role !== "team") return json({ error: "Only the Mad Monkey team can manage team logins." }, 403);

    const body = (await req.json()) as { action?: string; name?: string; user_id?: string };

    if (body.action === "list") {
      const { data: profiles } = await supabase.from("profiles").select("user_id, created_at").eq("role", "team");
      const members = [];
      for (const p of profiles ?? []) {
        const { data } = await supabase.auth.admin.getUserById(p.user_id as string);
        if (!data.user) continue;
        members.push({ user_id: p.user_id, username: usernameOf(data.user.email), created_at: data.user.created_at, last_sign_in_at: data.user.last_sign_in_at ?? null, you: p.user_id === callerId });
      }
      return json({ members });
    }

    if (body.action === "create") {
      const base = (body.name ?? "").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]/g, "").slice(0, 24);
      if (!base) return json({ error: "Give them a name." }, 400);
      let username = base;
      for (let i = 2; i < 50; i++) {
        const { data } = await supabase.from("advisors").select("id").eq("username", username).maybeSingle();
        const { data: list } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        const taken = !!data || (list?.users ?? []).some((u) => u.email === `${username}@${DOMAIN}`);
        if (!taken) break;
        username = `${base}${i}`;
      }
      const pw = password();
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: `${username}@${DOMAIN}`,
        password: pw,
        email_confirm: true,
        app_metadata: { role: "team" },
        user_metadata: { name: body.name },
      });
      if (error || !created.user) return json({ error: error?.message ?? "Could not create the login." }, 500);
      await supabase.from("profiles").upsert({ user_id: created.user.id, role: "team" });
      return json({ username, password: pw });
    }

    if (body.action === "reset" && body.user_id) {
      const { data: target } = await supabase.from("profiles").select("role").eq("user_id", body.user_id).maybeSingle();
      if (target?.role !== "team") return json({ error: "Not a team login." }, 400);
      const pw = password();
      const { data, error } = await supabase.auth.admin.updateUserById(body.user_id, { password: pw });
      return error ? json({ error: error.message }, 500) : json({ username: usernameOf(data.user?.email), password: pw });
    }

    if (body.action === "remove" && body.user_id) {
      if (body.user_id === callerId) return json({ error: "You can't remove your own login." }, 400);
      const { data: target } = await supabase.from("profiles").select("role").eq("user_id", body.user_id).maybeSingle();
      if (target?.role !== "team") return json({ error: "Not a team login." }, 400);
      const { error } = await supabase.auth.admin.deleteUser(body.user_id);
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
