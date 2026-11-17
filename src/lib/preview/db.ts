// The made-up database behind the design preview (mode.ts). Dev only. It answers everything that goes through `db`
// with example rows (Maya at Exeter, a Cambodia trip, a few dozen sign-ups) and drops writes. Code that talks to the
// Supabase client directly isn't covered, which is why the preview won't start in a browser signed in for real.
// No real student is in here.

// From the top of the hour, so example sign-ups keep the same times across reloads.
const now = Math.floor(Date.now() / 3600e3) * 3600e3;
const ago = (h: number) => new Date(now - h * 3600e3).toISOString();
const day = (d: number) => new Date(now - d * 86_400_000).toLocaleDateString("en-CA");

const EXETER = {
  id: "uni-exeter",
  name: "University of Exeter",
  short_name: "Exeter",
  slug: "exeter",
  country: "United Kingdom",
  giveaway_live: true,
  giveaway_opened_at: ago(60),
  trip_ambassador_id: "adv-preview",
  destination: "Cambodia",
  departure_date: "2027-06-17",
};

const NAMES = [
  ["Olivia", "liv.travels"],
  ["Jack", "jackmcd_"],
  ["Amelia", null],
  ["Harry", "harrylfc"],
  ["Isla", "isla.rose"],
  ["Noah", "noahw"],
  ["Freya", "freyaxx"],
  ["Leo", "leo.on.tour"],
  ["Mia", "mia_b"],
  ["Oscar", null],
  ["Grace", "grace.e"],
  ["Alfie", "alfie_k"],
  ["Ella", "ellajade"],
  ["George", "georgep"],
  ["Poppy", "poppy.m"],
  ["Charlie", "charlie.r"],
  ["Sophie", null],
  ["Theo", "theo.h"],
  ["Lily", "lily.ex"],
  ["Archie", "archie__"],
] as const;
const SOURCES = ["story", "bio", "library", "friend", "su", "story", "halls", null];

const RECENT = NAMES.map(([name, ig], i) => ({
  name,
  instagram: ig,
  at: ago(i * 7 + 1.5),
  source: SOURCES[i % SOURCES.length],
  booked: i === 4 || i === 11,
}));

const FIXTURES: Record<string, unknown[]> = {
  universities: [EXETER],
  advisors: [
    {
      id: "adv-preview",
      name: "Maya Patel",
      university_id: "uni-exeter",
      universities: EXETER,
      commission_share: 0.7,
      creator_code: "MAYAEXETER",
      code_status: "live",
      status: "active",
    },
  ],
  leads: [
    {
      id: "pl-1",
      kind: "lead",
      status: "new",
      name: "Jess",
      interested_in: "Cambodia",
      travel_window: "June, after exams",
      group_size: "4",
      notes: "Going with three flatmates.",
      created_at: ago(5),
      university: "University of Exeter",
      advisor_id: "adv-preview",
      advisors: { name: "Maya Patel" },
    },
    {
      id: "pl-2",
      kind: "lead",
      status: "contacted",
      name: "Priya",
      interested_in: "Cambodia",
      group_size: "9",
      notes: "Rugby club group.",
      created_at: ago(40),
      university: "University of Exeter",
      advisor_id: "adv-preview",
      advisors: { name: "Maya Patel" },
    },
  ],
  ambassador_posts: [
    { posted_on: day(1), item: "today" },
    { posted_on: day(2), item: "today" },
  ],
  trip_commissions: [
    { amount_usd: 35, status: "earned" },
    { amount_usd: 35, status: "earned" },
    { amount_usd: 35, status: "pending" },
  ],
  marketing_pushes: [],
  content_trends: [],
  concierge_threads: [],
  concierge_messages: [],
  concierge_facts: [],
  ambassador_question_threads: [],
  ambassador_question_messages: [],
  profiles: [],
};

const RPC: Record<string, unknown> = {
  ambassador_giveaway: {
    total: 34,
    week: 9,
    mates: 6,
    booked: 3,
    sources: [
      { source: "story", n: 12 },
      { source: "bio", n: 8 },
      { source: "library", n: 6 },
      { source: "friend", n: 6 },
      { source: null, n: 2 },
    ],
    leaders: [
      { name: "Isla", mates: 3 },
      { name: "Harry", mates: 2 },
      { name: "Grace", mates: 1 },
    ],
    recent: RECENT,
  },
  ambassador_league: [
    {
      name: null,
      uni: null,
      mine: false,
      signups_month: 61,
      signups_total: 240,
      mates: 33,
      deposits: 1,
      score: 71,
    },
    {
      name: "Maya Patel",
      uni: "Exeter",
      mine: true,
      signups_month: 31,
      signups_total: 34,
      mates: 6,
      deposits: 3,
      score: 61,
    },
    {
      name: null,
      uni: null,
      mine: false,
      signups_month: 22,
      signups_total: 22,
      mates: 2,
      deposits: 0,
      score: 22,
    },
    {
      name: null,
      uni: null,
      mine: false,
      signups_month: 9,
      signups_total: 9,
      mates: 0,
      deposits: 0,
      score: 9,
    },
    {
      name: null,
      uni: null,
      mine: false,
      signups_month: 3,
      signups_total: 3,
      mates: 0,
      deposits: 0,
      score: 3,
    },
    {
      name: null,
      uni: null,
      mine: false,
      signups_month: 0,
      signups_total: 0,
      mates: 0,
      deposits: 0,
      score: 0,
    },
  ],
  ambassador_commissions: [
    {
      id: "c1",
      amount_usd: 35,
      status: "earned",
      earned_at: ago(200),
      paid_at: null,
      paid_pence: 9000,
      price_pence: 36500,
    },
    {
      id: "c2",
      amount_usd: 35,
      status: "earned",
      earned_at: ago(120),
      paid_at: null,
      paid_pence: 5000,
      price_pence: 36500,
    },
    {
      id: "c3",
      amount_usd: 35,
      status: "pending",
      earned_at: ago(20),
      paid_at: null,
      paid_pence: 5000,
      price_pence: 36500,
    },
  ],
  ambassador_sign_ins: [],
  touch_portal_visit: null,
  mark_tour_seen: null,
};

type Row = Record<string, unknown>;

/** A query that reads like supabase-js: chain filters, then await it. Filters on columns a row doesn't have are ignored. */
function query(table: string) {
  let rows: Row[] = JSON.parse(JSON.stringify(FIXTURES[table] ?? [])) as Row[];
  let one: "single" | "maybe" | null = null;
  let write = false;
  const keep = (fn: (r: Row) => boolean) => {
    rows = rows.filter(fn);
    return api;
  };
  const has = (r: Row, c: string) => Object.prototype.hasOwnProperty.call(r, c);
  const api: Record<string, unknown> & PromiseLike<{ data: unknown; error: null; count: number }> =
    {
      select: () => api,
      eq: (c: string, v: unknown) => keep((r) => !has(r, c) || r[c] === v),
      neq: (c: string, v: unknown) => keep((r) => !has(r, c) || r[c] !== v),
      gt: () => api,
      gte: () => api,
      lt: () => api,
      lte: () => api,
      in: (c: string, v: unknown[]) => keep((r) => !has(r, c) || v.includes(r[c])),
      is: () => api,
      not: () => api,
      or: () => api,
      ilike: () => api,
      like: () => api,
      contains: () => api,
      filter: () => api,
      match: () => api,
      order: (c: string, o?: { ascending?: boolean }) => {
        rows.sort(
          (a, b) =>
            (String(a[c] ?? "") < String(b[c] ?? "") ? -1 : 1) * (o?.ascending === false ? -1 : 1),
        );
        return api;
      },
      limit: (n: number) => {
        rows = rows.slice(0, n);
        return api;
      },
      range: (a: number, b: number) => {
        rows = rows.slice(a, b + 1);
        return api;
      },
      single: () => {
        one = "single";
        return api;
      },
      maybeSingle: () => {
        one = "maybe";
        return api;
      },
      insert: () => {
        write = true;
        return api;
      },
      update: () => {
        write = true;
        return api;
      },
      upsert: () => {
        write = true;
        return api;
      },
      delete: () => {
        write = true;
        return api;
      },
      then: (resolve, reject) => {
        const data = write ? null : one ? (rows[0] ?? null) : rows;
        return Promise.resolve({ data, error: null, count: rows.length }).then(resolve, reject);
      },
    };
  return api;
}

const channel = () => {
  const ch: Record<string, unknown> = {};
  ch["on"] = () => ch;
  ch["subscribe"] = () => ch;
  ch["unsubscribe"] = () => Promise.resolve("ok");
  return ch;
};

/** Stands in for the Supabase client in the design preview. */
export const previewDb = {
  from: (table: string) => query(table),
  rpc: (name: string) =>
    Promise.resolve({ data: JSON.parse(JSON.stringify(RPC[name] ?? null)), error: null }),
  channel,
  removeChannel: () => Promise.resolve("ok"),
  functions: {
    invoke: () => Promise.resolve({ data: null, error: { message: "Not in the preview" } }),
  },
  storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: p } }) }) },
};

/** The Concierge's answers in the preview: the trips list, nothing else. */
export function previewConcierge(body: Record<string, unknown>) {
  if (body["action"] === "trips")
    return {
      trips: [
        {
          slug: "cambodia",
          label: "ALL IN Cambodia",
          route: ["Siem Reap", "Phnom Penh", "Kampot", "Koh Rong", "Koh Sdach"],
          days: 14,
          from_price: 600,
          bookable_departures: 6,
        },
        {
          slug: "indonesia",
          label: "ALL IN Indonesia",
          route: ["Bali", "Nusa Penida", "Lombok", "Gili T"],
          days: 14,
          from_price: 650,
          bookable_departures: 6,
        },
      ],
    };
  return { error: "Not in the preview" };
}

export const PREVIEW_SESSION_USER = {
  id: "preview-user",
  email: "maya@preview.local",
  user_metadata: { name: "Maya Patel" },
  app_metadata: {},
  aud: "authenticated",
  created_at: ago(400),
};
