// Ambassador codes: made here, registered on the ALL IN booking site as creator
// tracking codes (mm-squad-trips/supabase/functions/ambassador-code) so bookings
// through an ambassador's link or code are credited to them.

const ALLIN_URL = Deno.env.get("ALLIN_SUPABASE_URL") ?? "https://bilhhkzcmicygufsdfxi.supabase.co";

const FILLER = /^(the|university|of|college|and|institute|school|for|at|in|uni)$/i;

/** "University of Exeter" -> EXETER, short name wins if it has letters: "UCL" -> UCL. */
export function uniPart(name?: string | null, short?: string | null): string {
  const s = (short ?? "").replace(/[^A-Za-z]/g, "");
  if (s) return s.toUpperCase().slice(0, 8);
  const words = (name ?? "").normalize("NFKD").replace(/['’]/g, "").split(/[^A-Za-z]+/).filter((w) => w && !FILLER.test(w));
  return (words[0] ?? "MM").toUpperCase().slice(0, 8);
}

/** "Maya Patel" at Exeter -> MAYAEXETER, then MAYAEXETER2, MAYAEXETER3 ... */
export function candidates(name: string, uniName?: string | null, uniShort?: string | null): string[] {
  const first = (name.normalize("NFKD").replace(/[^A-Za-z\s]/g, "").trim().split(/\s+/)[0] ?? "").toUpperCase().slice(0, 10) || "AMBASSADOR";
  const base = `${first}${uniPart(uniName, uniShort)}`;
  return [base, ...Array.from({ length: 18 }, (_, i) => `${base}${i + 2}`)];
}

export function cleanCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40);
}

export type RegisterResult = { code: string; status: "created" | "activated" | "deactivated" | "unchanged" | "conflict" | "failed"; error?: string };

export async function register(key: string, item: { code: string; active: boolean; ref: string; name?: string | null; email?: string | null }): Promise<RegisterResult> {
  const res = await fetch(`${ALLIN_URL}/functions/v1/ambassador-code`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-secret": key },
    body: JSON.stringify({ code: item.code, active: item.active, ref: item.ref, name: item.name ?? undefined, email: item.email ?? undefined }),
  });
  const body = (await res.json().catch(() => ({}))) as { results?: RegisterResult[]; error?: string };
  if (!res.ok) return { code: item.code, status: "failed", error: body.error ?? `booking site said ${res.status}` };
  return body.results?.[0] ?? { code: item.code, status: "failed", error: "no result from the booking site" };
}
