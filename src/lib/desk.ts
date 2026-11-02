import type { Tables } from "@/integrations/supabase/types";
import { supabase } from "@/integrations/supabase/client";
import { db } from "@/lib/db";
import type { Tone } from "@/components/desk/kit";

export type Prospect = Tables<"prospects">;
export type University = Tables<"universities">;
export type QueueItem = Tables<"dm_queue">;
export type Conversation = Tables<"conversations">;
export type Message = Tables<"messages">;
export type Job = Tables<"jobs">;
export type Advisor = Tables<"advisors">;

export type Stage = Prospect["stage"];
export type Fit = NonNullable<Prospect["fit"]>;

export const STAGE_LABEL: Record<Stage, string> = {
  sourced: "Sourced",
  qualified: "Qualified",
  queued: "Opener drafted",
  sent: "Messaged",
  replied: "Replied",
  interested: "Interested",
  applied: "Applied",
  onboarded: "Onboarded",
  active: "Active advisor",
  declined: "Not interested",
  unreachable: "Unreachable",
  opted_out: "Opted out",
};

export const STAGE_TONE: Record<Stage, Tone> = {
  sourced: "muted",
  qualified: "violet",
  queued: "gold",
  sent: "neutral",
  replied: "magenta",
  interested: "success",
  applied: "success",
  onboarded: "success",
  active: "success",
  declined: "danger",
  unreachable: "muted",
  opted_out: "danger",
};

export const STAGE_MEANING: Record<Stage, string> = {
  sourced: "Found, not yet judged a good fit. A person can qualify them.",
  qualified: "Strong or good fit. Waiting for an opener to be written.",
  queued: "An opener is written, waiting in the Queue to be sent.",
  sent: "First message sent, waiting on a reply.",
  replied: "They wrote back. Carry on in the app they replied in.",
  interested: "They want in. Send the application link.",
  applied: "Application received.",
  onboarded: "Approved and set up.",
  active: "A live advisor with a code.",
  declined: "Said no. Never contacted again.",
  unreachable: "Could not be messaged.",
  opted_out: "Asked not to be contacted. Blocked for good.",
};

export const STAGES = Object.keys(STAGE_LABEL) as Stage[];

export const FIT_LABEL: Record<Fit, string> = { strong: "Strong fit", good: "Good fit", possible: "Possible fit", no: "Not a fit" };
export const FIT_TONE: Record<Fit, Tone> = { strong: "success", good: "violet", possible: "gold", no: "muted" };

export const INTENT_LABEL: Record<string, string> = {
  interested: "Interested",
  question: "Has a question",
  not_interested: "Not interested",
  other: "Other",
  needs_human: "Needs a human",
};
export const INTENT_TONE: Record<string, Tone> = { interested: "success", question: "violet", not_interested: "danger", other: "muted", needs_human: "gold" };

export const JOB_LABEL: Record<Job["kind"], string> = {
  source: "Find students",
  draft_openers: "Write openers",
  sync: "Check the inbox",
};

/** When each ambassador last signed in and last opened the portal, by advisor id. Team only; empty if it can't be read. */
export async function ambassadorSignIns() {
  const { data } = await db.rpc("ambassador_sign_ins");
  const rows = (data ?? []) as {
    advisor_id: string;
    last_sign_in_at: string | null;
    last_portal_at: string | null;
  }[];
  return new Map(rows.map((r) => [r.advisor_id, r]));
}

/** The most recent of some timestamps, or null if there are none. */
export function latest(...at: (string | null | undefined)[]): string | null {
  const times = at.filter((x): x is string => !!x);
  return times.length ? times.reduce((a, b) => (Date.parse(a) >= Date.parse(b) ? a : b)) : null;
}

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

/** Queue statuses that still need a person to send them (approved and sending are from before the engine went). */
export const TO_SEND: QueueItem["status"][] = ["draft", "approved", "sending"];

/** Calls one of the desk's edge functions and surfaces its own error text, not just "non-2xx status". */
export async function callFunction<T>(name: string, body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke(name, { body });
  if (error) {
    let message = error.message;
    try {
      const got = await (error as { context?: Response }).context?.json();
      if (got?.error) message = got.error;
    } catch {
      // keep the generic message
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

/** The handle to show and link for a prospect, whichever platform they're on (Instagram, TikTok or both). */
export function handleOf(p: Pick<Prospect, "platform" | "ig_username" | "tiktok_username" | "followers" | "tiktok_followers">) {
  const tiktok = p.platform === "tiktok" || (!p.ig_username && !!p.tiktok_username);
  const handle = (tiktok ? p.tiktok_username : p.ig_username) ?? p.ig_username ?? p.tiktok_username ?? "";
  return {
    handle,
    tiktok,
    label: tiktok ? "TikTok" : "Instagram",
    followers: tiktok ? p.tiktok_followers : p.followers,
    url: tiktok ? `https://www.tiktok.com/@${handle}` : `https://instagram.com/${handle}`,
  };
}

/** Seed accounts or hashtags as typed: commas, new lines or spaces all separate (handles never contain spaces). */
export function splitList(value: string): string[] {
  return value
    .split(/[\s,]+/)
    .map((s) => s.trim().replace(/^[@#]/, ""))
    .filter(Boolean);
}
