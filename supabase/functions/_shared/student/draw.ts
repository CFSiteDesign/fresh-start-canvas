// The prize draw. Every entry is a ticket: someone with 11 entries has eleven
// times the chance of someone with one. The draw is a snapshot of who was in
// the hat plus a random seed, so anyone can re-run it and get the same winner.

export type SnapshotRow = { id: string; name: string; entries: number };

/** A fresh random seed for a draw. */
export function newSeed() {
  return Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Deterministic random numbers from a seed string (SHA-256 into mulberry32). */
async function seededRandom(seed: string) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(seed)));
  let a = ((h[0] ?? 0) | ((h[1] ?? 0) << 8) | ((h[2] ?? 0) << 16) | ((h[3] ?? 0) << 24)) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function totalEntries(snapshot: SnapshotRow[]) {
  return snapshot.reduce((sum, r) => sum + r.entries, 0);
}

/**
 * Weighted pick: one random ticket number between 0 and the total, then walk
 * the running total until it lands. No duplicated rows, no shuffling.
 */
export async function pickWinner(snapshot: SnapshotRow[], seed: string): Promise<SnapshotRow | null> {
  const total = totalEntries(snapshot);
  if (total === 0) return null;
  const target = Math.floor((await seededRandom(seed))() * total);
  let running = 0;
  for (const row of snapshot) {
    running += row.entries;
    if (target < running) return row;
  }
  return snapshot[snapshot.length - 1] ?? null;
}
