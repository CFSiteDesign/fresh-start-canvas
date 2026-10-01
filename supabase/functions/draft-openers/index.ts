// Write openers: a first message for each qualified student, drafted on the desk.
//
// POST { limit? }  (team login)  -> { ok, job_id, count }
//
// This used to run on the engine on Ewan's Mac; it moved here when the engine was retired (1 Oct 2026), with
// the same rules (opener.ts). Drafts land in the Queue for a person to copy and send from the TikTok or
// Instagram app. Nothing here sends anything or logs into either. Runs in the background and reports on a
// jobs row (kind "draft_openers"), which the Prospects page follows.

import Anthropic from "npm:@anthropic-ai/sdk@0.71.0";
import { createClient } from "npm:@supabase/supabase-js@2";

import { cleanDraft, openerPrompt, openerSystem, validateOpener, whereToMessage, type ProspectForOpener } from "./opener.ts";

const MODEL = "claude-opus-5-5";
const DEFAULT_LIMIT = 30;
const MAX_LIMIT = 50;
const AT_ONCE = 5;
// Background work stops when the function's time is up (150 seconds on some plans). New drafts stop starting
// at BUDGET_MS and nothing runs past HARD_STOP_MS; whoever is left gets one next time.
const BUDGET_MS = 100_000;
const HARD_STOP_MS = 135_000;

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const anthropic = new Anthropic({ apiKey: Deno.env.get("ANTHROPIC_API_KEY") });

type Prospect = ProspectForOpener & { id: string };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: userData } = await supabase.auth.getUser(token);
    const userId = userData?.user?.id ?? null;
    if (!userId) return json({ error: "Sign in first." }, 401);
    const { data: profile } = await supabase.from("profiles").select("role").eq("user_id", userId).maybeSingle();
    if (profile?.role !== "team") return json({ error: "Team logins only." }, 403);

    const body = (await req.json().catch(() => ({}))) as { limit?: number };
    const limit = Math.min(Math.max(Math.floor(Number(body.limit) || DEFAULT_LIMIT), 1), MAX_LIMIT);

    const { data: running } = await supabase.from("jobs").select("id").eq("kind", "draft_openers").eq("status", "running").gte("created_at", new Date(Date.now() - 10 * 60_000).toISOString()).limit(1);
    if (running?.length) return json({ error: "Already writing openers. They land in the Queue in a minute or two." }, 409);

    const todo = await needingOpeners(limit);
    if (!todo.length) return json({ ok: true, job_id: null, count: 0 });

    const { data: jobRow } = await supabase.from("jobs").insert({ kind: "draft_openers", status: "running", params: { limit, count: todo.length }, requested_by: userId, started_at: new Date().toISOString() }).select("id").single();
    const jobId = jobRow?.id as string;

    const work = writeOpeners(todo, jobId).catch(async (e) => {
      console.error(e);
      await finish(jobId, "failed", `Something went wrong: ${String(e).slice(0, 200)}`);
    });
    // Answer straight away and keep working; the Prospects page follows the jobs row.
    const runtime = (globalThis as { EdgeRuntime?: { waitUntil(p: Promise<unknown>): void } }).EdgeRuntime;
    if (runtime?.waitUntil) {
      runtime.waitUntil(work);
      return json({ ok: true, job_id: jobId, count: todo.length, started: true });
    }
    await work;
    return json({ ok: true, job_id: jobId, count: todo.length, started: false });
  } catch (e) {
    console.error(e);
    return json({ error: String(e) }, 500);
  }
});

/** Qualified strong or good fits, never opted out, with no message written yet (sent, waiting or dropped). */
async function needingOpeners(limit: number): Promise<Prospect[]> {
  const { data: rows, error } = await supabase
    .from("prospects")
    .select("id, platform, ig_username, tiktok_username, followers, tiktok_followers, full_name, bio, fit_reason, signals, universities(name, city)")
    .eq("stage", "qualified")
    .eq("opt_out", false)
    .in("fit", ["strong", "good"])
    .order("created_at")
    .limit(100);
  if (error) throw error;
  if (!rows?.length) return [];
  const { data: written } = await supabase.from("dm_queue").select("prospect_id").in("prospect_id", rows.map((r) => r.id));
  const has = new Set((written ?? []).map((q) => q.prospect_id));
  return (rows as unknown as Prospect[]).filter((r) => !has.has(r.id)).slice(0, limit);
}

async function setting(key: string, fallback: string): Promise<string> {
  const { data } = await supabase.from("settings").select("value").eq("key", key).maybeSingle();
  const value = data?.value;
  return typeof value === "string" && value.trim() ? value : fallback;
}

async function finish(jobId: string, status: string, summary: string) {
  await supabase.from("jobs").update({ status, summary, finished_at: new Date().toISOString() }).eq("id", jobId);
}

/** Up to three tries for a message that keeps to the rules, all before the deadline. */
async function draft(system: string, p: Prospect, deadline: number): Promise<string> {
  let user = openerPrompt(p);
  let last = "couldn't write one that kept to the rules";
  for (let attempt = 0; attempt < 3; attempt++) {
    const remaining = deadline - Date.now();
    if (remaining < 5_000) throw new Error("ran out of time");
    let resp: Anthropic.Message;
    try {
      resp = await anthropic.messages.create(
        // Opus 5.5 always thinks ("disabled" is a 400); low effort keeps it quick, and max_tokens covers the thinking too.
        { model: MODEL, max_tokens: 4000, system, output_config: { effort: "low" }, messages: [{ role: "user", content: user }] } as Anthropic.MessageCreateParamsNonStreaming,
        { timeout: Math.min(45_000, remaining), maxRetries: 0 },
      );
    } catch (e) {
      last = String(e);
      continue;
    }
    const body = cleanDraft(resp.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.TextBlock).text).join(""));
    const problem = validateOpener(body);
    if (!problem) return body;
    user += `\n\nYour last draft was rejected (${problem}):\n${body}\n\nWrite a new one.`;
  }
  throw new Error(last);
}

async function writeOpeners(todo: Prospect[], jobId: string) {
  const started = Date.now();
  const deadline = started + HARD_STOP_MS;
  const system = openerSystem(await setting("programme_brief", ""), await setting("sender_name", "Ewan"));
  let next = 0;
  let done = 0;
  let already = 0;
  const failed: string[] = [];

  async function worker() {
    while (next < todo.length && Date.now() - started < BUDGET_MS) {
      const p = todo[next++]!;
      const { handle } = whereToMessage(p);
      try {
        const body = await draft(system, p, deadline);
        // Someone may have written one meanwhile (another run, or the team by hand).
        const { data: exists } = await supabase.from("dm_queue").select("id").eq("prospect_id", p.id).limit(1);
        if (exists?.length) {
          already++;
          continue;
        }
        const { error } = await supabase.from("dm_queue").insert({ prospect_id: p.id, kind: "opener", body, status: "draft", model: MODEL });
        if (error) throw error;
        await supabase.from("prospects").update({ stage: "queued" }).eq("id", p.id).eq("stage", "qualified");
        done++;
      } catch (e) {
        failed.push(handle);
        console.error(`opener for @${handle} failed`, e);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, todo.length) }, worker));

  const left = todo.length - next;
  const parts = [
    done ? `Wrote ${done} opener${done === 1 ? "" : "s"}. They're in the Queue` : "No openers written",
    failed.length ? `${failed.length} couldn't be written (${failed.slice(0, 3).map((h) => `@${h}`).join(", ")}${failed.length > 3 ? " and more" : ""})` : null,
    already ? `${already} already had one` : null,
    left ? `${left} still to do: press Write openers again` : null,
  ].filter(Boolean);
  await finish(jobId, done || !failed.length ? "done" : "failed", `${parts.join(". ")}.`);
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { ...cors, "content-type": "application/json" } });
}
