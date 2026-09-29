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
