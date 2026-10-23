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

type Item = Record<string, unknown>;
const str = (v: unknown) => (typeof v === "string" ? v : "");
const obj = (v: unknown) => (v && typeof v === "object" ? (v as Item) : {});

/** Every post in a scraper result: flat post items, and posts nested inside place results (`posts`). */
export function postsIn(items: Item[] | null | undefined): Item[] {
  const out: Item[] = [];
  for (const it of items ?? []) {
    if (!it || typeof it !== "object") continue;
    if (Array.isArray(it.posts)) for (const p of it.posts) if (p && typeof p === "object") out.push(p as Item);
    if (it.ownerUsername || it.shortCode || it.code) out.push(it);
  }
  return out;
}

/** Who wrote a post, whichever shape it came in: `ownerUsername` (post results) or `username` (posts nested in a place). */
const authorOf = (p: Item) => cleanHandle(str(p.ownerUsername) || str(p.username) || str(obj(p.owner).username) || str(obj(p.user).username));

/** Accounts that posted, most posts first. Works on flat posts and on place results with their posts nested inside. */
export function ownersFromPosts(items: Item[] | null | undefined, max: number): string[] {
  const counts = new Map<string, number>();
  for (const p of postsIn(items)) {
    const owner = authorOf(p);
    if (!valid(owner)) continue;
    counts.set(owner, (counts.get(owner) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([h]) => h);
}

/** Who the posts tag or mention (a society's posts name its committee and members), most often first. */
export function mentionedInPosts(items: Item[] | null | undefined, max: number, skip: string[] = []): string[] {
  const not = new Set(skip.map(cleanHandle));
  const counts = new Map<string, number>();
  const add = (h: string) => {
    const handle = cleanHandle(h);
    if (!valid(handle) || not.has(handle)) return;
    counts.set(handle, (counts.get(handle) ?? 0) + 1);
  };
  for (const p of postsIn(items)) {
    if (Array.isArray(p.mentions)) for (const m of p.mentions) add(str(m));
    if (Array.isArray(p.taggedUsers)) for (const t of p.taggedUsers) add(str(obj(t).username));
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, max).map(([h]) => h);
}

/** Location pages from a place search, when the scraper returned places without their posts. */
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

export type Profile = { followers: number | null; name: string | null; bio: string | null; private: boolean; business: boolean };

/** Follower counts and bios from a profile-scraper run, keyed by lower-case handle. */
export function indexProfiles(platform: Platform, items: Record<string, unknown>[] | null | undefined): Map<string, Profile> {
  const out = new Map<string, Profile>();
  for (const it of items ?? []) {
    const handle = platform === "instagram" ? String(it?.username ?? "") : String((it?.authorMeta as Record<string, unknown>)?.name ?? "");
    const key = cleanHandle(handle);
    if (!key || out.has(key)) continue;
    const meta = platform === "instagram" ? (it ?? {}) : obj(it?.authorMeta);
    out.set(key, {
      ...readProfile(platform, it),
      bio: (platform === "instagram" ? str(meta.biography) : str(meta.signature)) || null,
      private: platform === "instagram" ? meta.private === true : meta.privateAccount === true,
      business: meta.isBusinessAccount === true,
    });
  }
  return out;
}

export type TikTokAccount = Profile & { handle: string; caption: string | null };

/** TikTok accounts out of TikTok Scraper results (profile search or videos): one per handle, with what the
 *  results say about it. Video results add a caption, which helps tell a student from a stranger. */
export function tiktokAccounts(items: Item[] | null | undefined): TikTokAccount[] {
  const out = new Map<string, TikTokAccount>();
  for (const it of items ?? []) {
    const meta = obj(it?.authorMeta);
    const handle = cleanHandle(str(meta.name));
    if (!valid(handle)) continue;
    const followers = typeof meta.fans === "number" ? meta.fans : null;
    const had = out.get(handle);
    const caption = str(it.text).slice(0, 200) || null;
    if (had) {
      if (followers !== null && (had.followers ?? -1) < followers) had.followers = followers;
      had.caption ??= caption;
      continue;
    }
    out.set(handle, { handle, followers, name: str(meta.nickName) || null, bio: str(meta.signature) || null, private: meta.privateAccount === true, business: false, caption });
  }
  return [...out.values()];
}

// Search terms for a university -----------------------------------------------

/** "University of Oxford Brookes" -> "Oxford Brookes"; "Oxford Brookes University" -> "Oxford Brookes". */
export function coreName(name: string): string {
  const core = String(name || "")
    .replace(/^\s*(the\s+)?university\s+of\s+/i, "")
    .replace(/\s+university\s*$/i, "")
    .trim();
  return core || String(name || "").trim();
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

/** Seed entries split into handles or tags, whether they were typed with commas or spaces. */
export function splitWords(list: unknown): string[] {
  const out: string[] = [];
  for (const entry of Array.isArray(list) ? list : []) {
    for (const word of String(entry ?? "").split(/[\s,]+/)) {
      const h = cleanHandle(word.replace(/^#/, ""));
      if (valid(h) && !out.includes(h)) out.push(h);
    }
  }
  return out;
}

/** What to search for at a university: profile searches (its name), hashtags that are really about it
 *  (made from its name, plus any seed hashtag that names it or its city), and the seed accounts. */
export function uniSearch(uni: { name: string; short_name?: string | null; city?: string | null; country?: string | null; hashtags?: unknown; ig_handles?: unknown }) {
  const core = coreName(uni.name);
  const short = String(uni.short_name || "").trim() || core;
  // Americans say college, not uni.
  const word = countryCode(uni.country) === "US" ? "college" : "uni";
  const queries = [...new Set([core, `${short} ${word}`, `${short} student`].map((q) => q.trim()).filter(Boolean))].slice(0, 3);
  const names = [squash(core), squash(short), squash(String(uni.city || ""))].filter((k) => k.length >= 3);
  const made = [squash(core), `${squash(short)}${word}`, `${squash(core)}${word}`].filter((t) => t.length >= 4);
  const seeded = splitWords(uni.hashtags).map(squash).filter((t) => names.some((k) => t.includes(k)));
  // The team's own hashtags first: they know what students there actually use.
  const tags = [...new Set([...seeded, ...made])].filter((t) => /^[a-z0-9_]{2,40}$/.test(t)).slice(0, 4);
  return { core, short, queries, tags, seeds: splitWords(uni.ig_handles).slice(0, 6) };
}

/** Whether an Instagram Scraper result came from a hashtag page (a hashtag summary with its posts inside, or a
 *  post labelled by addParentData), rather than from a seed account's profile. */
export function fromHashtag(item: Item): boolean {
  if (item?.dataSource === "hashtag") return true;
  if (item?.dataSource === "profile") return false;
  if (/\/explore\/tags\//.test(str(item?.inputUrl) || str(item?.url))) return true;
  return typeof item?.postsCount === "number" && Array.isArray(item?.posts) && !item?.ownerUsername;
}

const COUNTRY: Record<string, string> = {
  "united kingdom": "GB", uk: "GB", "great britain": "GB", britain: "GB", england: "GB", scotland: "GB", wales: "GB", "northern ireland": "GB",
  ireland: "IE", australia: "AU", "new zealand": "NZ", "united states": "US", usa: "US", us: "US", canada: "CA",
  netherlands: "NL", germany: "DE", france: "FR", spain: "ES", italy: "IT", singapore: "SG", vietnam: "VN", thailand: "TH",
};

/** The TikTok Scraper's proxy country for a university's country (so TikTok search ranks for that country), if known. */
export const countryCode = (country: unknown): string | null => COUNTRY[String(country ?? "").trim().toLowerCase()] ?? null;

// Claude's read on each account ----------------------------------------------

export type Verdict = { keep: boolean; reason: string };

/** Claude's verdicts, keyed "platform:handle". Anything it didn't answer for is simply missing. */
export function parseVerdicts(text: string): Map<string, Verdict> {
  const out = new Map<string, Verdict>();
  const start = text.indexOf("[");
  const end = text.lastIndexOf("]");
  if (start === -1 || end <= start) return out;
  let raw: unknown;
  try {
    raw = JSON.parse(text.slice(start, end + 1));
  } catch {
    return out;
  }
  if (!Array.isArray(raw)) return out;
  for (const r of raw as Item[]) {
    const platform = r?.platform === "tiktok" ? "tiktok" : r?.platform === "instagram" ? "instagram" : null;
    const handle = cleanHandle(str(r?.handle));
    if (!platform || !valid(handle)) continue;
    out.set(`${platform}:${handle}`, { keep: r.keep === true, reason: str(r.reason).slice(0, 200) });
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

// Saving leads -----------------------------------------------------------------

export type Saved<T> = { saved: T[]; clashed: number; errors: string[] };

/**
 * Saves each lead on its own. Two searches running at once can find the same student, and whichever saves
 * second hits a unique clash (Postgres 23505) on that handle. It counts as already in the list, and the
 * rest of the run's leads are still saved.
 */
export async function saveEach<T>(rows: T[], insert: (row: T) => PromiseLike<{ error: { code?: string; message: string } | null }>): Promise<Saved<T>> {
  const results = await Promise.all(rows.map(async (row) => ({ row, error: (await insert(row)).error })));
  const out: Saved<T> = { saved: [], clashed: 0, errors: [] };
  for (const { row, error } of results) {
    if (!error) out.saved.push(row);
    else if (error.code === "23505") out.clashed++;
    else out.errors.push(error.message);
  }
  return out;
}
