import { previewConcierge } from "@/lib/preview/db";
import { PREVIEW } from "@/lib/preview/mode";
import { supabase } from "@/integrations/supabase/client";

export type Thread = {
  id: string;
  user_id: string;
  advisor_id: string | null;
  mode: "direct" | "ambassador";
  title: string | null;
  status: "open" | "concluded";
  message_count: number;
  last_message_at: string | null;
  created_at: string;
};

export type ConciergeMessage = {
  id: string;
  thread_id: string;
  role: "user" | "assistant";
  body: string;
  /** `images`: how many screenshots came with a question. The pictures themselves aren't kept. */
  meta: { links?: string[]; leads?: { kind: string; id: string }[]; blocked?: string[]; rewritten?: boolean; tools?: string[]; images?: number };
  created_at: string;
};

export type Lead = {
  id: string;
  kind: "lead" | "escalation";
  status: "new" | "contacted" | "booked" | "lost" | "answered";
  user_id: string | null;
  advisor_id: string | null;
  thread_id: string | null;
  university: string | null;
  name: string | null;
  contact: string | null;
  contact_consent: boolean;
  interested_in: string | null;
  travel_window: string | null;
  group_size: string | null;
  budget: string | null;
  notes: string | null;
  question: string | null;
  told_them: string | null;
  /** Ewan's answer to an escalated question (absent until the migration is applied). */
  answer?: string | null;
  answered_at?: string | null;
  booking_link: string | null;
  created_at: string;
};

export type TripView = {
  slug: string;
  label: string;
  route: string[];
  days: number | null;
  tease_only?: boolean;
  /** Sold in private chats only: keep it out of anything public. */
  private_sale_only?: boolean;
  note?: string;
  /** Null when no departure can be booked right now. */
  from_price?: number | null;
  price_by_month?: Record<string, number>;
  bookable_departures?: number;
  trip_page?: string;
  departures?: { date: string; price: number; spots_remaining: number }[];
};

export type LinkResult =
  | { exact: true; url: string; departure: { date: string; price: number; spots_remaining: number }; note: string }
  | { exact: false; message: string; nearest: { date: string; price: number; spots_remaining: number }[] }
  | { error: string };

export async function callConcierge<T>(body: Record<string, unknown>): Promise<T> {
  if (import.meta.env.DEV && PREVIEW) {
    const r = previewConcierge(body) as { error?: string };
    if (r.error) throw new Error(r.error);
    return r as T;
  }
  const { data, error } = await supabase.functions.invoke("concierge", { body });
  if (error) {
    // Surface the function's own message rather than the generic one.
    const ctx = (error as { context?: Response }).context;
    if (ctx && typeof ctx.json === "function") {
      const j = await ctx.json().catch(() => null);
      if (j?.error) throw new Error(String(j.error));
    }
    throw new Error(error.message);
  }
  if (data?.error) throw new Error(String(data.error));
  return data as T;
}

export type Section = { title: string; body: string; kind: "internal" | "draft" | "lead" | "escalate" | "other" };

/** Splits a Concierge reply into Ewan's v4.2 sections. Text before the first header is kept as "other". */
export function parseSections(text: string): Section[] {
  const lines = text.split("\n");
  const out: Section[] = [];
  let cur: { title: string; lines: string[] } | null = null;
  const pre: string[] = [];
  for (const line of lines) {
    const m = /^#{2,4}\s+(.+?)\s*$/.exec(line);
    if (m && m[1]) {
      if (cur) out.push(finish(cur));
      cur = { title: m[1], lines: [] };
    } else if (cur) cur.lines.push(line);
    else pre.push(line);
  }
  if (cur) out.push(finish(cur));
  const lead = pre.join("\n").trim();
  return lead ? [{ title: "", body: lead, kind: "other" }, ...out] : out;
}

function finish(s: { title: string; lines: string[] }): Section {
  const t = s.title.toUpperCase();
  // "COPY: Caption", "COPY: TikTok script": something to paste somewhere, so it gets a Copy button like a draft reply.
  const copy = /^COPY:\s*/i.exec(s.title);
  if (copy) return { title: s.title.slice(copy[0].length) || "Ready to copy", body: s.lines.join("\n").trim(), kind: "draft" };
  const kind: Section["kind"] = t.startsWith("DRAFT REPLY")
    ? "draft"
    : t.startsWith("HANDOFF")
      ? "lead"
      : t.startsWith("SEND THIS")
        ? "escalate"
        : t.startsWith("MATCH") || t.startsWith("QUICK READ") || t.startsWith("READ THE ROOM") || t.startsWith("WHAT NOT TO DO") || t.startsWith("IF THEY SAY")
          ? "internal"
          : "other";
  return { title: s.title, body: s.lines.join("\n").trim(), kind };
}

/** What goes on the clipboard: no markdown, no code fences. Instagram and WhatsApp don't render them. */
export function plain(text: string): string {
  return text.replace(/```[a-z]*\n?/g, "").replace(/\*\*(.+?)\*\*/g, "$1").replace(/(^|\s)\*(\S.+?)\*(?=\s|$)/g, "$1$2").trim();
}

export function fmtDate(iso: string): string {
  return new Date(iso + "T00:00:00").toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export async function copy(text: string) {
  await navigator.clipboard.writeText(text);
}

/** A screenshot, shrunk on the phone before it's sent: the Concierge reads it once and it isn't kept. */
export type Shot = { id: string; url: string; media_type: "image/jpeg"; data: string };

export const MAX_SHOTS = 4;
// Claude reads pictures at up to about this many pixels on the long side; anything bigger is just a slower upload.
const LONG_SIDE = 1568;

/** Is this text the stand-in for a message that was only a screenshot? */
export const isShotOnly = (body: string) => /^\[(?:Screenshot|\d+ screenshots)\]$/.test(body.trim());

export function shotLabel(n: number) {
  return n === 1 ? "1 screenshot" : `${n} screenshots`;
}

export function shrinkImage(file: File): Promise<Shot> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("That isn't a picture. Add a screenshot or a photo."));
    const src = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(src);
      const scale = Math.min(1, LONG_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const g = canvas.getContext("2d");
      if (!g) return reject(new Error("Couldn't read that picture."));
      // JPEG has no see-through parts: a transparent PNG goes onto white, not black.
      g.fillStyle = "#ffffff";
      g.fillRect(0, 0, canvas.width, canvas.height);
      g.drawImage(img, 0, 0, canvas.width, canvas.height);
      const url = canvas.toDataURL("image/jpeg", 0.85);
      resolve({ id: crypto.randomUUID(), url, media_type: "image/jpeg", data: url.slice(url.indexOf(",") + 1) });
    };
    img.onerror = () => {
      URL.revokeObjectURL(src);
      reject(new Error("Couldn't open that picture. Try a screenshot (JPEG or PNG)."));
    };
    img.src = src;
  });
}
