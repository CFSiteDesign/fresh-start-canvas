// Gives an ambassador their own login and their booking code. Team only.
//
// POST { advisor_id, action: "create" | "reset" | "revoke" | "code", code?, replace? }
//   create -> { username, password }  (shown once to Ewan, never stored in plain text)
//   reset  -> { username, password }
//   revoke -> { ok }                   (also switches their code off on the booking site)
//   code   -> { code }                 (makes one if they have none, or registers the
//                                       one given; replace: true retires the old code first)
//
// Ambassadors sign in with a bare username; the desk maps it to
// <username>@madmonkeyhostels.com. No email is ever sent to that address.

import { createClient } from "npm:@supabase/supabase-js@2";

import { candidates, cleanCode, register } from "./codes.ts";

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

    const { advisor_id, action, code: wanted, replace } = (await req.json()) as { advisor_id?: string; action?: string; code?: string; replace?: boolean };
    const { data: advisor } = await supabase
      .from("advisors")
      .select("id, name, email, user_id, username, creator_code, code_status, universities!advisors_university_id_fkey(name, short_name)")
      .eq("id", advisor_id ?? "")
      .maybeSingle();
    if (!advisor) return json({ error: "No ambassador with that id." }, 404);
    const ref = `uni:${advisor.id}`;

    if (action === "code") {
      const key = await allinKey();
      if (!key) return json({ error: "The booking site key isn't set up yet." }, 503);
      const uni = (advisor as unknown as { universities: { name: string; short_name: string | null } | null }).universities;

      // Retire the old code first when asked for a new one.
      if (replace && advisor.creator_code) {
        await register(key, { code: advisor.creator_code, active: false, ref, name: advisor.name, email: advisor.email });
      }

      const tries = wanted?.trim()
        ? [cleanCode(wanted)]
        : !replace && advisor.creator_code
          ? [advisor.creator_code]
          : candidates(advisor.name, uni?.name, uni?.short_name);

      for (const code of tries) {
        if (!code) continue;
        const { data: localClash } = await supabase.from("advisors").select("id").eq("creator_code", code).neq("id", advisor.id).maybeSingle();
        if (localClash) continue;
        const r = await register(key, { code, active: true, ref, name: advisor.name, email: advisor.email });
        if (r.status === "conflict") continue;
        if (r.status === "failed") {
          await supabase.from("advisors").update({ code_status: "failed" }).eq("id", advisor.id);
          return json({ error: `Couldn't register ${code} on the booking site: ${r.error ?? "unknown error"}` }, 502);
        }
        await supabase.from("advisors").update({ creator_code: code, code_status: "live", code_registered_at: new Date().toISOString() }).eq("id", advisor.id);
        return json({ code });
      }
      return json({ error: wanted ? `${cleanCode(wanted)} is already taken on the booking site. Try another, or leave it blank to make one.` : "Couldn't find a free code. Type one in instead." }, 409);
    }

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
      if (error) return json({ error: error.message }, 500);
      await supabase.from("advisors").update({ status: "ended" }).eq("id", advisor.id);
      // Their code stops working at checkout too.
      const key = await allinKey();
      if (key && advisor.creator_code && advisor.code_status === "live") {
        const r = await register(key, { code: advisor.creator_code, active: false, ref });
        if (r.status === "deactivated" || r.status === "unchanged") await supabase.from("advisors").update({ code_status: "off" }).eq("id", advisor.id);
      }
      return json({ ok: true });
    }

    return json({ error: "Unknown action." }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

async function allinKey(): Promise<string | null> {
  const { data } = await supabase.from("integration_keys").select("value").eq("name", "allin_ambassador_code").maybeSingle();
  return (data?.value as string | undefined)?.trim() || null;
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
