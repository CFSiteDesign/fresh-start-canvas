// The Concierge's travel guide: Ewan's Trip Builder data (scripts/build-guide.mjs), answered by topic.
// Hostels, tours, how to get between stops, seasons, entry rules, ALL IN routes, DIY routes and events.

import { GUIDE } from "./guide-data.ts";

type Place = (typeof GUIDE.places)[number];
type Leg = (typeof GUIDE.legs)[number];

/** Sold privately only: not listed, not recommended. */
const PRIVATE_SALE = new Set(["thailand"]);

export const TOPICS = ["place", "tours", "getting_around", "visas", "seasons", "all_in", "diy_routes", "events", "overview"] as const;
export type Topic = (typeof TOPICS)[number];
export type GuideInput = { topic?: string; place?: string; from?: string; to?: string; country?: string; passport?: string; month?: string; query?: string };

const norm = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, " ").trim();
// What people call places that aren't the hostel's own name.
const ALIASES: Record<string, string> = { bali: "uluwatu", canggu: "uluwatu", "gili t": "gili-trawangan", gili: "gili-trawangan", lombok: "kuta-lombok", "el nido": "nacpan-beach", bohol: "panglao", saigon: "saigon", "ho chi minh": "saigon", hcmc: "saigon", "nusa penida": "nusa-lembongan", "ha giang loop": "ha-giang", danang: "hoi-an", "da nang": "hoi-an" };

export function findPlace(name: string | undefined): Place | null {
  if (!name) return null;
  const q = norm(name);
  const alias = ALIASES[q] ?? Object.entries(ALIASES).find(([k]) => q.includes(k))?.[1];
  const byId = (id: string) => GUIDE.places.find((p) => p.id === id) ?? null;
  return (alias && byId(alias)) || GUIDE.places.find((p) => norm(p.name) === q || p.id === q.replace(/ /g, "-")) || GUIDE.places.find((p) => norm(p.name).includes(q) || q.includes(norm(p.name))) || null;
}

const legName = (id: string) => GUIDE.places.find((p) => p.id === id)?.name ?? id;
const showLeg = (l: Leg) => ({ ...l, from: legName(l.from), to: legName(l.to) });

/** Fastest way between two stops over the transport graph (places, hubs and airports), by door-to-door hours. */
function route(from: Place, to: Place) {
  const adj = new Map<string, { to: string; h: number; leg: Record<string, unknown> }[]>();
  const add = (a: string, b: string, h: number, leg: Record<string, unknown>) => {
    (adj.get(a) ?? adj.set(a, []).get(a)!).push({ to: b, h, leg });
    (adj.get(b) ?? adj.set(b, []).get(b)!).push({ to: a, h, leg });
  };
  for (const l of GUIDE.legs) add(l.from, l.to, l.hours_door_to_door, showLeg(l));
  for (const p of GUIDE.places) for (const a of p.airports) add(p.id, a.code, a.hours_to_get_there, { from: p.name, to: `${a.code} airport`, mode: "transfer", hours_door_to_door: a.hours_to_get_there, typical_price_usd: a.typical_price_usd });
  const dist = new Map<string, number>([[from.id, 0]]);
  const prev = new Map<string, { node: string; leg: Record<string, unknown> }>();
  const open = new Set<string>([from.id]);
  while (open.size) {
    const node = [...open].reduce((a, b) => ((dist.get(a) ?? Infinity) <= (dist.get(b) ?? Infinity) ? a : b));
    open.delete(node);
    if (node === to.id) break;
    for (const e of adj.get(node) ?? []) {
      const d = (dist.get(node) ?? Infinity) + e.h;
      if (d < (dist.get(e.to) ?? Infinity)) {
        dist.set(e.to, d);
        prev.set(e.to, { node, leg: e.leg });
        open.add(e.to);
      }
    }
  }
  if (!prev.has(to.id)) return null;
  const legs: Record<string, unknown>[] = [];
  for (let n: string = to.id; n !== from.id; n = prev.get(n)!.node) legs.unshift(prev.get(n)!.leg);
  return { total_hours_door_to_door: Math.round((dist.get(to.id) ?? 0) * 10) / 10, legs };
}

/** Only events still to come: a finished party is not something to send people to. */
function upcomingEvents(now = new Date()) {
  const today = now.toISOString().slice(0, 10);
  return GUIDE.events.filter((e) => e.date >= today);
}

export function guide(input: GuideInput) {
  const topic = (TOPICS as readonly string[]).includes(input.topic ?? "") ? (input.topic as Topic) : "overview";
  const base = { source: GUIDE.source, built: GUIDE.built, notes: GUIDE.notes };
  const place = findPlace(input.place);

  switch (topic) {
    case "place": {
      if (!place) return { ...base, error: `No Mad Monkey place called "${input.place ?? ""}". Places: ${GUIDE.places.map((p) => p.name).join(", ")}.` };
      const tours = GUIDE.activities[place.id as keyof typeof GUIDE.activities] ?? [];
      return {
        ...base,
        place,
        tours: [...tours].sort((a, b) => Number("highlight" in b) - Number("highlight" in a)).slice(0, 14),
        more_tours: Math.max(0, tours.length - 14),
        transport_from_here: GUIDE.legs.filter((l) => l.from === place.id || l.to === place.id).map(showLeg),
        events_here: upcomingEvents().filter((e) => (e.at as readonly string[]).includes(place.name)),
      };
    }
    case "tours": {
      const q = norm(input.query ?? "");
      if (place) {
        const all = GUIDE.activities[place.id as keyof typeof GUIDE.activities] ?? [];
        return { ...base, place: place.name, tours: q ? all.filter((a) => norm(`${a.name} ${a.kind}`).includes(q)) : all };
      }
      if (!q) return { ...base, error: "Name a place, or a kind of tour to search for (e.g. 'cooking class', 'Ha Giang')." };
      const hits = Object.entries(GUIDE.activities).flatMap(([id, list]) => list.filter((a) => norm(`${a.name} ${a.kind}`).includes(q)).map((a) => ({ place: legName(id), ...a })));
      return { ...base, query: input.query, tours: hits.slice(0, 25) };
    }
    case "getting_around": {
      const from = findPlace(input.from), to = findPlace(input.to);
      if (!from || !to) return { ...base, error: "Give two Mad Monkey places to travel between." };
      const direct = GUIDE.legs.filter((l) => (l.from === from.id && l.to === to.id) || (l.from === to.id && l.to === from.id)).map(showLeg);
      const pk = GUIDE.packages as Record<string, readonly unknown[]>;
      const packages = pk[`${from.id}|${to.id}`] ?? pk[`${to.id}|${from.id}`] ?? [];
      return { ...base, from: from.name, to: to.name, direct_options: direct, mad_monkey_packages: packages, ...(direct.length ? {} : { fastest_route: route(from, to) }), borders: GUIDE.borders };
    }
    case "visas": {
      const c = Object.keys(GUIDE.entry).find((k) => norm(k) === norm(input.country ?? "")) ?? (place ? place.country : null);
      if (!c) return { ...base, checked: GUIDE.entry_rules_checked, countries: GUIDE.countries, error: "Which country? Thailand, Laos, Vietnam, Cambodia, Indonesia or the Philippines." };
      const e = GUIDE.entry[c as keyof typeof GUIDE.entry] as { by_passport: Record<string, string | null> } & Record<string, unknown>;
      const pass = input.passport ? Object.entries(e.by_passport).find(([k]) => norm(k).includes(norm(input.passport!)) || norm(input.passport!).includes(norm(k))) : null;
      return { ...base, checked: GUIDE.entry_rules_checked, country: c, summary: GUIDE.countries[c as keyof typeof GUIDE.countries], ...e, ...(pass ? { for_their_passport: { [pass[0]]: pass[1] } } : {}) };
    }
    case "seasons": {
      const month = input.month ? input.month.slice(0, 3).replace(/^./, (m) => m.toUpperCase()) : null;
      const list = place ? [place] : GUIDE.places.filter((p) => !input.country || norm(p.country) === norm(input.country));
      return { ...base, scale: "prime time / fine / wet or rough", places: list.map((p) => ({ name: p.name, country: p.country, ...(month ? { [month]: (p.seasons as Record<string, string>)[month] } : { seasons: p.seasons }), ...("note" in p ? { note: p.note } : {}) })) };
    }
    case "all_in": {
      const q = norm(input.query ?? input.place ?? "");
      const t = q ? GUIDE.all_in.find((x) => norm(`${x.id} ${x.name} ${x.route}`).includes(q)) : null;
      // Private-sale trips only come up when someone asks for them by name, never in a list of what's on.
      return t
        ? { ...base, trip: t }
        : { ...base, trips: GUIDE.all_in.filter((x) => !PRIVATE_SALE.has(x.id)).map((x) => ({ id: x.id, name: x.name, route: x.route, days: x.days })) };
    }
    case "diy_routes": {
      const q = norm(input.query ?? "");
      const r = q ? GUIDE.diy_routes.filter((x) => norm(`${x.name} ${x.route} ${x.vibe}`).includes(q)) : GUIDE.diy_routes;
      return { ...base, routes: q && r.length ? r : GUIDE.diy_routes.map((x) => ({ name: x.name, route: x.route, pitch: x.pitch, minimum_days: x.minimum_days, ideal_days: x.ideal_days })) };
    }
    case "events":
      return { ...base, events: upcomingEvents() };
    default:
      return {
        ...base,
        places_by_country: Object.fromEntries([...new Set(GUIDE.places.map((p) => p.country))].map((c) => [c, GUIDE.places.filter((p) => p.country === c).map((p) => p.name)])),
        topics: TOPICS,
      };
  }
}
