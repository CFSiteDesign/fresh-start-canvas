import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { Avatar, Btn, Empty, Headline, Icon, Panel, Pending, Segmented, Skeleton, Tag, cn, toast } from "@/components/desk/kit";
import { TO_SEND, handleOf, shortDate, timeAgo, type Prospect, type QueueItem } from "@/lib/desk";
import { useAuth } from "@/lib/auth";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/queue")({
  component: Queue,
});

type Row = QueueItem & { prospects: Pick<Prospect, "platform" | "ig_username" | "tiktok_username" | "followers" | "tiktok_followers" | "full_name" | "profile_pic_url" | "fit_reason" | "opt_out"> | null };

// Nothing here sends anything: a person copies each message, sends it from the TikTok or Instagram app, and marks it sent.
const TABS = [
  ["to_send", "To send", "Written and waiting. Copy one, send it from the app, then mark it sent.", TO_SEND],
  ["sent", "Sent", "Sent by hand from TikTok or Instagram.", ["sent"]],
  ["dropped", "Not sent", "Dropped, so they won't be messaged.", ["cancelled", "failed"]],
] as const satisfies readonly (readonly [string, string, string, readonly QueueItem["status"][]])[];
type Tab = (typeof TABS)[number][0];
const statusesOf = (tab: Tab) => [...TABS.find((t) => t[0] === tab)![3]];

function Queue() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const [tab, setTab] = useState<Tab>("to_send");
  const [edits, setEdits] = useState<Record<string, string>>({});

  useLiveTables(["dm_queue"], [["queue"]]);

  const rowsQ = useQuery({
    queryKey: ["queue", tab],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dm_queue")
        .select("*, prospects(platform, ig_username, tiktok_username, followers, tiktok_followers, full_name, profile_pic_url, fit_reason, opt_out)")
        .in("status", statusesOf(tab))
        .order(tab === "sent" ? "sent_at" : "created_at", { ascending: tab === "to_send" })
        .limit(200);
      if (error) throw error;
      return data as Row[];
    },
  });
  const rows = rowsQ.data;

  const { data: counts } = useQuery({
    queryKey: ["queue", "counts"],
    queryFn: async () => {
      const midnight = new Date();
      midnight.setHours(0, 0, 0, 0);
      const got = await Promise.all([
        ...TABS.map(([key]) => supabase.from("dm_queue").select("id", { count: "exact", head: true }).in("status", statusesOf(key))),
        supabase.from("dm_queue").select("id", { count: "exact", head: true }).eq("status", "sent").gte("sent_at", midnight.toISOString()),
      ]);
      return { tabs: Object.fromEntries(TABS.map(([key], i) => [key, got[i]?.count ?? 0])) as Partial<Record<Tab, number>>, today: got[TABS.length]?.count ?? 0 };
    },
  });

  const patch = useMutation({
    mutationFn: async ({ row, fields, stage }: { row: Row; fields: Partial<QueueItem>; stage?: { to: Prospect["stage"]; from: Prospect["stage"][] } | undefined }) => {
      const { error } = await supabase.from("dm_queue").update(fields).eq("id", row.id);
      if (error) throw error;
      if (stage) {
        const { error: e2 } = await supabase.from("prospects").update({ stage: stage.to }).eq("id", row.prospect_id).in("stage", stage.from);
        if (e2) throw e2;
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["queue"] });
      void queryClient.invalidateQueries({ queryKey: ["prospects"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const textOf = (row: Row) => (edits[row.id] ?? row.body).trim();
  function problemWith(row: Row, body: string) {
    if (!body) return "The message is empty.";
    if (row.kind !== "reply" && body.length > 300) return "First messages stay under 300 characters.";
    if (row.kind !== "reply" && /https?:\/\/|www\.|\.com/i.test(body)) return "No links in a first message.";
    return null;
  }

  async function copy(row: Row) {
    const body = textOf(row);
    const problem = problemWith(row, body);
    if (problem) return toast.error(problem);
    try {
      await navigator.clipboard.writeText(body);
      toast.success(`Copied. Paste it into a message to @${row.prospects ? handleOf(row.prospects).handle : "them"}.`);
    } catch {
      toast.error("Couldn't copy. Select the text and copy it by hand.");
    }
  }

  function markSent(row: Row) {
    const body = textOf(row);
    const problem = problemWith(row, body);
    if (problem) return toast.error(problem);
    const now = new Date().toISOString();
    patch.mutate(
      { row, fields: { body, status: "sent", sent_at: now, approved_at: row.approved_at ?? now, approved_by: session?.user.id ?? null, error: null }, stage: { to: "sent", from: ["sourced", "qualified", "queued"] } },
      { onSuccess: () => toast.success(`Marked as sent to @${row.prospects ? handleOf(row.prospects).handle : "them"}.`) },
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Queue" sub={`First messages, written for you. Copy one, send it from TikTok or Instagram, then mark it sent.${counts ? ` ${counts.today} sent today.` : ""}`} />
        <Segmented id="queue" tour="queue-tabs" value={tab} onChange={setTab} options={TABS.map(([k, l, t]) => ({ value: k, label: l, tip: t, count: counts?.tabs[k] }))} />
      </div>

      {!rows ? (
        <Pending query={rowsQ} boxed><QueueSkeleton /></Pending>
      ) : !rows.length ? (
        <Panel><Empty text={tab === "to_send" ? "Nothing to send" : "Nothing here"} hint={tab === "to_send" ? "When there are qualified students, press Write openers on the Prospects page." : undefined} /></Panel>
      ) : (
        <div className="space-y-4">
          {rows.map((row) => {
            const value = edits[row.id] ?? row.body;
            const over = row.kind !== "reply" && value.trim().length > 300;
            const h = row.prospects ? handleOf(row.prospects) : null;
            const blocked = !!row.prospects?.opt_out;
            return (
              <Panel key={row.id}>
                <div className="flex items-center gap-3 px-4 h-12 border-b border-line">
                  <Avatar name={row.prospects?.full_name || h?.handle || null} src={row.prospects?.profile_pic_url} size={28} />
                  <div className="min-w-0 flex-1 text-[13.5px] truncate">
                    <span className="font-medium text-ink">@{h?.handle || "unknown"}</span>
                    {h && <span className="ml-1.5 text-[11px] text-muted">on {h.label}</span>}
                    {row.prospects?.full_name && <span className="ml-2 text-secondary">{row.prospects.full_name}</span>}
                  </div>
                  {row.kind !== "opener" && <Tag tone={row.kind === "reply" ? "magenta" : "gold"}>{row.kind === "followup" ? "Follow-up" : "Reply"}</Tag>}
                  <span className="text-[12px] text-muted tabular-nums">{row.sent_at ? shortDate(row.sent_at) : timeAgo(row.created_at)}</span>
                </div>
                <div className="p-4 space-y-3">
                  {blocked && tab === "to_send" && <div className="text-[12.5px] text-danger">Marked never contact. Don't send this.</div>}
                  {row.prospects?.fit_reason && <div className="text-[12.5px] text-secondary">{row.prospects.fit_reason}</div>}
                  {tab === "to_send" && !blocked ? (
                    <textarea className="input text-[14px] leading-[1.6]" rows={4} value={value} onChange={(e) => setEdits({ ...edits, [row.id]: e.target.value })} aria-label={`Message to @${h?.handle ?? "them"}`} />
                  ) : (
                    <p className="text-[14px] leading-[1.6] text-ink whitespace-pre-wrap">{row.body}</p>
                  )}
                  {row.error && <div className={cn("text-[12.5px]", tab === "dropped" ? "text-secondary" : "text-danger")}>{row.error}</div>}
                  {tab === "dropped" && !row.error && <div className="text-[12.5px] text-secondary">Dropped.</div>}
                  <div className="flex items-center gap-2 flex-wrap" data-tour={tab === "to_send" && !blocked ? "send-actions" : undefined}>
                    {tab === "to_send" && !blocked && (
                      <>
                        <Btn onClick={() => copy(row)} disabled={over} tip="Copies the message, with your edits."><Icon name="copy" />Copy</Btn>
                        {h && <a href={h.url} target="_blank" rel="noreferrer" className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2">Open {h.label}<Icon name="external" className="w-3.5 h-3.5" /></a>}
                        <Btn variant="primary" onClick={() => markSent(row)} disabled={patch.isPending || over} tip="Once you've sent it from the app. Moves them to Messaged.">Mark as sent</Btn>
                        <Btn variant="ghost" onClick={() => patch.mutate({ row, fields: { status: "cancelled" } })} disabled={patch.isPending} tip="Drops the message. Nothing is sent and no new one is written for them.">Drop</Btn>
                        <span className={cn("ml-auto text-[12px] tabular-nums", over ? "text-danger" : "text-muted")}>{value.trim().length} of 300</span>
                      </>
                    )}
                    {tab === "to_send" && blocked && <Btn size="sm" onClick={() => patch.mutate({ row, fields: { status: "cancelled", error: "Marked never contact." } })} disabled={patch.isPending}>Drop</Btn>}
                    {tab === "sent" && <Btn size="sm" variant="ghost" onClick={() => patch.mutate({ row, fields: { status: "draft", sent_at: null }, stage: { to: "queued", from: ["sent"] } })} disabled={patch.isPending} tip="Marked by mistake? Puts it back in To send.">Undo</Btn>}
                    {tab === "dropped" && !blocked && <Btn size="sm" onClick={() => patch.mutate({ row, fields: { status: "draft", error: null } })} disabled={patch.isPending} tip="Puts it back in To send.">Back to To send</Btn>}
                  </div>
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Queue cards in skeleton: the header strip, the message box, the buttons. */
function QueueSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      {[0, 1].map((i) => (
        <Panel key={i}>
          <div className="flex items-center gap-3 px-4 h-12 border-b border-line">
            <Skeleton className="h-7 w-7 rounded-[10px] shrink-0" />
            <Skeleton className={cn("h-3", i ? "w-44" : "w-56")} />
            <Skeleton className="ml-auto h-[22px] w-24 rounded-full" />
          </div>
          <div className="p-4 space-y-3">
            <Skeleton className="h-3 w-[46%]" />
            <Skeleton className="h-[112px] w-full rounded-md" />
            <div className="flex items-center gap-2"><Skeleton className="h-8 w-20 rounded-md" /><Skeleton className="h-8 w-28 rounded-md" /><Skeleton className="h-8 w-28 rounded-md" /></div>
          </div>
        </Panel>
      ))}
    </div>
  );
}
