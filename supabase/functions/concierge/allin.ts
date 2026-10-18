// Live ALL IN trip data, read from the ALL IN site's own backend (mm-squad-trips).
// This is the source of truth for prices and departure dates; the Concierge never
// states one that did not come through here.
//
// The key below is the ALL IN site's publishable (anon) key: it ships in that
// site's public JS bundle and only reads what RLS exposes to anyone.

export const ALLIN_URL = Deno.env.get("ALLIN_SUPABASE_URL") ?? "https://bilhhkzcmicygufsdfxi.supabase.co";
export const ALLIN_KEY = Deno.env.get("ALLIN_PUBLISHABLE_KEY") ?? "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImJpbGhoa3pjbWljeWd1ZnNkZnhpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk2OTAwMDEsImV4cCI6MjA5NTI2NjAwMX0.PH5kchTYLyQdv7FN7P5x7uDUCvM0zLUtcWPEF0Y77JQ";

export type LiveDeparture = { date: string; price: number; strikethrough: number | null; spotsRemaining: number; bookable: boolean };
export type LiveTrip = { slug: string; name: string; days: number | null; route: string[]; defaultPrice: number; departures: LiveDeparture[] };

type TripsGetResponse = {
  trip?: {
    slug: string;
    name: string;
    days: number | null;
    stops: { name?: string; title?: string }[] | null;
    defaultPrice: number;
    departures: { date: string; price: number; strikethrough: number | null; spotsRemaining: number; bookable: boolean; isPrivate?: boolean }[];
  };
  error?: string;
};

const headers = { apikey: ALLIN_KEY, Authorization: `Bearer ${ALLIN_KEY}`, "content-type": "application/json" };

let cache: { at: number; trips: LiveTrip[] } | null = null;
const TTL_MS = 5 * 60 * 1000;

export async function listSlugs(): Promise<string[]> {
  const res = await fetch(`${ALLIN_URL}/rest/v1/trips?select=slug&active=eq.true&order=slug`, { headers });
  if (!res.ok) throw new Error(`ALL IN trips list failed: ${res.status}`);
  const rows = (await res.json()) as { slug: string }[];
  return rows.map((r) => r.slug);
}

export async function fetchTrip(slug: string): Promise<LiveTrip | null> {
  const res = await fetch(`${ALLIN_URL}/functions/v1/trips-get`, { method: "POST", headers, body: JSON.stringify({ slug }) });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`ALL IN trip ${slug} failed: ${res.status}`);
  const body = (await res.json()) as TripsGetResponse;
  const t = body.trip;
  if (!t) return null;
  return {
    slug: t.slug,
    name: t.name,
    days: t.days,
    route: (t.stops ?? []).map((s) => s.name ?? s.title ?? "").filter(Boolean),
    defaultPrice: Number(t.defaultPrice),
    departures: (t.departures ?? [])
      .filter((d) => !d.isPrivate)
      .map((d) => ({ date: d.date, price: Number(d.price), strikethrough: d.strikethrough == null ? null : Number(d.strikethrough), spotsRemaining: d.spotsRemaining, bookable: d.bookable })),
  };
}

export async function liveTrips(force = false): Promise<LiveTrip[]> {
  if (!force && cache && Date.now() - cache.at < TTL_MS) return cache.trips;
  const slugs = await listSlugs();
  const trips = (await Promise.all(slugs.map((s) => fetchTrip(s).catch(() => null)))).filter((t): t is LiveTrip => t !== null);
  cache = { at: Date.now(), trips };
  return trips;
}

export function bookable(t: LiveTrip, spots = 1): LiveDeparture[] {
  return t.departures.filter((d) => d.bookable && d.spotsRemaining >= spots);
}

/** The honest "from" price: the lowest price on any departure someone can book today. */
export function fromPrice(t: LiveTrip): number {
  const prices = bookable(t).map((d) => d.price);
  return prices.length ? Math.min(...prices) : t.defaultPrice;
}

export function pricesByMonth(t: LiveTrip): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of bookable(t)) {
    const m = d.date.slice(0, 7);
    out[m] = Math.min(out[m] ?? Infinity, d.price);
  }
  return out;
}

/** Departures for a window, nearest first. */
export function departuresBetween(t: LiveTrip, from: string, to: string, spots = 1): LiveDeparture[] {
  return bookable(t, spots).filter((d) => d.date >= from && d.date <= to);
}

/** The departure that best matches a wanted date: exact, else the nearest on either side within 45 days. */
export function matchDeparture(t: LiveTrip, wanted: string, spots = 1): { exact: LiveDeparture | null; after: LiveDeparture | null; before: LiveDeparture | null } {
  const list = bookable(t, spots);
  const exact = list.find((d) => d.date === wanted) ?? null;
  const w = Date.parse(wanted);
  const within = (d: LiveDeparture) => Math.abs(Date.parse(d.date) - w) <= 45 * 86400000;
  const after = list.find((d) => d.date > wanted && within(d)) ?? null;
  const before = [...list].reverse().find((d) => d.date < wanted && within(d)) ?? null;
  return { exact, after, before };
}

export type TripDetails = {
  slug: string;
  name: string;
  days: number | null;
  activity_count: number | null;
  stops: { name: string; nights: number | null; description: string | null; activities: string[] }[];
  testimonials: { name: string | null; age: number | null; quote: string }[];
};

let detailCache: { at: number; bySlug: Map<string, TripDetails> } | null = null;

/** What the trip page shows beyond prices: every stop with its nights, activities and blurb, and traveller quotes. */
export async function tripDetails(slug: string): Promise<TripDetails | null> {
  if (!detailCache || Date.now() - detailCache.at > TTL_MS) {
    const res = await fetch(`${ALLIN_URL}/rest/v1/trips?select=slug,name,days,activity_count,stops,testimonials&active=eq.true`, { headers });
    if (!res.ok) throw new Error(`ALL IN trip details failed: ${res.status}`);
    const rows = (await res.json()) as {
      slug: string;
      name: string;
      days: number | null;
      activity_count: number | null;
      stops: { name?: string; title?: string; nights?: number; description?: string; activities?: string[] }[] | null;
      testimonials: { name?: string; age?: number; quote?: string }[] | null;
    }[];
    detailCache = {
      at: Date.now(),
      bySlug: new Map(
        rows.map((r) => [
          r.slug,
          {
            slug: r.slug,
            name: r.name,
            days: r.days,
            activity_count: r.activity_count,
            stops: (r.stops ?? []).map((s) => ({ name: s.name ?? s.title ?? "", nights: s.nights ?? null, description: s.description ?? null, activities: s.activities ?? [] })).filter((s) => s.name),
            testimonials: (r.testimonials ?? []).filter((q) => q.quote).map((q) => ({ name: q.name ?? null, age: q.age ?? null, quote: q.quote! })),
          },
        ]),
      ),
    };
  }
  return detailCache.bySlug.get(slug) ?? null;
}
