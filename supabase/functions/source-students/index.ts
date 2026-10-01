// Find students for a university WITHOUT logging into Instagram or TikTok.
//
// POST { university_id }  (team login)  -> { ok, job_id, started }
//
// Runs in the background and reports on the jobs row (kind "source"): `summary` for people, `log` step by step.
//   1. Candidates, all at once, from Apify's logged-out scrapers:
//      - TikTok (clockworks/tiktok-scraper): accounts that come up searching the uni's name, and the people
//        posting on its hashtags. These already carry follower counts and bios.
//      - Instagram (apify/instagram-scraper): who posts at the campus location tag, who posts on the uni's
//        hashtags, and who the seed accounts (societies, the SU) tag or mention in their posts.
//   2. Instagram follower counts and bios (apify/instagram-profile-scraper), in the time that's left.
//   3. Claude reads the bios and captions and keeps students and student societies at this uni, dropping
//      official accounts, businesses and strangers, with a one-line reason for each.
//   4. Accounts with at least 5,000 followers, aiming for 75% TikTok (settings min_followers and tiktok_share),
//      are saved as prospects at stage "sourced" for a person to review.

import Anthropic from "npm:@anthropic-ai/sdk@0.71.0";
import { createClient } from "npm:@supabase/supabase-js@2";

import { cleanHandle, indexProfiles, isLocationUrl, mentionedInPosts, ownersFromPosts, parseVerdicts, pickLeads, placeUrls, tiktokAccounts, uniSearch, valid, type Platform, type Profile } from "./parse.ts";

const JUDGE_MODEL = "claude-haiku-4-5-20251001";
const TT_SCRAPER = "clockworks~tiktok-scraper";
const IG_SCRAPER = "apify~instagram-scraper";
const IG_PROFILE = "apify~instagram-profile-scraper";
const LEADS_PER_RUN = 12;
const IG_CHECK = 26; // Instagram accounts whose followers get looked up per run
const JUDGE_MAX = 40; // accounts Claude reads per run, biggest followings first
const DEFAULT_MIN_FOLLOWERS = 5000;
const DEFAULT_TIKTOK_SHARE = 0.75;
// Background work stops when the function's time is up (150 seconds on some plans), so every step gets a share
// and the whole run ends inside it: the searches side by side first, then Instagram follower counts, then
// Claude's read, then saving.
const FIND_MS = 70_000;
const COUNT_MS = 110_000;
const RUN_MS = 138_000;
const BATCH = 13;
const TT_NO_DOWNLOADS = { shouldDownloadVideos: false, shouldDownloadCovers: false, shouldDownloadSlideshowImages: false, shouldDownloadAvatars: false, shouldDownloadMusicCovers: false };

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

type Uni = Record<string, unknown> & { id: string; name: string };
type Via = "tt_search" | "tt_tag" | "ig_place" | "ig_tag" | "ig_seed";
type Candidate = Profile & { platform: Platform; handle: string; via: Via; detail: string; caption: string | null };

const VIA: Record<Via, { source: string; found: string }> = {
  tt_search: { source: "TikTok search", found: "came up searching TikTok for the uni" },
  tt_tag: { source: "TikTok hashtag", found: "posts on the uni's TikTok hashtags" },
  ig_place: { source: "Instagram location tag", found: "posts from campus (Instagram location tag)" },
  ig_tag: { source: "Instagram hashtag", found: "posts on the uni's Instagram hashtags" },
  ig_seed: { source: "Tagged by a seed account", found: "tagged or mentioned by a seed account" },
};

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
    if (!res.ok) throw new Error(`${actor.split("~")[1]} HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 160)}`);
    const data = await res.json();
    return Array.isArray(data) ? (data as Record<string, unknown>[]) : [];
  } finally {
    clearTimeout(timer);
  }
}

/** Seconds for an Apify run that has to be done by `until`, leaving a little room to read the result. */
const secsUntil = (until: number, most: number) => Math.max(15, Math.min(most, Math.floor((until - Date.now()) / 1000) - 10));

/** What a result set looks like, for the log: how many items, and the fields of the first one. */
const shape = (items: Record<string, unknown>[]) => `${items.length} items${items[0] ? ` (fields: ${Object.keys(items[0]).slice(0, 12).join(", ")})` : ""}`;

/** Who posted at the campus recently, from its Instagram location tag. Place results carry their posts inside. */
async function postersAtCampus(uni: Uni, token: string, until: number, log: (line: string) => void): Promise<string[]> {
  const query = String(uni.location_query ?? "").trim();
  const recent = { resultsType: "posts", resultsLimit: 60, onlyPostsNewerThan: "6 months" };
  let items: Record<string, unknown>[];
  if (isLocationUrl(query)) {
    items = await runApify(IG_SCRAPER, token, { ...recent, directUrls: [query] }, secsUntil(until, 60));
  } else {
    const search = [query || uni.name, uni.city].filter(Boolean).join(" ");
    items = await runApify(IG_SCRAPER, token, { ...recent, search, searchType: "place", searchLimit: 2 }, secsUntil(until, 55));
    log(`Instagram place search "${search}": ${shape(items)}`);
    // Places that came back without their posts: read the location pages, if there's time.
    if (!ownersFromPosts(items, 1).length) {
      const urls = placeUrls(items, 2);
      if (urls.length && until - Date.now() > 30_000) {
        items = await runApify(IG_SCRAPER, token, { ...recent, directUrls: urls }, secsUntil(until, 50));
        log(`Instagram location pages ${urls.join(" ")}: ${shape(items)}`);
      }
    }
  }
  return ownersFromPosts(items, 30);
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

async function finish(jobId: string, status: string, summary: string, log?: { t: string; line: string }[]) {
  await supabase.from("jobs").update({ status, summary, finished_at: new Date().toISOString(), ...(log ? { log } : {}) }).eq("id", jobId);
}

async function setting<T>(key: string, fallback: T): Promise<T> {
  const { data } = await supabase.from("settings").select("value").eq("key", key).maybeSingle();
  return (data?.value ?? fallback) as T;
}

/** Claude's read on each account: a student or student society at this uni, or not, and why, in a line. */
async function judge(uni: Uni, ideal: string, people: Candidate[], until: number): Promise<Map<string, { keep: boolean; reason: string }>> {
  const place = [uni.city, uni.country].filter(Boolean).join(", ");
  const system = `You check social accounts found for Mad Monkey's university ambassador programme at ${uni.name}${place ? ` (${place})` : ""}.
For each account, decide if it is a current student at this university, or a student-run society, club or sports team there.
Drop: the university's own official accounts and departments, the students' union's main account (its societies are fine), businesses and brands, people who only share a name, accounts with nothing linking them to this university or its city, and anyone who looks under 18.
${ideal.trim() ? `What the team is looking for: ${ideal.trim()}\n` : ""}Reply with ONLY a JSON array, one entry per account, in the order given:
[{"platform":"tiktok"|"instagram","handle":"...","keep":true|false,"reason":"one short line for the team, only from what you can see"}]`;
  const lines = people.map((p) => JSON.stringify({ platform: p.platform, handle: p.handle, name: p.name, followers: p.followers, bio: p.bio, found: VIA[p.via].found, caption: p.caption }));
  const left = until - Date.now();
  if (left < 6_000) throw new Error("no time left to read the accounts");
  const resp = await anthropic.messages.create(
    { model: JUDGE_MODEL, max_tokens: 3000, system, messages: [{ role: "user", content: lines.join("\n") }] } as Anthropic.MessageCreateParamsNonStreaming,
    { timeout: left, maxRetries: 0 },
  );
  return parseVerdicts(resp.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.TextBlock).text).join(""));
}

async function findStudents(uni: Uni, apify: string, jobId: string) {
  const started = Date.now();
  const steps: { t: string; line: string }[] = [];
  const log = (line: string) => {
    steps.push({ t: new Date().toISOString(), line: line.slice(0, 600) });
    void supabase.from("jobs").update({ log: steps }).eq("id", jobId);
  };
  const raw = Number(await setting("min_followers", DEFAULT_MIN_FOLLOWERS));
  const minFollowers = Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_MIN_FOLLOWERS;
  const share = Number(await setting("tiktok_share", DEFAULT_TIKTOK_SHARE));
  const tiktokShare = Number.isFinite(share) ? Math.min(Math.max(share, 0), 1) : DEFAULT_TIKTOK_SHARE;
  const ideal = String(await setting("ideal_profile", ""));
  const terms = uniSearch(uni as { name: string });
  log(`Searching TikTok for ${terms.queries.map((q) => `"${q}"`).join(", ")}; hashtags ${terms.tags.map((t) => `#${t}`).join(" ") || "none"}; seed accounts ${terms.seeds.map((h) => `@${h}`).join(" ") || "none"}; campus tag "${uni.location_query ?? ""}"`);

  // 1. Every search at once. Each one that fails is noted and the rest carry on.
  const until = started + FIND_MS;
  const igUrls = [...terms.tags.map((t) => `https://www.instagram.com/explore/tags/${t}/`), ...terms.seeds.map((h) => `https://www.instagram.com/${h}/`)];
  const [ttSearch, ttTags, igPlace, igPosts] = await Promise.allSettled([
    terms.queries.length ? runApify(TT_SCRAPER, apify, { searchQueries: terms.queries, searchSection: "Profile", maxProfilesPerQuery: 15, resultsPerPage: 1, ...TT_NO_DOWNLOADS }, secsUntil(until, 60)) : Promise.resolve([]),
    terms.tags.length ? runApify(TT_SCRAPER, apify, { hashtags: terms.tags, resultsPerPage: 25, ...TT_NO_DOWNLOADS }, secsUntil(until, 60)) : Promise.resolve([]),
    postersAtCampus(uni, apify, until, log),
    igUrls.length ? runApify(IG_SCRAPER, apify, { directUrls: igUrls, resultsType: "posts", resultsLimit: 25, onlyPostsNewerThan: "6 months" }, secsUntil(until, 60)) : Promise.resolve([]),
  ]);
  const failed = (r: PromiseSettledResult<unknown>) => (r.status === "rejected" ? String(r.reason).slice(0, 200) : null);
  const value = <T,>(r: PromiseSettledResult<T>, empty: T) => (r.status === "fulfilled" ? r.value : empty);

  const candidates = new Map<string, Candidate>();
  const add = (c: Candidate) => {
    const key = `${c.platform}:${c.handle}`;
    if (!candidates.has(key)) candidates.set(key, c);
  };
  for (const [run, via] of [[ttSearch, "tt_search"], [ttTags, "tt_tag"]] as const) {
    const items = value(run, []);
    const people = tiktokAccounts(items);
    log(`TikTok ${via === "tt_search" ? "profile search" : "hashtags"}: ${failed(run) ?? `${shape(items)}, ${people.length} accounts`}`);
    for (const p of people) add({ ...p, platform: "tiktok", via, detail: via === "tt_search" ? terms.queries.join(", ") : terms.tags.map((t) => `#${t}`).join(" ") });
  }
  const atCampus = value(igPlace, []);
  log(`Instagram location tag: ${failed(igPlace) ?? `${atCampus.length} people posting from campus`}`);
  for (const h of atCampus) add({ platform: "instagram", handle: h, via: "ig_place", detail: String(uni.location_query || uni.name), followers: null, name: null, bio: null, private: false, business: false, caption: null });
  const posts = value(igPosts, []);
  const tagPosts = posts.filter((p) => String(p.inputUrl ?? "").includes("/explore/tags/"));
  const seedPosts = posts.filter((p) => !String(p.inputUrl ?? "").includes("/explore/tags/"));
  const onTags = ownersFromPosts(tagPosts, 20);
  const tagged = mentionedInPosts(seedPosts, 20, terms.seeds);
  log(`Instagram hashtags and seed accounts: ${failed(igPosts) ?? `${shape(posts)}, ${onTags.length} posting on the hashtags, ${tagged.length} tagged by the seed accounts`}`);
  for (const h of tagged) add({ platform: "instagram", handle: h, via: "ig_seed", detail: terms.seeds.map((s) => `@${s}`).join(" "), followers: null, name: null, bio: null, private: false, business: false, caption: null });
  for (const h of onTags) add({ platform: "instagram", handle: h, via: "ig_tag", detail: terms.tags.map((t) => `#${t}`).join(" "), followers: null, name: null, bio: null, private: false, business: false, caption: null });
  for (const s of terms.seeds) candidates.delete(`instagram:${s}`); // the seed accounts themselves aren't leads

  if (!candidates.size) {
    const notes = [failed(ttSearch), failed(ttTags), failed(igPlace), failed(igPosts)].filter(Boolean);
    await finish(jobId, notes.length === 4 ? "failed" : "done", notes.length === 4 ? `Every search failed: ${notes[0]}` : "Found nobody this time. Check the campus location tag and seed accounts, then try again.", steps);
    return;
  }

  // 2. Skip anyone already in the list, on either handle.
  const all = [...candidates.values()];
  const igAll = all.filter((c) => c.platform === "instagram").map((c) => c.handle);
  const ttAll = all.filter((c) => c.platform === "tiktok").map((c) => c.handle);
  let known = 0;
  if (igAll.length) for (const r of (await supabase.from("prospects").select("ig_username").in("ig_username", igAll)).data ?? []) if (r.ig_username && candidates.delete(`instagram:${r.ig_username}`)) known++;
  if (ttAll.length) for (const r of (await supabase.from("prospects").select("tiktok_username").in("tiktok_username", ttAll)).data ?? []) if (r.tiktok_username && candidates.delete(`tiktok:${r.tiktok_username}`)) known++;

  // 3. Instagram follower counts and bios, in the time that's left. TikTok results already have theirs.
  const igToCheck = [...candidates.values()].filter((c) => c.platform === "instagram").slice(0, IG_CHECK).map((c) => c.handle);
  if (igToCheck.length) {
    const runs = await Promise.allSettled(batches(igToCheck, BATCH).map((b) => runApify(IG_PROFILE, apify, { usernames: b }, secsUntil(started + COUNT_MS, 50))));
    const items = runs.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
    const index = indexProfiles("instagram", items);
    for (const [handle, p] of index) {
      const c = candidates.get(`instagram:${handle}`);
      if (c) Object.assign(c, { followers: p.followers, name: p.name, bio: p.bio, private: p.private, business: p.business });
    }
    log(`Instagram follower lookups: ${index.size} of ${igToCheck.length} read${runs.some((r) => r.status === "rejected") ? ` (${runs.map(failed).filter(Boolean).join("; ")})` : ""}`);
  }

  // 4. Big enough followings first, then Claude's read on whether each is really a student (or society) here.
  const checked = [...candidates.values()];
  const big = checked.filter((c) => c.followers !== null && c.followers >= minFollowers).sort((a, b) => (b.followers ?? 0) - (a.followers ?? 0));
  const small = checked.filter((c) => c.followers !== null && c.followers < minFollowers).length;
  const unread = checked.filter((c) => c.followers === null).length;
  // TikTok first in the reading order, so the 75% target isn't squeezed out by a cap.
  const toJudge = [...big.filter((c) => c.platform === "tiktok").slice(0, Math.round(JUDGE_MAX * tiktokShare)), ...big.filter((c) => c.platform === "instagram")].slice(0, JUDGE_MAX);
  let kept = toJudge.map((c) => ({ ...c, reason: VIA[c.via].found }));
  let dropped = 0;
  if (toJudge.length) {
    try {
      const verdicts = await judge(uni, ideal, toJudge, started + RUN_MS);
      kept = [];
      for (const c of toJudge) {
        const v = verdicts.get(`${c.platform}:${c.handle}`);
        if (v?.keep) kept.push({ ...c, reason: v.reason || VIA[c.via].found });
        else dropped++;
      }
      log(`Claude read ${toJudge.length}: kept ${kept.length}, dropped ${dropped}`);
    } catch (e) {
      log(`Claude couldn't read them (${String(e).slice(0, 160)}); keeping all ${kept.length} with ${minFollowers.toLocaleString()}+ followers for the team to judge`);
    }
  }

  // 5. Aiming for 75% TikTok, biggest followings first; saved for a person to review.
  const leads = pickLeads(kept, LEADS_PER_RUN, minFollowers, tiktokShare);
  const rows = leads.filter((l) => valid(l.handle)).map((l) => {
    const where = l.platform === "instagram" ? "Instagram" : "TikTok";
    return {
      platform: l.platform,
      ig_username: l.platform === "instagram" ? l.handle : null,
      tiktok_username: l.platform === "tiktok" ? l.handle : null,
      full_name: l.name,
      bio: l.bio,
      is_private: l.private,
      followers: l.platform === "instagram" ? l.followers : null,
      tiktok_followers: l.platform === "tiktok" ? l.followers : null,
      university_id: uni.id,
      source: VIA[l.via].source,
      source_detail: l.detail.slice(0, 200),
      fit: (l.followers ?? 0) >= 20000 ? "strong" : "good",
      fit_reason: [l.reason.replace(/\.$/, ""), `${(l.followers ?? 0).toLocaleString()} followers on ${where}`].filter(Boolean).join(". "),
      stage: "sourced",
      signals: { discovered_via: l.via, caption: l.caption },
    };
  });
  if (rows.length) {
    const { error } = await supabase.from("prospects").insert(rows);
    if (error) {
      await finish(jobId, "failed", `Couldn't save the students: ${error.message.slice(0, 200)}`, steps);
      return;
    }
  }

  const tt = rows.filter((r) => r.platform === "tiktok").length;
  const ig = rows.length - tt;
  const min = minFollowers.toLocaleString();
  const parts = [
    rows.length ? `Found ${rows.length} with ${min}+ followers (${tt} on TikTok, ${ig} on Instagram)` : `Found no students with ${min}+ followers this time`,
    `Checked ${checked.length} accounts`,
    small ? `${small} were under ${min}` : null,
    dropped ? `${dropped} didn't look like students here` : null,
    unread ? `${unread} couldn't be read` : null,
    known ? `${known} already in the list` : null,
  ].filter(Boolean);
  log(`Done in ${Math.round((Date.now() - started) / 1000)}s`);
  await finish(jobId, "done", `${parts.join(". ")}.`, steps);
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
