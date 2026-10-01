// The desk assistant. Answers questions from the live data straight away and
// proposes a plan for anything that changes data. A plan only runs after a
// person confirms it in the desk.
//
// POST { thread_id, message }            -> talks (Sonnet 5, read tools + propose_plan)
// POST { thread_id, confirm_plan: id }   -> acts (Opus 5.5, every tool, the confirmed plan)

import Anthropic from "npm:@anthropic-ai/sdk@0.71.0";
import { createClient } from "npm:@supabase/supabase-js@2";

const MODEL_TALK = "claude-sonnet-5";
const MODEL_ACT = "claude-opus-5-5";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

type Json = Record<string, unknown>;

// Tools ---------------------------------------------------------------------

const READ_TOOLS: Anthropic.Tool[] = [
  { name: "overview", description: "Counts for the whole programme: students by stage, first messages waiting to be sent, sent in the last day and week, universities, advisors, and the latest runs.", input_schema: { type: "object", properties: {} } },
  { name: "list_prospects", description: "Students in the CRM, on Instagram, TikTok or both. Filter by stage, fit, university name or a search on handle or name. Returns up to 50.", input_schema: { type: "object", properties: { stage: { type: "string" }, fit: { type: "string", enum: ["strong", "good", "possible", "no"] }, university: { type: "string" }, search: { type: "string" }, limit: { type: "integer" } } } },
  { name: "get_prospect", description: "Everything about one student by Instagram or TikTok handle, including their messages in the queue.", input_schema: { type: "object", properties: { handle: { type: "string" } }, required: ["handle"] } },
  { name: "list_universities", description: "Every university with seeds, target, and coverage counts.", input_schema: { type: "object", properties: {} } },
  { name: "queue", description: "First messages in the queue: to_send (written, waiting for a person to send from the app), sent, or not_sent (dropped).", input_schema: { type: "object", properties: { status: { type: "string", enum: ["to_send", "sent", "not_sent"] }, limit: { type: "integer" } } } },
  { name: "recent_runs", description: "The last ten Find students and Write openers runs: when, how they went, and what they found or wrote.", input_schema: { type: "object", properties: {} } },
  { name: "settings", description: "The programme brief, FAQ, ideal profile, sender name, and Find students' follower rules (min_followers, tiktok_share as a fraction).", input_schema: { type: "object", properties: {} } },
  {
    name: "propose_plan",
    description: "Propose changes for the person to confirm. Use this for ANY action: finding students, writing openers, marking a message sent, dropping one, changing a stage, opting someone out, adding a university, editing a setting. Do not describe the plan in prose as well; the desk shows the card.",
    input_schema: {
      type: "object",
      properties: {
        summary: { type: "string", description: "One plain sentence of what will happen." },
        steps: { type: "array", items: { type: "object", properties: { tool: { type: "string" }, args: { type: "object" }, why: { type: "string" } }, required: ["tool", "args", "why"] } },
      },
      required: ["summary", "steps"],
    },
  },
];

const ACT_TOOLS: Anthropic.Tool[] = [
  { name: "set_stage", description: "Move a student to a stage.", input_schema: { type: "object", properties: { handle: { type: "string" }, stage: { type: "string" } }, required: ["handle", "stage"] } },
  { name: "opt_out", description: "Block every future message to a student, for good.", input_schema: { type: "object", properties: { handle: { type: "string" } }, required: ["handle"] } },
  { name: "mark_sent", description: "Record that a person sent a student's first message from the TikTok or Instagram app. Only when they say they sent it.", input_schema: { type: "object", properties: { handle: { type: "string" } }, required: ["handle"] } },
  { name: "drop_draft", description: "Drop a message waiting to be sent, by id or by the student's handle.", input_schema: { type: "object", properties: { id: { type: "string" }, handle: { type: "string" } } } },
  { name: "find_students", description: "Start Find students for a university: web search and its Instagram location tag, keeping accounts with enough followers, mostly TikTok. Runs a few minutes in the background; results land on Prospects.", input_schema: { type: "object", properties: { university: { type: "string" } }, required: ["university"] } },
  { name: "write_openers", description: "Start Write openers: a first message for each qualified student, into the Queue for a person to send. Runs a minute or two in the background.", input_schema: { type: "object", properties: { limit: { type: "integer" } } } },
  { name: "add_university", description: "Add a university with seeds.", input_schema: { type: "object", properties: { name: { type: "string" }, short_name: { type: "string" }, country: { type: "string" }, city: { type: "string" }, ig_handles: { type: "array", items: { type: "string" } }, hashtags: { type: "array", items: { type: "string" } }, location_query: { type: "string" }, target_advisors: { type: "integer" } }, required: ["name", "country"] } },
  { name: "update_setting", description: "Change one setting: sender_name, programme_brief, programme_faq, ideal_profile, min_followers (a whole number), tiktok_share (a fraction from 0 to 1, e.g. 0.75).", input_schema: { type: "object", properties: { key: { type: "string" }, value: {} }, required: ["key", "value"] } },
];

const QUEUE_STATUS: Record<string, string[]> = { to_send: ["draft", "approved", "sending"], sent: ["sent"], not_sent: ["cancelled", "failed"] };

// Find students and Write openers run as their own functions; call them as the signed-in person.
async function callDesk(fn: string, body: Json, token: string): Promise<unknown> {
  const anon = Deno.env.get("SUPABASE_ANON_KEY");
  const res = await fetch(`${Deno.env.get("SUPABASE_URL")}/functions/v1/${fn}`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json", ...(anon ? { apikey: anon } : {}) },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as Json;
  return res.ok ? data : { error: data.error ?? `HTTP ${res.status}` };
}

// A student by Instagram or TikTok handle.
async function prospectByHandle(handle: string) {
  const h = handle.trim().replace(/^@/, "").toLowerCase();
  if (!/^[a-z0-9._]{1,30}$/.test(h)) return null;
  const { data } = await supabase.from("prospects").select("*, universities(name, short_name)").or(`ig_username.eq.${h},tiktok_username.eq.${h}`).limit(1).maybeSingle();
  return data;
}

// Commas and brackets would break a search filter, so they're read as spaces.
const searchTerm = (v: unknown) => String(v ?? "").replace(/[,()*%\\]/g, " ").trim();

async function count(table: string, apply: (q: any) => any) {
  const { count: n } = await apply(supabase.from(table).select("id", { count: "exact", head: true }));
  return n ?? 0;
}

async function runRead(name: string, input: Json): Promise<unknown> {
  switch (name) {
    case "overview": {
      const stages = ["sourced", "qualified", "queued", "sent", "replied", "interested", "applied", "onboarded", "active", "declined", "opted_out"];
      const by_stage: Json = {};
      for (const s of stages) by_stage[s] = await count("prospects", (q) => q.eq("stage", s));
      const { data: runs } = await supabase.from("jobs").select("kind, status, summary, created_at").order("created_at", { ascending: false }).limit(3);
      return {
        by_stage,
        to_send: await count("dm_queue", (q) => q.in("status", QUEUE_STATUS.to_send)),
        sent_last_24h: await count("dm_queue", (q) => q.eq("status", "sent").gte("sent_at", new Date(Date.now() - 86400e3).toISOString())),
        sent_last_7_days: await count("dm_queue", (q) => q.eq("status", "sent").gte("sent_at", new Date(Date.now() - 7 * 86400e3).toISOString())),
        universities: await count("universities", (q) => q),
        advisors: await count("advisors", (q) => q.neq("status", "ended")),
        latest_runs: runs,
      };
    }
    case "list_prospects": {
      let q = supabase.from("prospects").select("platform, ig_username, tiktok_username, full_name, fit, fit_reason, stage, followers, tiktok_followers, source, created_at, universities(short_name, name)").order("created_at", { ascending: false }).limit(Math.min(Number(input.limit) || 30, 50));
      if (input.stage) q = q.eq("stage", String(input.stage));
      if (input.fit) q = q.eq("fit", String(input.fit));
      const term = searchTerm(input.search);
      if (term) q = q.or(`ig_username.ilike.%${term}%,tiktok_username.ilike.%${term}%,full_name.ilike.%${term}%`);
      if (input.university) {
        const { data: u } = await supabase.from("universities").select("id").or(`name.ilike.%${input.university}%,short_name.ilike.%${input.university}%`).limit(1);
        if (u?.[0]) q = q.eq("university_id", u[0].id);
      }
      const { data } = await q;
      return data;
    }
    case "get_prospect": {
      const p = await prospectByHandle(String(input.handle));
      if (!p) return { error: "No student with that handle." };
      const { data: queue } = await supabase.from("dm_queue").select("id, kind, status, body, created_at, sent_at").eq("prospect_id", p.id).order("created_at");
      return { ...p, queue };
    }
    case "list_universities": {
      const { data: unis } = await supabase.from("universities").select("*").order("name");
      const { data: p } = await supabase.from("prospects").select("university_id, fit, stage").limit(5000);
      const { data: a } = await supabase.from("advisors").select("university_id, status").limit(1000);
      return (unis ?? []).map((u) => {
        const mine = (p ?? []).filter((r) => r.university_id === u.id);
        return { ...u, found: mine.length, good: mine.filter((r) => r.fit === "strong" || r.fit === "good").length, messaged: mine.filter((r) => ["sent", "replied", "interested", "applied", "onboarded", "active"].includes(r.stage)).length, replied: mine.filter((r) => ["replied", "interested", "applied", "onboarded", "active"].includes(r.stage)).length, advisors: (a ?? []).filter((r) => r.university_id === u.id && r.status !== "ended").length };
      });
    }
    case "queue": {
      const statuses = QUEUE_STATUS[String(input.status || "to_send")] ?? QUEUE_STATUS.to_send!;
      const { data } = await supabase.from("dm_queue").select("id, kind, status, body, created_at, sent_at, error, prospects(platform, ig_username, tiktok_username, full_name)").in("status", statuses).order("created_at").limit(Math.min(Number(input.limit) || 20, 50));
      return data;
    }
    case "recent_runs": {
      const { data: runs } = await supabase.from("jobs").select("kind, status, summary, params, created_at, finished_at").in("kind", ["source", "draft_openers"]).order("created_at", { ascending: false }).limit(10);
      return runs;
    }
    case "settings": {
      const { data } = await supabase.from("settings").select("key, value");
      return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    }
  }
  return { error: `unknown read tool ${name}` };
}

async function runAct(name: string, input: Json, userId: string | null, token: string): Promise<unknown> {
  switch (name) {
    case "set_stage": {
      const p = await prospectByHandle(String(input.handle));
      if (!p) return { error: "No student with that handle." };
      const stage = String(input.stage);
      const { error } = await supabase.from("prospects").update(stage === "opted_out" ? { stage, opt_out: true } : { stage }).eq("id", p.id);
      if (error) return { error: error.message };
      // Out of the programme: whatever was waiting to be sent to them must not go out.
      if (stage === "opted_out" || stage === "declined") await supabase.from("dm_queue").update({ status: "cancelled", error: stage === "opted_out" ? "Marked never contact." : "Marked not a fit." }).eq("prospect_id", p.id).in("status", QUEUE_STATUS.to_send!);
      return { ok: true, handle: p.ig_username ?? p.tiktok_username, stage };
    }
    case "opt_out": {
      const p = await prospectByHandle(String(input.handle));
      if (!p) return { error: "No student with that handle." };
      await supabase.from("prospects").update({ opt_out: true, stage: "opted_out" }).eq("id", p.id);
      await supabase.from("dm_queue").update({ status: "cancelled", error: "Marked never contact." }).eq("prospect_id", p.id).in("status", QUEUE_STATUS.to_send!);
      return { ok: true };
    }
    case "mark_sent": {
      const p = await prospectByHandle(String(input.handle));
      if (!p) return { error: "No student with that handle." };
      const now = new Date().toISOString();
      const { data, error } = await supabase.from("dm_queue").update({ status: "sent", sent_at: now, approved_at: now, approved_by: userId }).eq("prospect_id", p.id).in("status", QUEUE_STATUS.to_send!).select("id");
      if (error) return { error: error.message };
      if (!data?.length) return { error: "Nothing was waiting to be sent for that student." };
      await supabase.from("prospects").update({ stage: "sent" }).eq("id", p.id).in("stage", ["sourced", "qualified", "queued"]);
      return { ok: true, marked: data.length };
    }
    case "drop_draft": {
      let q = supabase.from("dm_queue").update({ status: "cancelled" }).in("status", QUEUE_STATUS.to_send!);
      if (input.id) q = q.eq("id", String(input.id));
      else if (input.handle) {
        const p = await prospectByHandle(String(input.handle));
        if (!p) return { error: "No student with that handle." };
        q = q.eq("prospect_id", p.id);
      } else return { error: "Say which draft." };
      const { data, error } = await q.select("id");
      return error ? { error: error.message } : { ok: true, dropped: data?.length ?? 0 };
    }
    case "find_students": {
      const term = searchTerm(input.university);
      if (!term) return { error: "Which university?" };
      const { data: u } = await supabase.from("universities").select("id, name").or(`name.ilike.%${term}%,short_name.ilike.%${term}%`).limit(1);
      if (!u?.[0]) return { error: "No university by that name. Add it first." };
      return { university: u[0].name, ...((await callDesk("source-students", { university_id: u[0].id }, token)) as Json) };
    }
    case "write_openers":
      return callDesk("draft-openers", { limit: Number(input.limit) || 30 }, token);
    case "add_university": {
      const { error } = await supabase.from("universities").insert({ name: input.name, short_name: input.short_name ?? null, country: input.country, city: input.city ?? null, ig_handles: input.ig_handles ?? [], hashtags: input.hashtags ?? [], location_query: input.location_query ?? null, target_advisors: Number(input.target_advisors) || 2 });
      return error ? { error: error.message } : { ok: true };
    }
    case "update_setting": {
      const allowed = ["sender_name", "programme_brief", "programme_faq", "ideal_profile", "min_followers", "tiktok_share"];
      if (!allowed.includes(String(input.key))) return { error: "That setting cannot be changed from here." };
      if (input.key === "min_followers" && !(Number(input.value) >= 0)) return { error: "min_followers is a whole number, like 5000." };
      if (input.key === "tiktok_share" && !(Number(input.value) >= 0 && Number(input.value) <= 1)) return { error: "tiktok_share is a fraction from 0 to 1, like 0.75." };
      const { error } = await supabase.from("settings").upsert({ key: String(input.key), value: input.value, updated_at: new Date().toISOString() });
      return error ? { error: error.message } : { ok: true };
    }
  }
  return runRead(name, input);
}

// Prompts -------------------------------------------------------------------

function systemPrompt(mode: "talk" | "act") {
  return `You are the AI Assistant inside the UNI Advisors desk at Mad Monkey Hostels. The desk runs a programme where university students rep Mad Monkey, get free stays and perks, and keep the commission. Find students searches the public web and Instagram location tags for students on TikTok and Instagram with a real following (5,000+ followers by default, mostly TikTok). Write openers drafts their first messages. A person sends each one by hand from the TikTok or Instagram app and marks it sent, and carries on any conversation in the app. Nothing on the desk logs into Instagram or TikTok or sends anything.

You talk to the team member running the programme. They are not technical.

Rules:
- Answer from the tools, never from memory. If a tool returns nothing, say so.
- Plain English, short. No em dashes. No ids or database words in what you say; use handles, names, universities and counts.
- Numbers first, then the one thing worth noticing.
${mode === "talk"
    ? `- You are in talk mode. You can read anything. For ANY change (finding students, writing openers, marking a message sent, dropping one, moving a stage, opting out, adding a university, editing settings) call propose_plan once with concrete steps and stop. Do not also narrate the plan; the desk shows it as a card with a Confirm button. Read what you need first so the steps use real handles and names.`
    : `- You are in act mode, executing a plan the person has confirmed. Run each step with the matching tool, in order. If a step fails, say which one and stop. Finish with one or two sentences on what changed.`}`;
}

async function loop(model: string, system: string, messages: Anthropic.MessageParam[], tools: Anthropic.Tool[], dispatch: (n: string, i: Json) => Promise<unknown>, onPlan?: (p: { summary: string; steps: unknown[] }) => Promise<void>) {
  const convo = [...messages];
  for (let turn = 0; turn < 12; turn++) {
    // Sonnet 5 (talk) can still run without thinking. Opus 5.5 (act) always thinks, so its allowance covers that too.
    const resp = await anthropic.messages.create({ model, max_tokens: model === MODEL_TALK ? 2000 : 8000, system, tools, messages: convo, ...(model === MODEL_TALK ? { thinking: { type: "disabled" } } : {}) } as Anthropic.MessageCreateParamsNonStreaming);
    convo.push({ role: "assistant", content: resp.content });
    if (resp.stop_reason !== "tool_use") {
      return resp.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.TextBlock).text).join("").trim();
    }
    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of resp.content) {
      if (block.type !== "tool_use") continue;
      const input = block.input as Json;
      if (block.name === "propose_plan" && onPlan) {
        await onPlan({ summary: String(input.summary), steps: (input.steps as unknown[]) ?? [] });
        return "__PLAN__";
      }
      let out: unknown;
      try { out = await dispatch(block.name, input); } catch (e) { out = { error: String(e) }; }
      results.push({ type: "tool_result", tool_use_id: block.id, content: JSON.stringify(out).slice(0, 20000) });
    }
    convo.push({ role: "user", content: results });
  }
  return "I stopped before finishing; that took too many steps. Try a smaller ask.";
}

// Handler -------------------------------------------------------------------

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const auth = req.headers.get("authorization") ?? "";
    const token = auth.replace(/^Bearer\s+/i, "");
    const { data: userData } = await supabase.auth.getUser(token);
    const userId = userData?.user?.id ?? null;
    if (!userId) return json({ error: "Sign in first." }, 401);
    // The desk's assistant reads and changes everything with the service role, so team logins only (not ambassadors).
    const { data: profile } = await supabase.from("profiles").select("role").eq("user_id", userId).maybeSingle();
    if (profile?.role !== "team") return json({ error: "Team logins only." }, 403);

    const body = await req.json();
    const thread = String(body.thread_id || "main");

    // Recent history for context, oldest first.
    const { data: history } = await supabase.from("assistant_messages").select("role, body").eq("thread_id", thread).order("created_at", { ascending: false }).limit(16);
    const past: Anthropic.MessageParam[] = (history ?? []).reverse().map((m) => ({ role: m.role === "user" ? "user" : "assistant", content: m.body }));

    if (body.confirm_plan) {
      const { data: plan } = await supabase.from("assistant_plans").select("*").eq("id", String(body.confirm_plan)).maybeSingle();
      if (!plan || plan.status !== "confirmed") return json({ error: "That plan is not confirmed." }, 400);
      await supabase.from("assistant_plans").update({ status: "running" }).eq("id", plan.id);
      const msgs: Anthropic.MessageParam[] = [...past, { role: "user", content: `Run this confirmed plan now.\nSummary: ${plan.summary}\nSteps: ${JSON.stringify(plan.steps)}` }];
      let result: string;
      let ok = true;
      try {
        result = await loop(MODEL_ACT, systemPrompt("act"), msgs, [...ACT_TOOLS, ...READ_TOOLS.filter((t) => t.name !== "propose_plan")], (n, i) => runAct(n, i, userId, token));
      } catch (e) {
        ok = false;
        result = `Something went wrong while running the plan: ${String(e)}`;
      }
      await supabase.from("assistant_plans").update({ status: ok ? "done" : "failed", result, finished_at: new Date().toISOString() }).eq("id", plan.id);
      await supabase.from("assistant_messages").insert({ thread_id: thread, role: "assistant", body: result, plan_id: plan.id });
      return json({ ok, result });
    }

    const message = String(body.message ?? "").trim();
    if (!message) return json({ error: "Say something first." }, 400);
    await supabase.from("assistant_messages").insert({ thread_id: thread, role: "user", body: message, created_by: userId });

    let planId: string | null = null;
    const msgs: Anthropic.MessageParam[] = [...past, { role: "user", content: message }];
    const text = await loop(MODEL_TALK, systemPrompt("talk"), msgs, READ_TOOLS, runRead, async (p) => {
      const { data } = await supabase.from("assistant_plans").insert({ thread_id: thread, summary: p.summary, steps: p.steps, created_by: userId }).select("id").single();
      planId = data?.id ?? null;
    });
    const reply = text === "__PLAN__" ? "Here is what I would do. Confirm and I will run it." : text;
    await supabase.from("assistant_messages").insert({ thread_id: thread, role: "assistant", body: reply, plan_id: planId });
    return json({ ok: true, reply, plan_id: planId });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
