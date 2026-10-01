// Find students for a university WITHOUT logging into Instagram.
//
// POST { university_id }  (team login)  -> { ok, job_id, started }
//
// Runs in the background and reports on the jobs row (kind "source"), which the Universities page shows live:
//   1. Candidates, two ways at once:
//      - web search (Claude with the web_search server tool) over public pages: student society, committee and
//        student-creator accounts on TikTok and Instagram, TikTok first;
//      - Instagram location tags (apify/instagram-scraper): recent posts tagged at the campus, and who posted them.
//   2. Real follower counts from the same Apify profile scrapers the influencer CRM uses
//      (apify/instagram-profile-scraper, clockworks/tiktok-profile-scraper), one batch run per platform.
//   3. Only accounts with at least 5,000 followers are kept, aiming for 75% TikTok (settings min_followers and
//      tiktok_share override), saved as prospects at stage "sourced" for a person to review.
// Nothing here touches Instagram's own login: no account, no session.

import Anthropic from "npm:@anthropic-ai/sdk@0.71.0";
import { createClient } from "npm:@supabase/supabase-js@2";

import { cleanHandle, indexProfiles, isLocationUrl, ownersFromPosts, parseCandidates, pickLeads, placeUrls, valid, type Candidate, type Platform } from "./parse.ts";

const MODEL = "claude-sonnet-5";
const IG_PROFILE = "apify~instagram-profile-scraper";
const TT_PROFILE = "clockworks~tiktok-profile-scraper";
const IG_SCRAPER = "apify~instagram-scraper"; // location tags
const LEADS_PER_RUN = 12;
const WEB_CANDIDATES = 24; // checked against follower counts, most won't make 5,000
const LOCATION_OWNERS = 20;
const DEFAULT_MIN_FOLLOWERS = 5000;
const DEFAULT_TIKTOK_SHARE = 0.75;
// Background work stops when the function's time is up (150 seconds on some plans), so every step gets a
// share and the whole run ends inside it: web search and the location tag side by side first, then the
// follower counts in what's left, in at most two smaller runs per platform (smaller runs finish sooner).
const FIND_MS = 85_000;
const RUN_MS = 140_000;
const BATCH = 10;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

type Uni = Record<string, unknown> & { id: string; name: string };
type Found = Candidate & { via: "web" | "location" };

// Web search ----------------------------------------------------------------

async function discoverOnWeb(uni: Uni, minFollowers: number, tiktokShare: number, ideal: string, until: number): Promise<Found[]> {
  const place = [uni.city, uni.country].filter(Boolean).join(", ");
  const seeds = [
    ...((uni.ig_handles as string[]) ?? []).map((h) => `@${h}`),
    ...((uni.hashtags as string[]) ?? []).map((h) => `#${h}`),
  ].join(", ");
  const tiktok = Math.round(WEB_CANDIDATES * tiktokShare);
  const system = `You find candidate social accounts to invite to Mad Monkey's university ambassador programme, using web search over PUBLIC pages only. You never log in to anything.

We only want accounts with a real following: ${minFollowers.toLocaleString()} followers or more. Good candidates for ${uni.name}${place ? ` (${place})` : ""}:
- Students at this university who create content (student life, travel, nightlife, lifestyle) with a following, and student-run society accounts (travel, snow, surf, outdoors, socials) with a following.
- Skip official university or marketing accounts, businesses, anyone who looks under 18, and anyone already repping a hostel or travel brand.
${ideal.trim() ? `\nWhat the team says it's looking for:\n${ideal.trim()}\n` : ""}
${tiktokShare >= 0.5 ? "TikTok matters most: find" : "Find"} about ${tiktok} TikTok accounts and about ${WEB_CANDIDATES - tiktok} Instagram accounts. Look at student union pages, society directories, linktrees, freshers pages, "best student creators at ..." lists and public listings, and pull the real handles off them.

Return ONLY a JSON array (no prose, no code fence), most promising first:
[{"platform":"tiktok"|"instagram","handle":"the_handle_without_@","name":"account or person name if known","reason":"one short line on why they fit","source_url":"the public page you found them on"}]
If you find nothing solid, return [].`;
  const user = `University: ${uni.name}${uni.short_name ? ` (${uni.short_name})` : ""}\nPlace: ${place || "unknown"}\nKnown seed accounts/hashtags: ${seeds || "none"}\n\nFind about ${tiktok} TikTok and ${WEB_CANDIDATES - tiktok} Instagram candidates.`;

  const tools = [{ type: "web_search_20260209", name: "web_search", max_uses: 6 }] as unknown as Anthropic.Tool[];
  const messages: Anthropic.MessageParam[] = [{ role: "user", content: user }];
  let text = "";
  for (let turn = 0; turn < 6; turn++) {
    const left = until - Date.now();
    if (left < 8_000) break;
    const resp = await anthropic.messages.create({ model: MODEL, max_tokens: 4000, system, tools, thinking: { type: "disabled" }, messages } as Anthropic.MessageCreateParamsNonStreaming, { timeout: left, maxRetries: 0 });
    messages.push({ role: "assistant", content: resp.content });
    text = resp.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.TextBlock).text).join("");
    if (resp.stop_reason === "pause_turn") continue; // the server tool wants to keep going
    break;
  }
  return parseCandidates(text, ["tiktok", "instagram"], WEB_CANDIDATES).map((c) => ({ ...c, via: "web" as const }));
}

// Apify ----------------------------------------------------------------------

async function runApify(actor: string, token: string, input: unknown, timeoutSecs: number): Promise<Record<string, unknown>[]> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), (timeoutSecs + 10) * 1000);
  try {
    const res = await fetch(`https://api.apify.com/v2/acts/${actor}/run-sync-get-dataset-items?token=${token}&timeout=${timeoutSecs}`, {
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

/** Seconds for an Apify run that has to be done by `until`, leaving a little room to read the result. */
const secsUntil = (until: number, most: number) => Math.max(15, Math.min(most, Math.floor((until - Date.now()) / 1000) - 10));

/** Who posted at the campus recently, from its Instagram location tag. */
async function discoverAtLocation(uni: Uni, token: string, until: number): Promise<Found[]> {
  const query = String(uni.location_query ?? "").trim();
  const recent = { resultsType: "posts", resultsLimit: 60, onlyPostsNewerThan: "6 months" };
  let items: Record<string, unknown>[];
  if (isLocationUrl(query)) {
    items = await runApify(IG_SCRAPER, token, { ...recent, directUrls: [query] }, secsUntil(until, 75));
  } else {
    const search = [query || uni.name, uni.city].filter(Boolean).join(" ");
    items = await runApify(IG_SCRAPER, token, { ...recent, search, searchType: "place", searchLimit: 2 }, secsUntil(until, 60));
    // Some runs return the places themselves; read their posts in a second pass, if there's time.
    if (!ownersFromPosts(items, 1).length) {
      const urls = placeUrls(items, 2);
      if (urls.length && until - Date.now() > 30_000) items = await runApify(IG_SCRAPER, token, { ...recent, directUrls: urls }, secsUntil(until, 60));
    }
  }
  return ownersFromPosts(items, LOCATION_OWNERS).map((handle) => ({ platform: "instagram" as const, handle, reason: "Posts from campus (Instagram location tag)", via: "location" as const }));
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

    const body = (await req.json().catch(() => ({}))) as { university_id?: string };
    if (!body.university_id) return json({ error: "Which university?" }, 400);
    const { data: uni } = await supabase.from("universities").select("*").eq("id", body.university_id).maybeSingle();
    if (!uni) return json({ error: "No university by that id." }, 404);

    const { data: running } = await supabase.from("jobs").select("id, created_at").eq("kind", "source").eq("status", "running").contains("params", { university_id: uni.id }).gte("created_at", new Date(Date.now() - 10 * 60_000).toISOString()).limit(1);
    if (running?.length) return json({ error: `Already searching ${uni.short_name || uni.name}. It takes a few minutes.` }, 409);

    const { data: jobRow } = await supabase.from("jobs").insert({ kind: "source", status: "running", params: { university_id: uni.id }, requested_by: userId, started_at: new Date().toISOString() }).select("id").single();
    const jobId = jobRow?.id as string;

    const work = findStudents(uni as Uni, apify, jobId).catch(async (e) => {
      console.error(e);
      await finish(jobId, "failed", `Something went wrong: ${String(e).slice(0, 200)}`);
    });
    // Answer straight away and keep working; the Universities page follows the jobs row.
    const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
    if (runtime?.waitUntil) {
      runtime.waitUntil(work);
      return json({ ok: true, job_id: jobId, started: true });
    }
    await work;
    return json({ ok: true, job_id: jobId, started: false });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

async function finish(jobId: string, status: string, summary: string) {
  await supabase.from("jobs").update({ status, summary, finished_at: new Date().toISOString() }).eq("id", jobId);
}

async function setting<T>(key: string, fallback: T): Promise<T> {
  const { data } = await supabase.from("settings").select("value").eq("key", key).maybeSingle();
  return (data?.value ?? fallback) as T;
}

async function findStudents(uni: Uni, apify: string, jobId: string) {
  const started = Date.now();
  const raw = Number(await setting("min_followers", DEFAULT_MIN_FOLLOWERS));
  const minFollowers = Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_MIN_FOLLOWERS;
  const share = Number(await setting("tiktok_share", DEFAULT_TIKTOK_SHARE));
  const tiktokShare = Number.isFinite(share) ? Math.min(Math.max(share, 0), 1) : DEFAULT_TIKTOK_SHARE;
  const ideal = String(await setting("ideal_profile", ""));

  // 1. Candidates from the web and from the campus location tag, at the same time.
  const [web, location] = await Promise.allSettled([discoverOnWeb(uni, minFollowers, tiktokShare, ideal, started + FIND_MS), discoverAtLocation(uni, apify, started + FIND_MS)]);
  const found: Found[] = [];
  const seen = new Set<string>();
  for (const list of [web, location]) {
    if (list.status !== "fulfilled") continue;
    for (const c of list.value) {
      const key = `${c.platform}:${c.handle}`;
      if (seen.has(key)) continue;
      seen.add(key);
      found.push(c);
    }
  }
  const notes = [web.status === "rejected" ? "web search failed" : null, location.status === "rejected" ? "location tags couldn't be read" : null].filter(Boolean);
  if (!found.length) {
    await finish(jobId, notes.length ? "failed" : "done", notes.length ? `Found nothing: ${notes.join(", ")}.` : "Found nothing this time. Add a seed account or the campus location, then try again.");
    return;
  }

  // 2. Skip anyone already in the list, on either handle.
  const existing = new Set<string>();
  const igAll = found.filter((c) => c.platform === "instagram").map((c) => c.handle);
  const ttAll = found.filter((c) => c.platform === "tiktok").map((c) => c.handle);
  if (igAll.length) for (const r of (await supabase.from("prospects").select("ig_username").in("ig_username", igAll)).data ?? []) if (r.ig_username) existing.add(`instagram:${r.ig_username}`);
  if (ttAll.length) for (const r of (await supabase.from("prospects").select("tiktok_username").in("tiktok_username", ttAll)).data ?? []) if (r.tiktok_username) existing.add(`tiktok:${r.tiktok_username}`);
  const fresh = found.filter((c) => !existing.has(`${c.platform}:${c.handle}`));

  // 3. Real follower counts, all runs at once in the time that's left.
  const igHandles = fresh.filter((c) => c.platform === "instagram").map((c) => c.handle);
  const ttHandles = fresh.filter((c) => c.platform === "tiktok").map((c) => c.handle);
  const secs = secsUntil(started + RUN_MS, 90);
  const ttOptions = { resultsPerPage: 1, shouldDownloadVideos: false, shouldDownloadCovers: false, shouldDownloadSubtitles: false, shouldDownloadSlideshowImages: false };
  const igBatches = batches(igHandles, BATCH);
  const ttBatches = batches(ttHandles, BATCH);
  const runs = await Promise.allSettled([
    ...igBatches.map((b) => runApify(IG_PROFILE, apify, { usernames: b }, secs)),
    ...ttBatches.map((b) => runApify(TT_PROFILE, apify, { profiles: b, ...ttOptions }, secs)),
  ]);
  const items = (from: number, to: number) => runs.slice(from, to).flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const igIndex = indexProfiles("instagram", items(0, igBatches.length));
  const ttIndex = indexProfiles("tiktok", items(igBatches.length, runs.length));
  const checked = fresh.map((c) => {
    const p = (c.platform === "instagram" ? igIndex : ttIndex).get(cleanHandle(c.handle));
    return { ...c, followers: p?.followers ?? null, name: p?.name || c.name || null };
  });

  // 4. Only real followings of 5,000+, aiming for 75% TikTok.
  const leads = pickLeads(checked, LEADS_PER_RUN, minFollowers, tiktokShare);
  const rows = leads.filter((l) => valid(l.handle)).map((l) => {
    const where = l.platform === "instagram" ? "Instagram" : "TikTok";
    return {
      platform: l.platform,
      ig_username: l.platform === "instagram" ? l.handle : null,
      tiktok_username: l.platform === "tiktok" ? l.handle : null,
      full_name: l.name,
      followers: l.platform === "instagram" ? l.followers : null,
      tiktok_followers: l.platform === "tiktok" ? l.followers : null,
      university_id: uni.id,
      source: l.via === "location" ? "location" : "web",
      source_detail: l.via === "location" ? "Instagram location tag" : (l.source_url ?? null),
      fit: (l.followers ?? 0) >= 20000 ? "strong" : "good",
      fit_reason: [l.reason, `${(l.followers ?? 0).toLocaleString()} followers on ${where}`].filter(Boolean).join(". "),
      stage: "sourced",
      signals: { discovered_via: l.via === "location" ? "instagram_location_tag" : "web_search", source_url: l.source_url ?? null },
    };
  });
  if (rows.length) {
    const { error } = await supabase.from("prospects").insert(rows);
    if (error) {
      await finish(jobId, "failed", `Couldn't save the students: ${error.message.slice(0, 200)}`);
      return;
    }
  }

  const tt = rows.filter((r) => r.platform === "tiktok").length;
  const ig = rows.length - tt;
  const unread = checked.filter((c) => c.followers === null).length;
  const small = checked.filter((c) => c.followers !== null && c.followers < minFollowers).length;
  const parts = [
    rows.length ? `Found ${rows.length} with ${minFollowers.toLocaleString()}+ followers (${tt} on TikTok, ${ig} on Instagram)` : `None of the ${checked.length} accounts checked had ${minFollowers.toLocaleString()}+ followers`,
    small ? `${small} were under ${minFollowers.toLocaleString()}` : null,
    unread ? `${unread} couldn't be read` : null,
    fresh.length < found.length ? `${found.length - fresh.length} already in the list` : null,
    notes.length ? notes.join(", ") : null,
  ].filter(Boolean);
  await finish(jobId, "done", `${parts.join(". ")}.`);
}

/** At most two runs per platform: split in half when there are more than `size` handles. */
function batches(handles: string[], size: number): string[][] {
  if (!handles.length) return [];
  if (handles.length <= size) return [handles];
  const half = Math.ceil(handles.length / 2);
  return [handles.slice(0, half), handles.slice(half)];
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
