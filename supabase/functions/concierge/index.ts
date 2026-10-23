// The Mad Monkey Concierge, hosted. Ewan's v4.2 brain with live ALL IN data,
// editable facts, saved leads and a logged conversation per ambassador.
//
// POST { action: "chat", thread_id?, message, mode? }   -> the Concierge replies
// POST { action: "trips" }                               -> live trips + facts, for the link builder
// POST { action: "link", slug, date, spots }             -> a checked booking link, no model involved
// POST { action: "conclude", thread_id }                 -> closes a chat
//
// Mode is set by who is signed in: team members get Direct mode (and can test
// Ambassador mode), ambassadors always get Ambassador mode.

import Anthropic from "npm:@anthropic-ai/sdk@0.71.0";
import { createClient } from "npm:@supabase/supabase-js@2";

import { bookable, departuresBetween, fromPrice, liveTrips, matchDeparture, pricesByMonth, tripDetails, type LiveTrip } from "./allin.ts";
import { bookingLink } from "./links.ts";
import { buildSystem, type Fact, type TripFact, type Who } from "./prompt.ts";
import { SupabaseStudentStore } from "../_shared/student/supabase-store.ts";
import { guide, TOPICS } from "./guide.ts";
import { findUni, uniView } from "./uni.ts";
import { addEvidence, check, evidenceFrom, redact, type Evidence, type Violation } from "./verify.ts";

const MODEL = "claude-opus-5-5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

type Json = Record<string, unknown>;

type Ctx = {
  userId: string;
  role: "team" | "ambassador";
  who: Who;
  advisor: { id: string; name: string; creator_code: string | null; university: string | null; university_id: string | null } | null;
  settings: Record<string, unknown>;
  facts: Fact[];
  trips: TripFact[];
  threadId: string | null;
};

// Context -------------------------------------------------------------------

async function loadSettings(): Promise<Record<string, unknown>> {
  const { data } = await supabase.from("settings").select("key, value");
  return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
}

async function loadFacts(): Promise<{ facts: Fact[]; trips: TripFact[] }> {
  const [{ data: facts }, { data: trips }] = await Promise.all([
    supabase.from("concierge_facts").select("key, label, body").order("sort"),
    supabase.from("concierge_trips").select("*").eq("active", true).order("sort"),
  ]);
  return { facts: (facts ?? []) as Fact[], trips: (trips ?? []) as TripFact[] };
}

async function loadAdvisor(advisorId: string | null) {
  if (!advisorId) return null;
  const { data } = await supabase.from("advisors").select("id, name, status, creator_code, code_status, university_id, universities!advisors_university_id_fkey(name)").eq("id", advisorId).maybeSingle();
  // An ambassador whose place has ended keeps a valid session for up to an hour: they don't keep the Concierge.
  if (!data || data.status === "ended") return null;
  const uni = (data as unknown as { universities: { name: string } | null }).universities;
  // Only a code that's live on the booking site goes on links; anything else would fail at checkout.
  const code = data.code_status === "live" ? ((data.creator_code as string | null) ?? null) : null;
  return { id: data.id as string, name: data.name as string, creator_code: code, university: uni?.name ?? null, university_id: (data.university_id as string | null) ?? null };
}

// A pasted chat is a few thousand characters at most. Anything bigger is a mistake, and an expensive one.
const MAX_MESSAGE = 12000;
// A busy ambassador sends a message every minute or two. 30 in ten minutes is a script or a stuck button.
const RATE = { messages: 30, minutes: 10 };

async function tooBusy(userId: string): Promise<boolean> {
  const since = new Date(Date.now() - RATE.minutes * 60_000).toISOString();
  const { count } = await supabase
    .from("concierge_messages")
    .select("id, concierge_threads!inner(user_id)", { count: "exact", head: true })
    .eq("concierge_threads.user_id", userId)
    .eq("role", "user")
    .gte("created_at", since);
  return (count ?? 0) >= RATE.messages;
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

// Tools ---------------------------------------------------------------------

// trip_details (allin.ts) is off: the ALL IN site's stops and quotes are still draft content (placeholder
// photos, a Vietnam route without Hoi An), so the official itineraries live in Ewan's facts instead.

// Mad Monkey's own websites only. Claude reads them on Anthropic's side (the sites sit behind a bot check
// a server fetch can't pass). What they say is for descriptions and policies, not prices or dates: those
// still have to come from the live tools, and the honesty check doesn't take a price from a web page.
const SITE_DOMAINS = ["madmonkeyhostels.com"];

const TOOLS = [
  {
    name: "live_trips",
    description: "Every ALL IN trip with its live route, 'from' price (lowest bookable price today), lowest price per month and number of bookable departures, merged with Ewan's facts. Tease-only trips come back without prices or dates. Call this before naming any price.",
    input_schema: { type: "object", properties: {} },
  },
  {
    name: "trip_departures",
    description: "Bookable departures for one live trip between two dates (YYYY-MM-DD), with price and spots left. Refuses tease-only trips.",
    input_schema: { type: "object", properties: { slug: { type: "string" }, from: { type: "string" }, to: { type: "string" }, spots: { type: "integer" } }, required: ["slug"] },
  },
  {
    name: "booking_link",
    description: "Build a checkout link for a live trip that pre-fills the date and spots and credits the ambassador. Checks the date against real departures; if it is not a departure, returns the nearest ones instead so you can offer those. Refuses tease-only trips.",
    input_schema: { type: "object", properties: { slug: { type: "string" }, date: { type: "string", description: "YYYY-MM-DD" }, spots: { type: "integer" }, first_name: { type: "string" } }, required: ["slug", "date"] },
  },
  {
    name: "save_lead",
    description: "Save a HANDOFF TO EWAN lead card. Only include contact if the student has shared it and is happy to be contacted, and set contact_consent to true in that case.",
    input_schema: {
      type: "object",
      properties: {
        name: { type: "string" }, university: { type: "string" }, contact: { type: "string" }, contact_consent: { type: "boolean" },
        interested_in: { type: "string" }, travel_window: { type: "string" }, group_size: { type: "string" }, budget: { type: "string" }, notes: { type: "string" }, booking_link: { type: "string" },
      },
      required: ["interested_in"],
    },
  },
  {
    name: "escalate",
    description: "Send a SEND THIS TO EWAN question straight to Ewan's list.",
    input_schema: { type: "object", properties: { question: { type: "string" }, context: { type: "string" }, told_them: { type: "string" } }, required: ["question"] },
  },
  {
    name: "uni_trip",
    description: "The ambassador's own university: its end-of-year uni trip (destination, route, dates, price in GBP, deposit, weekly and monthly plans, spots left, the mates ladder, the day-by-day plan, what's included) and its giveaway (link, prizes, next draw dates, how entries work). Live from the student sites. Call it for any question about their uni's trip or giveaway. If it says the trip isn't live, the uni trip is TBC. Leave university blank for a signed-in ambassador; pass the uni's name otherwise.",
    input_schema: { type: "object", properties: { university: { type: "string" } } },
  },
  {
    name: "travel_guide",
    description: "Mad Monkey's own travel guide (Ewan's Trip Builder data): every Mad Monkey hostel with its dorm 'from' price, vibe, suggested nights, airports and month-by-month seasons; every tour and night out at each hostel with its listed price, days it runs and booking link; how to get between stops (bus, boat, train, flight: typical hours and fares) and Mad Monkey transport packages; entry and visa rules by country and passport with the official link; ALL IN routes with hostel nights and activities; recommended DIY routes; upcoming events. Topics: place (needs place), tours (place and/or query), getting_around (from, to), visas (country, optional passport), seasons (place or country, optional month), all_in (query), diy_routes (optional query), events, overview.",
    input_schema: {
      type: "object",
      properties: {
        topic: { type: "string", enum: [...TOPICS] },
        place: { type: "string", description: "A Mad Monkey place, e.g. Hanoi, Pai, Koh Rong, Bali, Gili T" },
        from: { type: "string" },
        to: { type: "string" },
        country: { type: "string" },
        passport: { type: "string", description: "UK, USA, Australia, Canada, EU / Ireland or Other" },
        month: { type: "string", description: "e.g. December" },
        query: { type: "string", description: "Search words: a tour, a trip or a route" },
      },
      required: ["topic"],
    },
  },
  {
    type: "web_search_20260209",
    name: "web_search",
    max_uses: 3,
    allowed_domains: SITE_DOMAINS,
  },
  {
    type: "web_fetch_20260209",
    name: "web_fetch",
    max_uses: 3,
    allowed_domains: SITE_DOMAINS,
    max_content_tokens: 12000,
  },
] as unknown as Anthropic.Tool[];

function tripView(live: LiveTrip | undefined, fact: TripFact | undefined, ctx: Ctx) {
  const base = String(ctx.settings.trip_page_base_url ?? "https://madmonkeyhostels.com/all-in-trips").replace(/\/$/, "");
  const label = fact?.label ?? live?.name ?? "";
  const route = live?.route.length ? live.route : fact?.route_note ? fact.route_note.split(/\s*→\s*/) : [];
  if (fact?.tease_only || !live) {
    return { slug: fact?.slug ?? live?.slug, label, route, days: live?.days ?? null, tease_only: true, note: fact?.tease_note ?? "Not confirmed. Never quote a price or date; tease, offer a stay, hand to Ewan." };
  }
  const months = Object.fromEntries(Object.entries(pricesByMonth(live)).slice(0, 12));
  // Marked on the trip's notes in the desk (Facts). Sold privately: never advertised, never recommended unprompted.
  const privateOnly = /PRIVATE SALE ONLY/i.test(fact?.notes ?? "");
  const open = bookable(live).length;
  return {
    ...(privateOnly ? { private_sale_only: true, private_note: "Sold in private chats only. Don't recommend it, list it as an option or put it in any caption, post or story. Only discuss it with someone who asks." } : {}),
    slug: live.slug,
    label,
    route,
    days: live.days,
    // A "from" price needs a departure someone can book. With none open, there's no honest price to quote.
    from_price: open ? fromPrice(live) : null,
    ...(open ? {} : { no_departures_note: "No departures can be booked right now. Don't quote a price or a date: say new dates are coming, collect interest and hand to Ewan." }),
    price_by_month: months,
    bookable_departures: open,
    trip_page: `${base}/${live.slug}`,
    ...(fact ? {} : { note: "Live on the site but Ewan hasn't written facts for it yet: describe only what this tool returns." }),
  };
}

async function runTool(name: string, input: Json, ctx: Ctx): Promise<unknown> {
  const factBySlug = new Map(ctx.trips.map((t) => [t.slug, t]));
  switch (name) {
    case "live_trips": {
      const live = await liveTrips();
      const liveBySlug = new Map(live.map((t) => [t.slug, t]));
      const slugs = [...new Set([...ctx.trips.map((t) => t.slug), ...live.map((t) => t.slug)])];
      return slugs.map((s) => tripView(liveBySlug.get(s), factBySlug.get(s), ctx));
    }
    case "trip_departures": {
      const slug = String(input.slug);
      if (factBySlug.get(slug)?.tease_only) return { error: "Tease-only trip: no prices or dates. Tease it, offer a stay, hand to Ewan." };
      const t = (await liveTrips()).find((x) => x.slug === slug);
      if (!t) return { error: "No live trip with that slug." };
      const today = new Date().toISOString().slice(0, 10);
      const from = String(input.from ?? today);
      const to = String(input.to ?? new Date(Date.now() + 120 * 86400000).toISOString().slice(0, 10));
      const deps = departuresBetween(t, from, to, Number(input.spots) || 1).slice(0, 12);
      return { slug, departures: deps.map((d) => ({ date: d.date, price: d.price, spots_remaining: d.spotsRemaining })) };
    }
    case "booking_link": {
      const slug = String(input.slug);
      if (factBySlug.get(slug)?.tease_only) return { error: "Tease-only trip: no booking link. Tease it, offer a stay, hand to Ewan." };
      const t = (await liveTrips()).find((x) => x.slug === slug);
      if (!t) return { error: "No live trip with that slug." };
      const spots = Math.max(1, Number(input.spots) || 1);
      const date = String(input.date ?? "").slice(0, 10);
      const m = matchDeparture(t, date, spots);
      if (!m.exact) {
        return {
          exact: false,
          message: `No departure with ${spots} spot(s) on ${date}. Offer one of these instead and call booking_link again with the chosen date.`,
          nearest: [m.before, m.after].filter(Boolean).map((d) => ({ date: d!.date, price: d!.price, spots_remaining: d!.spotsRemaining })),
        };
      }
      const url = bookingLink({
        base: String(ctx.settings.booking_base_url ?? "https://madmonkeyhostels.com/all-in-trips/checkout"),
        slug,
        date,
        spots,
        advisorName: ctx.advisor ? firstName(ctx.advisor.name) : null,
        creatorCode: ctx.advisor?.creator_code ?? null,
        aaRef: String(ctx.settings.booking_aa_ref ?? "") || null,
        university: ctx.advisor?.university ?? null,
        medium: ctx.who.mode === "ambassador" ? "ambassador" : "direct",
        firstName: typeof input.first_name === "string" ? input.first_name : null,
      });
      return { exact: true, url, departure: { date: m.exact.date, price: m.exact.price, spots_remaining: m.exact.spotsRemaining }, note: "A link is not a held spot. The $99 deposit at checkout holds it." };
    }
    case "save_lead": {
      const consent = input.contact_consent === true;
      const { data, error } = await supabase.from("leads").insert({
        kind: "lead",
        user_id: ctx.userId,
        advisor_id: ctx.advisor?.id ?? null,
        thread_id: ctx.threadId,
        university: (input.university as string) || ctx.advisor?.university || null,
        name: (input.name as string) ?? null,
        contact: consent ? ((input.contact as string) ?? null) : null,
        contact_consent: consent,
        interested_in: (input.interested_in as string) ?? null,
        travel_window: (input.travel_window as string) ?? null,
        group_size: (input.group_size as string) ?? null,
        budget: (input.budget as string) ?? null,
        notes: (input.notes as string) ?? null,
        booking_link: (input.booking_link as string) ?? null,
      }).select("id").single();
      return error ? { error: error.message } : { saved: true, id: data.id };
    }
    case "trip_details": {
      const slug = String(input.slug ?? "");
      if (factBySlug.get(slug)?.tease_only) return { error: "Tease-only trip: describe only what the facts say, offer a stay, hand to Ewan." };
      const d = await tripDetails(slug);
      return d ?? { error: "No live trip with that slug. Call live_trips for the slugs." };
    }
    case "travel_guide":
      return guide(input as Record<string, string>);
    case "uni_trip": {
      const uni = ctx.advisor?.university_id
        ? await findUni(supabase, { id: ctx.advisor.university_id })
        : await findUni(supabase, { name: (input.university as string) || ctx.who.university });
      if (!uni) return { error: "Which university? Ask the ambassador, or hand to Ewan." };
      const site = String(ctx.settings.student_site_base_url ?? "https://all-in-concierge.lovable.app");
      return await uniView(new SupabaseStudentStore(supabase), uni, site, ctx.who.mode === "ambassador");
    }
    case "escalate": {
      const { data, error } = await supabase.from("leads").insert({
        kind: "escalation",
        user_id: ctx.userId,
        advisor_id: ctx.advisor?.id ?? null,
        thread_id: ctx.threadId,
        university: ctx.advisor?.university ?? null,
        question: String(input.question),
        notes: (input.context as string) ?? null,
        told_them: (input.told_them as string) ?? null,
      }).select("id").single();
      return error ? { error: error.message } : { sent_to_ewan: true, id: data.id };
    }
  }
  return { error: `unknown tool ${name}` };
}

// The loop ------------------------------------------------------------------

type Turn = { text: string; tools: { name: string; input: Json; output: unknown }[]; violations: Violation[]; retried: boolean };

async function converse(system: string, history: Anthropic.MessageParam[], ctx: Ctx, ev: Evidence): Promise<Turn> {
  const convo = [...history];
  const tools: Turn["tools"] = [];
  let retried = false;

  for (let step = 0; step < 14; step++) {
    const resp = await anthropic.messages.create({
      model: MODEL,
      // Opus 5.5 always thinks (thinking can't be disabled, a 400 since 1 Oct 2026); low effort keeps replies quick.
      // The allowance covers the thinking as well as the reply.
      max_tokens: 8000,
      system: [{ type: "text", text: system, cache_control: { type: "ephemeral" } }],
      tools: TOOLS,
      messages: convo,
      output_config: { effort: "low" },
    } as unknown as Anthropic.MessageCreateParamsNonStreaming);
    convo.push({ role: "assistant", content: resp.content });
    // Website reads run on Anthropic's side; note them for the transcript.
    for (const block of resp.content as { type: string; name?: string; input?: Json }[]) {
      if (block.type === "server_tool_use") tools.push({ name: block.name ?? "web", input: block.input ?? {}, output: null });
    }

    // A long website read can pause the turn: send it straight back to carry on.
    if ((resp.stop_reason as string) === "pause_turn") continue;

    // Claude's safety check declined the message: say so plainly instead of a blank reply.
    if ((resp.stop_reason as string) === "refusal") {
      return { text: "I can't help with that one. If it's a genuine question, send it to Ewan with Ask Ewan and he'll come back to you.", tools, violations: [], retried };
    }

    if (resp.stop_reason === "tool_use") {
      const results: Anthropic.ToolResultBlockParam[] = [];
      for (const block of resp.content) {
        if (block.type !== "tool_use") continue;
        let out: unknown;
        try {
          out = await runTool(block.name, block.input as Json, ctx);
        } catch (e) {
          out = { error: String(e) };
        }
        const s = JSON.stringify(out);
        addEvidence(ev, s);
        tools.push({ name: block.name, input: block.input as Json, output: out });
        results.push({ type: "tool_result", tool_use_id: block.id, content: s.slice(0, 30000) });
      }
      convo.push({ role: "user", content: results });
      continue;
    }

    // A reply can end on a header with nothing under it ("#### "): drop it so the page doesn't show an empty box.
    const text = resp.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.TextBlock).text).join("").trim().replace(/(?:\n\s*#{2,4}\s*)+$/, "").trim();
    const violations = check(text, ev);
    if (violations.length && !retried) {
      retried = true;
      convo.push({
        role: "user",
        content: `Honesty check: your reply states ${violations.map((v) => `"${v.text}"`).join(", ")}, which no fact or tool result in this conversation confirms. Rewrite the whole reply in the same format using only prices and dates from the facts or your tools (call them if you need to), or say it needs confirming and route it to Ewan. Do not mention this check.`,
      });
      continue;
    }
    return { text: violations.length ? redact(text, violations) : text, tools, violations, retried };
  }
  return { text: "That took too many steps. Try asking again in one message.", tools, violations: [], retried };
}

// Handler -------------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: userData } = await supabase.auth.getUser(token);
    const userId = userData?.user?.id;
    if (!userId) return json({ error: "Sign in first." }, 401);

    const { data: profile } = await supabase.from("profiles").select("role, advisor_id").eq("user_id", userId).maybeSingle();
    // No profile means no role: never fall back to team (Direct mode reads every chat).
    if (profile?.role !== "team" && profile?.role !== "ambassador") return json({ error: "Your login isn't set up for the Concierge. Ask Ewan." }, 403);
    const role = profile.role as Ctx["role"];
    const body = (await req.json()) as Json;
    const action = String(body.action ?? "chat");

    const [settings, { facts, trips }] = await Promise.all([loadSettings(), loadFacts()]);
    const advisor = await loadAdvisor(role === "ambassador" ? (profile?.advisor_id as string | null) : null);
    if (role === "ambassador" && !advisor) return json({ error: "Your login isn't linked to an ambassador yet. Ask Ewan." }, 403);

    const mode: Who["mode"] = role === "ambassador" ? "ambassador" : body.mode === "ambassador" ? "ambassador" : "direct";
    const who: Who = advisor
      ? { mode, name: advisor.name, university: advisor.university, isTeamTest: false }
      : { mode, name: mode === "direct" ? "Ewan" : "a test ambassador", university: typeof body.test_university === "string" ? body.test_university : null, isTeamTest: mode === "ambassador" };
    const ctx: Ctx = { userId, role, who, advisor, settings, facts, trips, threadId: null };

    if (action === "trips") {
      const live = await liveTrips();
      const liveBySlug = new Map(live.map((t) => [t.slug, t]));
      const factBySlug = new Map(trips.map((t) => [t.slug, t]));
      const slugs = [...new Set([...trips.map((t) => t.slug), ...live.map((t) => t.slug)])];
      return json({
        trips: slugs.map((s) => {
          const l = liveBySlug.get(s);
          const view = tripView(l, factBySlug.get(s), ctx) as Json;
          if (l && !view.tease_only) view.departures = bookable(l).slice(0, 60).map((d) => ({ date: d.date, price: d.price, spots_remaining: d.spotsRemaining }));
          return view;
        }),
      });
    }

    if (action === "link") {
      const out = (await runTool("booking_link", { slug: body.slug, date: body.date, spots: body.spots, first_name: body.first_name }, ctx)) as Json;
      return json(out);
    }

    if (action === "conclude") {
      const q = supabase.from("concierge_threads").update({ status: "concluded", concluded_at: new Date().toISOString() }).eq("id", String(body.thread_id));
      const { error } = role === "team" ? await q : await q.eq("user_id", userId);
      return json(error ? { error: error.message } : { ok: true });
    }

    // Chat.
    const message = String(body.message ?? "").trim();
    if (!message) return json({ error: "Paste a message or ask a question first." }, 400);
    if (message.length > MAX_MESSAGE) return json({ error: `That's a lot to read at once. Paste the last few messages (under ${MAX_MESSAGE.toLocaleString("en-GB")} characters).` }, 400);
    if (await tooBusy(userId)) return json({ error: "That's a lot of questions in a few minutes. Give it a moment and try again." }, 429);

    let threadId = typeof body.thread_id === "string" ? body.thread_id : null;
    if (threadId) {
      const { data: t } = await supabase.from("concierge_threads").select("id, user_id, mode").eq("id", threadId).maybeSingle();
      if (!t || (role !== "team" && t.user_id !== userId)) threadId = null;
    }
    if (!threadId) {
      const { data: t, error } = await supabase
        .from("concierge_threads")
        .insert({ user_id: userId, advisor_id: advisor?.id ?? null, mode, title: `${body.coach === true ? "Coach: " : ""}${message}`.slice(0, 80) })
        .select("id")
        .single();
      if (error) return json({ error: error.message }, 500);
      threadId = t.id as string;
    }
    ctx.threadId = threadId;

    const { data: past } = await supabase.from("concierge_messages").select("role, body, meta").eq("thread_id", threadId).order("created_at", { ascending: false }).limit(20);
    const history = (past ?? []).reverse();
    // The window of 20 can start on a reply; the conversation sent to Claude has to start with the person.
    while (history.length && history[0]!.role !== "user") history.shift();

    // Evidence the honesty check accepts: the facts, what people wrote, and what tools returned earlier in this chat.
    const ev = evidenceFrom(
      ...facts.map((f) => f.body),
      ...trips.map((t) => [t.route_note, t.highlights, t.best_for, t.aliases, t.tease_note, t.notes].filter(Boolean).join(" ")),
      message,
      ...history.filter((m) => m.role === "user").map((m) => m.body as string),
    );
    for (const m of history) {
      const meta = (m.meta ?? {}) as { evidence?: { amounts?: number[]; dates?: string[] } };
      for (const a of meta.evidence?.amounts ?? []) ev.amounts.add(a);
      for (const d of meta.evidence?.dates ?? []) ev.dates.add(d);
    }

    await supabase.from("concierge_messages").insert({ thread_id: threadId, role: "user", body: message });

    const system = buildSystem(facts, trips, who, settings.allow_live_dates !== false, body.coach === true);
    const convo: Anthropic.MessageParam[] = [...history.map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.body as string }) as Anthropic.MessageParam), { role: "user", content: message }];
    const turn = await converse(system, convo, ctx, ev);

    const links = turn.tools.filter((t) => t.name === "booking_link" && (t.output as Json)?.url).map((t) => (t.output as Json).url as string);
    const leadIds = turn.tools.filter((t) => (t.name === "save_lead" || t.name === "escalate") && (t.output as Json)?.id).map((t) => ({ kind: t.name === "escalate" ? "escalation" : "lead", id: (t.output as Json).id }));
    const meta = {
      links,
      leads: leadIds,
      blocked: turn.violations.map((v) => v.text),
      rewritten: turn.retried,
      tools: turn.tools.map((t) => t.name),
      evidence: { amounts: [...ev.amounts].slice(0, 400), dates: [...ev.dates].slice(0, 400) },
    };
    await supabase.from("concierge_messages").insert({ thread_id: threadId, role: "assistant", body: turn.text, meta });

    const { count } = await supabase.from("concierge_messages").select("id", { count: "exact", head: true }).eq("thread_id", threadId);
    const now = new Date().toISOString();
    await supabase.from("concierge_threads").update({ message_count: count ?? 0, last_message_at: now, status: "open" }).eq("id", threadId);
    if (advisor) await supabase.from("advisors").update({ last_active_at: now }).eq("id", advisor.id);

    return json({ ok: true, thread_id: threadId, reply: turn.text, meta });
  } catch (e) {
    console.error(e);
    // Never show a raw error to an ambassador. Claude being busy is worth saying; anything else is a retry.
    const busy = e instanceof Anthropic.APIError && (e.status === 429 || e.status === 529 || (e.status ?? 0) >= 500);
    return json({ error: busy ? "The Concierge is busy right now. Try again in a minute." : "Something went wrong on our end. Try again, and if it keeps happening tell Ewan." }, busy ? 503 : 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
