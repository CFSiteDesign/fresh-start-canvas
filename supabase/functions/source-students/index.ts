// Find students for a university WITHOUT logging into Instagram.
//
// POST { university_id, platforms?: ("instagram"|"tiktok")[], target?: number }  (team login)
//
// Two steps, both from public data:
//   1. Web search (Claude with the web_search server tool) finds candidate Instagram and TikTok accounts for
//      the university: student-run society and committee accounts, and students with a following.
//   2. The same Apify profile scrapers the influencer CRM uses (apify/instagram-profile-scraper,
//      clockworks/tiktok-profile-scraper) read each handle's real follower count and name.
// Confirmed accounts are saved as prospects at stage "sourced" for a person to review on the Prospects page.
// Nothing here touches Instagram's own login: no account, no session, no ban risk.

import Anthropic from "npm:@anthropic-ai/sdk@0.71.0";
import { createClient } from "npm:@supabase/supabase-js@2";

import { guessFit, parseCandidates, readProfile, type Candidate, type Platform } from "./parse.ts";

const MODEL = "claude-sonnet-5";
const IG_ACTOR = "apify~instagram-profile-scraper";
const TT_ACTOR = "clockworks~tiktok-profile-scraper";
const MAX_CANDIDATES = 14; // keep the whole run inside the function's time budget

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

// Web search ----------------------------------------------------------------

async function discover(uni: Record<string, unknown>, platforms: Platform[], target: number): Promise<Candidate[]> {
  const place = [uni.city, uni.country].filter(Boolean).join(", ");
  const seeds = [
    ...((uni.ig_handles as string[]) ?? []).map((h) => `@${h}`),
    ...((uni.hashtags as string[]) ?? []).map((h) => `#${h}`),
  ].join(", ");
  const system = `You find candidate social accounts to invite to Mad Monkey's university ambassador programme, using web search over PUBLIC pages only. You never log in to anything.

Good candidates for ${uni.name}${place ? ` (${place})` : ""}:
- Student-run society and club accounts (travel, snow, surf, outdoors, ski, backpacking, socials), student union and hall accounts. One committee member can bring a whole society.
- Named students on committee or social-secretary pages, and student creators with a following who post about student life, travel or nightlife at this university.
Skip official university/marketing accounts, businesses, private accounts you cannot see, and anyone who looks under 18 or already reps a hostel or travel brand.

Search ${platforms.join(" and ")}. Look at student union pages, society directories, linktrees, freshers pages and public listings, and pull the real handles off them. Prefer accounts you can point to a public source for.

Return ONLY a JSON array (no prose, no code fence) of up to ${target} objects, most promising first:
[{"platform":"instagram"|"tiktok","handle":"the_handle_without_@","name":"account or person name if known","reason":"one short line on why they fit","source_url":"the public page you found them on"}]
Use only the platforms in this list: ${platforms.join(", ")}. If you find nothing solid, return [].`;

  const user = `University: ${uni.name}${(uni.short_name as string) ? ` (${uni.short_name})` : ""}\nPlace: ${place || "unknown"}\nKnown seed accounts/hashtags: ${seeds || "none"}\n\nFind up to ${target} candidate ${platforms.join(" and ")} accounts.`;

  const tools = [{ type: "web_search_20260209", name: "web_search", max_uses: 8 }] as unknown as Anthropic.Tool[];
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: user }];
  let text = "";
  for (let turn = 0; turn < 6; turn++) {
    const resp = await anthropic.messages.create({
      model: MODEL,
      max_tokens: 4000,
      system,
      tools,
      thinking: { type: "disabled" },
      messages,
    } as Anthropic.MessageCreateParamsNonStreaming);
    messages.push({ role: "assistant", content: resp.content });
    text = resp.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.TextBlock).text).join("");
    if (resp.stop_reason === "pause_turn") continue; // server tool wants to keep going
    break;
  }
  return parseCandidates(text, platforms, MAX_CANDIDATES);
}

// Apify ----------------------------------------------------------------------

async function runApify(actor: string, token: string, input: unknown, timeoutMs = 100000): Promise<Record<string, unknown>[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?token=${token}&timeout=90`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`Apify ${actor} HTTP ${res.status}`);
    return (await res.json()) as Record<string, unknown>[];
  } finally {
    clearTimeout(timer);
  }
}

async function enrich(c: Candidate, token: string): Promise<{ followers: number | null; name: string | null }> {
  try {
    const items =
      c.platform === "instagram"
        ? await runApify(IG_ACTOR, token, { usernames: [c.handle] })
        : await runApify(TT_ACTOR, token, {
            profiles: [c.handle],
            resultsPerPage: 1,
            shouldDownloadVideos: false,
            shouldDownloadCovers: false,
            shouldDownloadSubtitles: false,
            shouldDownloadSlideshowImages: false,
          });
    return readProfile(c.platform, items?.[0]);
  } catch (_e) {
    return { followers: null, name: null };
  }
}

// Handler --------------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: userData } = await supabase.auth.getUser(token);
    const userId = userData?.user?.id ?? null;
    if (!userId) return json({ error: "Sign in first." }, 401);
    const { data: profile } = await supabase.from("profiles").select("role").eq("user_id", userId).maybeSingle();
    if (profile?.role !== "team") return json({ error: "Team logins only." }, 403);

    const apify = Deno.env.get("APIFY_TOKEN");
    if (!apify) return json({ error: "The follower lookup isn't set up yet. Add APIFY_TOKEN in the project's secrets." }, 400);

    const body = (await req.json().catch(() => ({}))) as { university_id?: string; platforms?: string[]; target?: number };
    if (!body.university_id) return json({ error: "Which university?" }, 400);
    const target = Math.min(Math.max(Number(body.target) || 12, 1), MAX_CANDIDATES);
    const platforms: Platform[] = (Array.isArray(body.platforms) ? body.platforms : ["instagram", "tiktok"]).filter((p): p is Platform => p === "instagram" || p === "tiktok");
    if (!platforms.length) platforms.push("instagram", "tiktok");

    const { data: uni } = await supabase.from("universities").select("*").eq("id", body.university_id).maybeSingle();
    if (!uni) return json({ error: "No university by that id." }, 404);

    const { data: jobRow } = await supabase.from("jobs").insert({ kind: "source", status: "running", params: { university_id: uni.id, platforms }, requested_by: userId }).select("id").single();
    const jobId = jobRow?.id as string | undefined;
    const finish = async (status: string, summary: string) => {
      if (jobId) await supabase.from("jobs").update({ status, summary, finished_at: new Date().toISOString() }).eq("id", jobId);
    };

    let candidates: Candidate[];
    try {
      candidates = await discover(uni, platforms, target);
    } catch (e) {
      await finish("failed", `Couldn't search the web: ${String(e).slice(0, 200)}`);
      return json({ error: "The web search failed. Try again." }, 500);
    }
    if (!candidates.length) {
      await finish("done", "Found nothing this time. Add a seed account or two and try again.");
      return json({ ok: true, found: 0, added: 0, skipped: 0, summary: "Found nothing this time." });
    }

    // Skip anyone already in the CRM, on either handle.
    const igHandles = candidates.filter((c) => c.platform === "instagram").map((c) => c.handle);
    const ttHandles = candidates.filter((c) => c.platform === "tiktok").map((c) => c.handle);
    const existing = new Set<string>();
    if (igHandles.length) {
      const { data } = await supabase.from("prospects").select("ig_username").in("ig_username", igHandles);
      for (const r of data ?? []) if (r.ig_username) existing.add(`instagram:${r.ig_username}`);
    }
    if (ttHandles.length) {
      const { data } = await supabase.from("prospects").select("tiktok_username").in("tiktok_username", ttHandles);
      for (const r of data ?? []) if (r.tiktok_username) existing.add(`tiktok:${r.tiktok_username}`);
    }
    const fresh = candidates.filter((c) => !existing.has(`${c.platform}:${c.handle}`));

    // Real follower counts from the same scrapers the influencer CRM uses, all at once.
    const profiles = await Promise.all(fresh.map((c) => enrich(c, apify)));

    const rows = fresh.map((c, i) => {
      const p = profiles[i];
      const followersLine = p.followers !== null ? `${p.followers.toLocaleString()} followers on ${c.platform === "instagram" ? "Instagram" : "TikTok"}` : `couldn't read the ${c.platform === "instagram" ? "Instagram" : "TikTok"} follower count`;
      return {
        platform: c.platform,
        ig_username: c.platform === "instagram" ? c.handle : null,
        tiktok_username: c.platform === "tiktok" ? c.handle : null,
        full_name: p.name || c.name || null,
        followers: c.platform === "instagram" ? p.followers : null,
        tiktok_followers: c.platform === "tiktok" ? p.followers : null,
        university_id: uni.id,
        source: "web",
        source_detail: c.source_url ?? null,
        fit: guessFit(p.followers),
        fit_reason: [c.reason, followersLine].filter(Boolean).join(". "),
        stage: "sourced",
        signals: { discovered_via: "web_search", source_url: c.source_url ?? null, reason: c.reason ?? null },
      };
    });

    let added = 0;
    if (rows.length) {
      const { data, error } = await supabase.from("prospects").insert(rows).select("id");
      if (error) {
        await finish("failed", `Couldn't save the students: ${error.message.slice(0, 200)}`);
        return json({ error: error.message }, 500);
      }
      added = data?.length ?? 0;
    }

    const skipped = candidates.length - fresh.length;
    const byPlatform = platforms.map((pl) => `${rows.filter((r) => r.platform === pl).length} on ${pl === "instagram" ? "Instagram" : "TikTok"}`).join(", ");
    const summary = `Found ${added} to review (${byPlatform})${skipped ? `, ${skipped} already in the list` : ""}.`;
    await finish("done", summary);
    return json({ ok: true, found: candidates.length, added, skipped, summary });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
