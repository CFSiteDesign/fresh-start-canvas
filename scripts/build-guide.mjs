// Snapshots Ewan's Trip Builder (github.com/jj2ybpr4tn-blip/mad-monkey-trip-builder) into the
// Concierge's guide: every hostel, tour, transport leg, season, entry rule and ALL IN itinerary.
//
//   node scripts/build-guide.mjs [path/to/mad-monkey-trip-builder]
//
// Re-run after the Trip Builder's data changes, then push and redeploy the concierge function.
// Writes supabase/functions/concierge/guide-data.ts.

import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const dir = path.resolve(process.argv[2] ?? path.join(import.meta.dirname, "../../mad-monkey-trip-builder"));
const files = ["config.js", "data/places.js", "data/activities.js", "data/legs.js", "data/entry.js", "data/trips.js", "logic.js"];
const ctx = { window: {}, console };
ctx.self = ctx.window;
ctx.globalThis = ctx.window;
vm.createContext(ctx);
for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx, { filename: f });
const MM = ctx.window.MM;
if (!MM?.PLACES || !MM?.ACTS || !MM?.EDGES) throw new Error(`No Trip Builder data in ${dir}`);

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const SEASON = { 1: "wet / rough", 2: "fine", 3: "prime time" };
const placeName = (id) => MM.PLACES[id]?.n ?? id;
const country = (c) => MM.COUNTRIES[c]?.n ?? c;
const round = (n) => (n == null ? null : Math.round(n * 100) / 100);

function activity(a) {
  return {
    name: a.n,
    kind: { epic: "multi-day trip", day: "day tour", night: "night out" }[a.cat] ?? a.cat,
    runs: a.when || "every day",
    ...(a.multi ? { length: `${a.multi.d} days / ${a.multi.n} nights` } : {}),
    tour_price_usd: a.usd == null ? null : round(a.usd),
    price_status: a.usd == null ? "price on the day" : a.est ? "estimate, not confirmed: say it needs confirming" : "listed on madmonkeyhostels.com",
    ...(a.star ? { highlight: true } : {}),
    ...(a.note ? { note: a.note } : {}),
    ...(MM.actUrl(a) ? { book: MM.actUrl(a) } : {}),
  };
}

const places = Object.values(MM.PLACES).map((p) => ({
  id: p.id,
  name: p.n,
  country: country(p.c),
  mad_monkey_hostel: MM.isBeds ? !!MM.isBeds(p.id) : true,
  hook: p.hook ?? null,
  dorm_from_price_usd: round(p.bed),
  suggested_nights: p.sug ?? null,
  minimum_nights: p.min ?? null,
  airports: (p.ap ?? []).map(([code, h, u]) => ({ code, hours_to_get_there: h, typical_price_usd: u })),
  goes_well_with: (p.next ?? []).map(placeName),
  vibe: p.tags ?? [],
  seasons: Object.fromEntries((p.seas ?? "").split("").map((v, i) => [MONTHS[i], SEASON[v] ?? "fine"])),
  ...(p.note ? { note: p.note } : {}),
  dont_miss: MM.DONT_MISS?.[p.id] ? { activity: MM.ACTS[MM.DONT_MISS[p.id][0]]?.n ?? MM.DONT_MISS[p.id][0], why: MM.DONT_MISS[p.id][1] } : null,
  page: `https://madmonkeyhostels.com/destination/${p.id}`,
}));

const activities = Object.fromEntries(Object.keys(MM.PLACES).map((id) => [id, (MM.ACT_BY_PLACE[id] ?? []).map((aid) => activity(MM.ACTS[aid]))]));

const legs = MM.EDGES.map((e) => ({
  from: e.a,
  to: e.b,
  mode: e.m,
  hours_door_to_door: e.h,
  typical_price_usd: e.u,
  ...(e.ovn ? { overnight: true } : {}),
  ...(e.nights ? { nights_on_the_move: e.nights } : {}),
  ...(e.mm ? { sold_by_mad_monkey: `https://madmonkeyhostels.com/tours-events/${e.mm}` } : {}),
  ...(e.note ? { note: e.note } : {}),
}));
const packages = Object.fromEntries(
  Object.entries({ ...MM.LEG_PKGS, ...MM.TICKETS }).map(([k, list]) => [k, list.map((x) => ({ name: x.n, package_price_usd: x.usd, book: `https://madmonkeyhostels.com/tours-events/${x.slug}` }))]),
);

const entry = Object.fromEntries(
  Object.entries(MM.ENTRY).map(([c, e]) => [country(c), { official_link: e.link, official_name: e.cta, general: e.extra, by_passport: Object.fromEntries(MM.PASSPORTS.map((p) => [p.n, e.by?.[p.k] ?? null])) }]),
);

const stopOf = (s) => ({ place: placeName(s.p), nights: s.n, activities: (s.acts ?? []).map((id) => MM.ACTS[id]?.n ?? id) });
const allIn = MM.ALL_IN.map((t) => ({
  id: t.id,
  name: t.n,
  route: t.tag,
  days: t.days,
  max_group: t.max ?? 20,
  meals: t.meals ?? null,
  pitch: t.pitch ?? null,
  highlights: t.hl ?? [],
  // Hostel nights only: cruise, homestay, camp and sleeper-bus nights sit inside multi-day activities.
  hostel_nights: (t.stops ?? []).map(stopOf),
  ...(t.until ? { departures_listed_until: t.until } : {}),
}));
const specials = (MM.SPECIALS ?? []).map((s) => ({ name: s.n, route: s.tag, summary: s.kicker, days: s.days, dates: s.dates ?? null, pitch: s.pitch ?? null }));
const classics = (MM.CLASSICS ?? []).map((c) => ({ name: c.n, route: c.tag, pitch: c.pitch, vibe: c.tags, minimum_days: c.min, ideal_days: c.ideal, stops: (c.stops ?? []).map(stopOf) }));

const guide = {
  source: "Ewan's Mad Monkey Trip Builder data (hostels, tours and prices from madmonkeyhostels.com; transport fares and seasons are typical estimates and editorial judgement).",
  built: new Date().toISOString().slice(0, 10),
  entry_rules_checked: MM.ENTRY_CHECKED,
  notes: [
    "Whether an ALL IN trip is on sale, and its price and dates, come only from live_trips; the official itineraries in the facts win on what happens each day.",
    "ALL IN hostel_nights counts Mad Monkey hostel nights only. Nights on a cruise, in a homestay or camp, or on a sleeper bus are inside the multi-day activities, so the hostel nights add up to less than the trip length.",
    "Transport hours and fares are typical estimates: say 'around' and that the crew confirms live fares. Season ratings are Mad Monkey's judgement, not a forecast.",
    "Entry rules change often: always point to the official link and say to check it for their passport.",
  ],
  countries: Object.fromEntries(Object.values(MM.COUNTRIES).map((c) => [c.n, c.visa])),
  borders: Object.values(MM.BORDERS ?? {}).map((b) => b.note),
  events: (MM.EVENTS ?? []).map((e) => ({ date: e.date, name: e.n, at: e.at.map(placeName) })),
  places,
  activities,
  legs,
  packages,
  entry,
  all_in: allIn,
  specials,
  diy_routes: classics,
};

// A .ts module, not .json: the edge runtime bundles it without import attributes.
const out = path.join(import.meta.dirname, "../supabase/functions/concierge/guide-data.ts");
fs.writeFileSync(out, `// Generated by scripts/build-guide.mjs from the Trip Builder. Don't edit by hand: re-run the script.\n// deno-fmt-ignore-file\n// prettier-ignore\nexport const GUIDE = ${JSON.stringify(guide)} as const;\n`);
// The few dated hostel events, for the portal's "this month" hooks (small enough to ship in the app).
fs.writeFileSync(
  path.join(import.meta.dirname, "../src/lib/mm-events.ts"),
  `// Generated by scripts/build-guide.mjs from the Trip Builder. Don't edit by hand: re-run the script.\nexport const MM_EVENTS: { date: string; name: string; at: string[] }[] = ${JSON.stringify(guide.events)};\n`,
);
console.log(`${places.length} places, ${Object.values(activities).flat().length} activities, ${legs.length} legs, ${allIn.length} ALL IN trips, ${classics.length} DIY routes -> ${path.relative(process.cwd(), out)} (${Math.round(fs.statSync(out).size / 1024)} KB)`);
