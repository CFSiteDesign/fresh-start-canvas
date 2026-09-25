import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";

export type Prospect = Tables<"prospects">;
export type University = Tables<"universities">;
export type QueueItem = Tables<"dm_queue">;
export type Conversation = Tables<"conversations">;
export type Message = Tables<"messages">;
export type Job = Tables<"jobs">;
export type Account = Tables<"ig_accounts">;
export type Advisor = Tables<"advisors">;

export type Stage = Prospect["stage"];
export type Fit = NonNullable<Prospect["fit"]>;

export const STAGE_LABEL: Record<Stage, string> = {
  sourced: "Sourced",
  qualified: "Qualified",
  queued: "Opener drafted",
  sent: "Message sent",
  replied: "Replied",
  interested: "Interested",
  applied: "Applied",
  onboarded: "Onboarded",
  active: "Active advisor",
  declined: "Not interested",
  unreachable: "Unreachable",
  opted_out: "Opted out",
};

export const STAGES = Object.keys(STAGE_LABEL) as Stage[];

export const FIT_LABEL: Record<Fit, string> = {
  strong: "Strong fit",
  good: "Good fit",
  possible: "Possible fit",
  no: "Not a fit",
};

export const INTENT_LABEL: Record<string, string> = {
  interested: "Interested",
  question: "Has a question",
  not_interested: "Not interested",
  other: "Other",
  needs_human: "Needs a human",
};

export const JOB_LABEL: Record<Job["kind"], string> = {
  source: "Find students",
  draft_openers: "Write openers",
  sync: "Check the inbox",
};

export function timeAgo(iso: string | null | undefined): string {
  if (!iso) return "never";
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.round(s)}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}

export function shortDate(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleString("en-AU", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

// Mirrors engine/uni/guards.py so the desk shows the same cap the engine uses.
const RAMP: readonly [number, number, number, number] = [10, 20, 30, 40];

export function warmup(account: Account | null | undefined) {
  if (!account) return { day: 0, week: 1, cap: RAMP[0] };
  if (!account.warmup_started_at) return { day: 0, week: 1, cap: Math.min(RAMP[0], account.daily_cap) };
  const start = new Date(account.warmup_started_at + "T00:00:00");
  const day = Math.floor((Date.now() - start.getTime()) / 86400000) + 1;
  const week = Math.max(1, Math.floor((day - 1) / 7) + 1);
  const ramp = RAMP[Math.min(week, RAMP.length) - 1] ?? RAMP[3];
  const cap = Math.min(ramp, account.daily_cap);
  return { day, week, cap };
}

export function engineAlive(account: Account | null | undefined): boolean {
  if (!account?.last_seen_at) return false;
  return Date.now() - new Date(account.last_seen_at).getTime() < 120000;
}

export async function queueJob(kind: Job["kind"], params: Record<string, unknown> = {}) {
  const { error } = await supabase.from("jobs").insert({ kind, params: params as never });
  if (error) throw error;
}

export function initials(name: string | null | undefined, fallback: string): string {
  const src = (name || fallback || "?").trim();
  const parts = src.split(/\s+/).filter(Boolean);
  const first = parts[0]?.charAt(0) ?? "";
  const second = parts[1]?.charAt(0) ?? "";
  if (parts.length >= 2) return (first + second).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}

export function splitList(value: string): string[] {
  return value
    .split(/[,\n]/)
    .map((s) => s.trim().replace(/^[@#]/, ""))
    .filter(Boolean);
}
