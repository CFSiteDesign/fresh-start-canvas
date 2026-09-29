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
  { name: "overview", description: "Counts for the whole programme: prospects by stage, drafts waiting, unread replies, engine state, sent today and cap.", input_schema: { type: "object", properties: {} } },
  { name: "list_prospects", description: "Students in the CRM, on Instagram, TikTok or both. Filter by stage, fit, university name or a search on handle or name. Returns up to 50.", input_schema: { type: "object", properties: { stage: { type: "string" }, fit: { type: "string", enum: ["strong", "good", "possible", "no"] }, university: { type: "string" }, search: { type: "string" }, limit: { type: "integer" } } } },
  { name: "get_prospect", description: "Everything about one student by Instagram or TikTok handle, including their conversation if any.", input_schema: { type: "object", properties: { handle: { type: "string" } }, required: ["handle"] } },
  { name: "list_universities", description: "Every university with seeds, target, and coverage counts.", input_schema: { type: "object", properties: {} } },
  { name: "queue", description: "Messages in the queue by status: draft (waiting for approval), approved, sent, failed.", input_schema: { type: "object", properties: { status: { type: "string", enum: ["draft", "approved", "sent", "failed"] }, limit: { type: "integer" } } } },
  { name: "list_conversations", description: "Recent conversations with intent, unread and needs-human flags.", input_schema: { type: "object", properties: { filter: { type: "string", enum: ["all", "unread", "interested", "human"] }, limit: { type: "integer" } } } },
  { name: "engine", description: "The engine's account row and its last ten runs.", input_schema: { type: "object", properties: {} } },
  { name: "settings", description: "The programme brief, FAQ, ideal profile, sender name and reply settings.", input_schema: { type: "object", properties: {} } },
  {
    name: "propose_plan",
    description: "Propose changes for the person to confirm. Use this for ANY action: approving drafts, changing a stage, opting someone out, adding a university, starting a run, pausing or resuming, editing a setting, sending a reply. Do not describe the plan in prose as well; the desk shows the card.",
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
  { name: "approve_drafts", description: "Approve queue drafts. Pass ids, or all=true for every draft, or handle for one student's draft.", input_schema: { type: "object", properties: { ids: { type: "array", items: { type: "string" } }, all: { type: "boolean" }, handle: { type: "string" } } } },
  { name: "drop_draft", description: "Cancel a queue draft by id or by the student's handle.", input_schema: { type: "object", properties: { id: { type: "string" }, handle: { type: "string" } } } },
  { name: "queue_job", description: "Ask the engine to do something: source (needs university name and optional target), draft_openers (optional limit), sync.", input_schema: { type: "object", properties: { kind: { type: "string", enum: ["source", "draft_openers", "sync"] }, university: { type: "string" }, target: { type: "integer" }, limit: { type: "integer" } }, required: ["kind"] } },
  { name: "add_university", description: "Add a university with seeds.", input_schema: { type: "object", properties: { name: { type: "string" }, short_name: { type: "string" }, country: { type: "string" }, city: { type: "string" }, ig_handles: { type: "array", items: { type: "string" } }, hashtags: { type: "array", items: { type: "string" } }, location_query: { type: "string" }, target_advisors: { type: "integer" } }, required: ["name", "country"] } },
  { name: "update_setting", description: "Change one setting: sender_name, programme_brief, programme_faq, ideal_profile, auto_reply_safe, followup_after_days, send_gap_min_seconds, send_gap_max_seconds.", input_schema: { type: "object", properties: { key: { type: "string" }, value: {} }, required: ["key", "value"] } },
  { name: "set_daily_cap", description: "Set the most messages a day. 0 means no limit.", input_schema: { type: "object", properties: { cap: { type: "integer" } }, required: ["cap"] } },
  { name: "set_sending", description: "Pause or resume the engine's sending.", input_schema: { type: "object", properties: { active: { type: "boolean" }, reason: { type: "string" } }, required: ["active"] } },
  { name: "queue_reply", description: "Queue an approved reply to a student's conversation. The engine sends it in the next slot.", input_schema: { type: "object", properties: { handle: { type: "string" }, body: { type: "string" } }, required: ["handle", "body"] } },
  { name: "flag_conversation", description: "Flag a conversation for a human, or hand it back to the engine.", input_schema: { type: "object", properties: { handle: { type: "string" }, needs_human: { type: "boolean" } }, required: ["handle", "needs_human"] } },
];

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
      const { data: acc } = await supabase.from("ig_accounts").select("*").limit(1);
      return {
        by_stage,
        drafts_waiting: await count("dm_queue", (q) => q.eq("status", "draft")),
        approved_waiting: await count("dm_queue", (q) => q.eq("status", "approved")),
        unread_replies: await count("conversations", (q) => q.eq("unread", true)),
        needs_human: await count("conversations", (q) => q.eq("needs_human", true)),
        universities: await count("universities", (q) => q),
        advisors: await count("advisors", (q) => q.neq("status", "ended")),
        engine: acc?.[0] ?? null,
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
      const { data: convo } = await supabase.from("conversations").select("*").eq("prospect_id", p.id).maybeSingle();
      const messages = convo ? (await supabase.from("messages").select("direction, body, sent_at, intent").eq("conversation_id", convo.id).order("sent_at").limit(30)).data : [];
      const { data: queue } = await supabase.from("dm_queue").select("id, kind, status, body, created_at, sent_at").eq("prospect_id", p.id).order("created_at");
      return { ...p, conversation: convo, messages, queue };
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
      const { data } = await supabase.from("dm_queue").select("id, kind, status, body, created_at, sent_at, error, prospects(platform, ig_username, tiktok_username, full_name)").eq("status", String(input.status || "draft")).order("created_at").limit(Math.min(Number(input.limit) || 20, 50));
      return data;
    }
    case "list_conversations": {
      let q = supabase.from("conversations").select("ig_username, intent, unread, needs_human, last_direction, last_message_at, prospects(full_name, stage)").eq("archived", false).order("last_message_at", { ascending: false }).limit(Math.min(Number(input.limit) || 20, 50));
      if (input.filter === "unread") q = q.eq("unread", true);
      if (input.filter === "human") q = q.eq("needs_human", true);
      if (input.filter === "interested") q = q.eq("intent", "interested");
      const { data } = await q;
      return data;
    }
    case "engine": {
      const { data: acc } = await supabase.from("ig_accounts").select("*").limit(1);
      const { data: runs } = await supabase.from("jobs").select("kind, status, summary, params, created_at, finished_at").order("created_at", { ascending: false }).limit(10);
      return { account: acc?.[0] ?? null, runs };
    }
    case "settings": {
      const { data } = await supabase.from("settings").select("key, value");
      return Object.fromEntries((data ?? []).map((r) => [r.key, r.value]));
    }
  }
  return { error: `unknown read tool ${name}` };
}

async function runAct(name: string, input: Json, userId: string | null): Promise<unknown> {
  switch (name) {
    case "set_stage": {
      const p = await prospectByHandle(String(input.handle));
      if (!p) return { error: "No student with that handle." };
      const { error } = await supabase.from("prospects").update({ stage: String(input.stage) }).eq("id", p.id);
      return error ? { error: error.message } : { ok: true, handle: p.ig_username ?? p.tiktok_username, stage: input.stage };
    }
    case "opt_out": {
      const p = await prospectByHandle(String(input.handle));
      if (!p) return { error: "No student with that handle." };
      await supabase.from("prospects").update({ opt_out: true, stage: "opted_out" }).eq("id", p.id);
      await supabase.from("dm_queue").update({ status: "cancelled" }).eq("prospect_id", p.id).in("status", ["draft", "approved"]);
      return { ok: true };
    }
    case "approve_drafts": {
      let q = supabase.from("dm_queue").update({ status: "approved", approved_at: new Date().toISOString(), approved_by: userId }).eq("status", "draft");
      if (Array.isArray(input.ids) && input.ids.length) q = q.in("id", input.ids as string[]);
      else if (input.handle) {
        const p = await prospectByHandle(String(input.handle));
        if (!p) return { error: "No student with that handle." };
        q = q.eq("prospect_id", p.id);
      } else if (!input.all) return { error: "Say which drafts: ids, a handle, or all." };
      const { data, error } = await q.select("id");
      return error ? { error: error.message } : { ok: true, approved: data?.length ?? 0 };
    }
    case "drop_draft": {
      let q = supabase.from("dm_queue").update({ status: "cancelled" }).eq("status", "draft");
      if (input.id) q = q.eq("id", String(input.id));
      else if (input.handle) {
        const p = await prospectByHandle(String(input.handle));
        if (!p) return { error: "No student with that handle." };
        q = q.eq("prospect_id", p.id);
      } else return { error: "Say which draft." };
      const { data, error } = await q.select("id");
      return error ? { error: error.message } : { ok: true, dropped: data?.length ?? 0 };
    }
    case "queue_job": {
      const params: Json = {};
      if (input.kind === "source") {
        const { data: u } = await supabase.from("universities").select("id, name").or(`name.ilike.%${input.university ?? ""}%,short_name.ilike.%${input.university ?? ""}%`).limit(1);
        if (!u?.[0]) return { error: "No university by that name. Add it first." };
        params.university_id = u[0].id;
        params.target = Number(input.target) || 10;
      }
      if (input.kind === "draft_openers") params.limit = Number(input.limit) || 30;
      const { error } = await supabase.from("jobs").insert({ kind: String(input.kind), params, requested_by: userId });
      return error ? { error: error.message } : { ok: true, queued: input.kind };
    }
    case "add_university": {
      const { error } = await supabase.from("universities").insert({ name: input.name, short_name: input.short_name ?? null, country: input.country, city: input.city ?? null, ig_handles: input.ig_handles ?? [], hashtags: input.hashtags ?? [], location_query: input.location_query ?? null, target_advisors: Number(input.target_advisors) || 2 });
      return error ? { error: error.message } : { ok: true };
    }
    case "update_setting": {
      const allowed = ["sender_name", "programme_brief", "programme_faq", "ideal_profile", "auto_reply_safe", "followup_after_days", "send_gap_min_seconds", "send_gap_max_seconds"];
      if (!allowed.includes(String(input.key))) return { error: "That setting cannot be changed from here." };
      const { error } = await supabase.from("settings").upsert({ key: String(input.key), value: input.value, updated_at: new Date().toISOString() });
      return error ? { error: error.message } : { ok: true };
    }
    case "set_daily_cap": {
      const { data: acc } = await supabase.from("ig_accounts").select("id").limit(1);
      if (!acc?.[0]) return { error: "No engine account yet." };
      const { error } = await supabase.from("ig_accounts").update({ daily_cap: Math.max(0, Number(input.cap) || 0) }).eq("id", acc[0].id);
      return error ? { error: error.message } : { ok: true, cap: Number(input.cap) || 0 };
    }
    case "set_sending": {
      const { data: acc } = await supabase.from("ig_accounts").select("id").limit(1);
      if (!acc?.[0]) return { error: "No engine account yet." };
      const { error } = await supabase.from("ig_accounts").update({ status: input.active ? "active" : "paused", status_reason: input.active ? null : `Paused by the assistant${input.reason ? `: ${input.reason}` : ""}`, cooldown_until: null }).eq("id", acc[0].id);
      return error ? { error: error.message } : { ok: true };
    }
    case "queue_reply": {
      const p = await prospectByHandle(String(input.handle));
      if (!p) return { error: "No student with that handle." };
      const { data: convo } = await supabase.from("conversations").select("id, ig_thread_id").eq("prospect_id", p.id).maybeSingle();
      if (!convo) return { error: "No conversation with that student yet." };
      const { error } = await supabase.from("dm_queue").insert({ prospect_id: p.id, kind: "reply", body: String(input.body), status: "approved", approved_at: new Date().toISOString(), approved_by: userId, ig_thread_id: convo.ig_thread_id, model: "assistant" });
      if (!error) await supabase.from("conversations").update({ needs_human: false }).eq("id", convo.id);
      return error ? { error: error.message } : { ok: true };
    }
    case "flag_conversation": {
      const p = await prospectByHandle(String(input.handle));
      if (!p) return { error: "No student with that handle." };
      const { error } = await supabase.from("conversations").update({ needs_human: Boolean(input.needs_human) }).eq("prospect_id", p.id);
      return error ? { error: error.message } : { ok: true };
    }
  }
  return runRead(name, input);
}

// Prompts -------------------------------------------------------------------

function systemPrompt(mode: "talk" | "act") {
  return `You are the AI Assistant inside the UNI Advisors desk at Mad Monkey Hostels. The desk runs a programme where university students rep Mad Monkey, get free stays and perks, and keep the commission. An engine finds students on Instagram, writes first messages, and holds conversations. People approve what goes out.

You talk to the team member running the programme. They are not technical.

Rules:
- Answer from the tools, never from memory. If a tool returns nothing, say so.
- Plain English, short. No em dashes. No ids or database words in what you say; use handles, names, universities and counts.
- Numbers first, then the one thing worth noticing.
${mode === "talk"
    ? `- You are in talk mode. You can read anything. For ANY change (approving, moving a stage, opting out, adding a university, starting a run, pausing, editing settings, sending a reply) call propose_plan once with concrete steps and stop. Do not also narrate the plan; the desk shows it as a card with a Confirm button. Read what you need first so the steps use real handles and names.`
    : `- You are in act mode, executing a plan the person has confirmed. Run each step with the matching tool, in order. If a step fails, say which one and stop. Finish with one or two sentences on what changed.`}`;
}

async function loop(model: string, system: string, messages: Anthropic.MessageParam[], tools: Anthropic.Tool[], dispatch: (n: string, i: Json) => Promise<unknown>, onPlan?: (p: { summary: string; steps: unknown[] }) => Promise<void>) {
  const convo = [...messages];
  for (let turn = 0; turn < 12; turn++) {
    const resp = await anthropic.messages.create({ model, max_tokens: 2000, system, tools, messages: convo, ...(model === MODEL_TALK ? { thinking: { type: "disabled" } } : {}) } as Anthropic.MessageCreateParamsNonStreaming);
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
        result = await loop(MODEL_ACT, systemPrompt("act"), msgs, [...ACT_TOOLS, ...READ_TOOLS.filter((t) => t.name !== "propose_plan")], (n, i) => runAct(n, i, userId));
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
