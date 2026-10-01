// Pure helpers for source-students: handle cleaning and reading the model's candidate list.
// No Deno or npm imports, so this can be unit-tested with plain Node.

export type Platform = "instagram" | "tiktok";
export type Candidate = { platform: Platform; handle: string; name?: string; reason?: string; source_url?: string };

export const cleanHandle = (h: string): string =>
  String(h || "")
    .trim()
    .replace(/^https?:\/\/(www\.)?(instagram|tiktok)\.com\//i, "")
    .replace(/^@/, "")
    .replace(/[/?#].*$/, "")
    .toLowerCase();

export const valid = (h: string): boolean => /^[a-z0-9._]{1,30}$/.test(h);

// Fit is a person's call in the end; this is only a first guess from the following, so the review list is ordered.
export function guessFit(followers: number | null): "strong" | "good" | "possible" {
  if (followers === null) return "possible";
  if (followers >= 10000) return "strong";
  if (followers >= 2000) return "good";
  return "possible";
}

/** Read the JSON array of candidates out of the model's reply, keeping only wanted platforms, valid handles, no dupes. */
export function parseCandidates(text: string, platforms: Platform[], max: number): Candidate[] {
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end <= start) return [];
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return [];
  }
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: Candidate[] = [];
  for (const r of raw as Record<string, unknown>[]) {
    if (!r || typeof r !== "object") continue;
    const platform = r.platform === "instagram" ? "instagram" : r.platform === "tiktok" ? "tiktok" : null;
    if (!platform || !platforms.includes(platform)) continue;
    const handle = cleanHandle(String(r.handle ?? ""));
    if (!valid(handle)) continue;
    const key = `${platform}:${handle}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({
      platform,
      handle,
      ...(typeof r.name === "string" ? { name: r.name.slice(0, 120) } : {}),
      ...(typeof r.reason === "string" ? { reason: r.reason.slice(0, 300) } : {}),
      ...(typeof r.source_url === "string" ? { source_url: r.source_url.slice(0, 500) } : {}),
    });
    if (out.length >= max) break;
  }
  return out;
}

// Leads: who makes the cut, and the platform mix ------------------------------

export type Account = { platform: Platform; handle: string; followers: number | null };

/**
 * The leads worth keeping: at least `minFollowers` (a count we could read, never a guess), aiming for
 * `tiktokShare` of them on TikTok. If one platform comes up short, the other fills the gap rather than
 * returning fewer leads. Biggest followings first within each platform.
 */
export function pickLeads<T extends Account>(accounts: T[], target: number, minFollowers: number, tiktokShare: number): T[] {
  const ok = accounts.filter((a) => a.followers !== null && a.followers >= minFollowers);
  const byFollowers = (a: T, b: T) => (b.followers ?? 0) - (a.followers ?? 0);
  const tt = ok.filter((a) => a.platform === "tiktok").sort(byFollowers);
  const ig = ok.filter((a) => a.platform === "instagram").sort(byFollowers);
  const wantTT = Math.round(target * tiktokShare);
  let takeTT = Math.min(tt.length, wantTT);
  const takeIG = Math.min(ig.length, target - takeTT);
  takeTT = Math.min(tt.length, target - takeIG); // Instagram short: TikTok takes the spare places
  return [...tt.slice(0, takeTT), ...ig.slice(0, takeIG)];
}

// Instagram location tags (apify/instagram-scraper) ------------------------------

export const isLocationUrl = (s: string): boolean => /instagram\.com\/explore\/locations\/\d+/i.test(String(s || ""));

/** Accounts that posted at the place, most posts first. The university's own page is filtered out later by review. */
export function ownersFromPosts(items: Record<string, unknown>[] | null | undefined, max: number): string[] {
  const counts = new Map<string, number>();
  for (const it of items ?? []) {
    const owner = cleanHandle(String(it?.ownerUsername ?? ""));
    if (!valid(owner)) continue;
    counts.set(owner, (counts.get(owner) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([h]) => h);
}

/** Location pages from a place search, when the scraper returned places rather than their posts. */
export function placeUrls(items: Record<string, unknown>[] | null | undefined, max: number): string[] {
  const out: string[] = [];
  for (const it of items ?? []) {
    if (it?.ownerUsername) continue; // a post, not a place
    const url = typeof it?.inputUrl === "string" && isLocationUrl(it.inputUrl) ? it.inputUrl : typeof it?.location_id === "string" || typeof it?.location_id === "number" ? `https://www.instagram.com/explore/locations/${it.location_id}/` : null;
    if (url && !out.includes(url)) out.push(url);
    if (out.length >= max) break;
  }
  return out;
}

/** Follower counts from one batch run of a profile scraper, keyed by lower-case handle. */
export function indexProfiles(platform: Platform, items: Record<string, unknown>[] | null | undefined): Map<string, { followers: number | null; name: string | null }> {
  const out = new Map<string, { followers: number | null; name: string | null }>();
  for (const it of items ?? []) {
    const handle = platform === "instagram" ? String(it?.username ?? "") : String((it?.authorMeta as Record<string, unknown>)?.name ?? "");
    const key = cleanHandle(handle);
    if (!key || out.has(key)) continue;
    out.set(key, readProfile(platform, it));
  }
  return out;
}

/** Follower count + name out of an Apify profile-scraper item, per platform. */
export function readProfile(platform: Platform, item: Record<string, unknown> | undefined): { followers: number | null; name: string | null } {
  const it = item ?? {};
  if (platform === "instagram") {
    const followers = typeof it.followersCount === "number" ? it.followersCount : typeof it.followers === "number" ? it.followers : null;
    const name = (it.fullName as string) || (it.username as string) || null;
    return { followers, name };
  }
  const meta = (it.authorMeta as Record<string, unknown>) ?? {};
  const followers = typeof meta.fans === "number" ? meta.fans : typeof it.fans === "number" ? (it.fans as number) : null;
  const name = (meta.nickName as string) || (meta.name as string) || null;
  return { followers, name };
}
