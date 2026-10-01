// Apify runs for source-students. No Deno or Supabase imports, so it can be tested with a stand-in fetch.

export type Item = Record<string, unknown>;
export type Run = { items: Item[]; status: string };

const APIFY = "https://api.apify.com/v2";
const DONE = new Set(["SUCCEEDED", "FAILED", "TIMED-OUT", "ABORTED"]);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Runs an Apify actor for up to `timeoutSecs` and returns what it collected. A run that's cut off (its own
 *  timeout, or ours) still hands back the items it had, rather than nothing; one still going at our deadline is
 *  stopped so it doesn't keep costing. (run-sync-get-dataset-items throws everything away on a timeout.) */
export async function runApify(actor: string, token: string, input: unknown, timeoutSecs: number): Promise<Run> {
  const name = actor.split("~")[1] ?? actor;
  const deadline = Date.now() + timeoutSecs * 1000;
  const wait = () => Math.max(1, Math.min(60, Math.floor((deadline - Date.now()) / 1000)));
  const call = async (url: string, init: RequestInit = {}) => {
    const res = await fetch(url, { ...init, signal: AbortSignal.timeout((wait() + 15) * 1000) });
    if (!res.ok) throw new Error(`${name} HTTP ${res.status}: ${(await res.text().catch(() => "")).slice(0, 160)}`);
    return (await res.json()).data as { id: string; status: string; defaultDatasetId: string };
  };
  let run = await call(`${APIFY}/acts/${actor}/runs?token=${token}&timeout=${timeoutSecs}&waitForFinish=${wait()}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
  while (!DONE.has(run.status) && deadline - Date.now() > 2_000) {
    const asked = Date.now();
    run = await call(`${APIFY}/actor-runs/${run.id}?token=${token}&waitForFinish=${wait()}`);
    // Normally the wait happens at Apify's end; if an answer comes straight back, don't ask again straight away.
    if (!DONE.has(run.status) && Date.now() - asked < 1_000) await sleep(Math.min(2_000, Math.max(0, deadline - Date.now() - 2_000)));
  }
  if (!DONE.has(run.status)) await fetch(`${APIFY}/actor-runs/${run.id}/abort?token=${token}`, { method: "POST" }).catch(() => undefined);
  const res = await fetch(`${APIFY}/datasets/${run.defaultDatasetId}/items?token=${token}&clean=true&format=json`, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`${name} results HTTP ${res.status}`);
  const data = await res.json();
  return { items: Array.isArray(data) ? (data as Item[]) : [], status: DONE.has(run.status) ? run.status : "STOPPED" };
}

export const EMPTY: Run = { items: [], status: "SKIPPED" };


/** Seconds for an Apify run that has to be done by `until`, leaving a little room to read the result. */
export const secsUntil = (until: number, most: number) => Math.max(15, Math.min(most, Math.floor((until - Date.now()) / 1000) - 10));

/** What a run brought back, for the log: how it ended, how many items, and the fields of the first one. */
export const shape = ({ items, status }: Run) => `${status === "SUCCEEDED" ? "" : `${status.toLowerCase()}, kept `}${items.length} items${items[0] ? ` (fields: ${Object.keys(items[0]).slice(0, 12).join(", ")})` : ""}`;
