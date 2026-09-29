import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/desk/shell";
import { Avatar, Btn, Empty, Headline, Panel, Pending, Segmented, Skeleton, SkeletonInline, Tag, cn, toast } from "@/components/desk/kit";
import { capLabel, handleOf, shortDate, timeAgo, type Prospect, type QueueItem } from "@/lib/desk";
import { useAuth } from "@/lib/auth";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/queue")({
  component: Queue,
});

type Row = QueueItem & { prospects: Pick<Prospect, "platform" | "ig_username" | "tiktok_username" | "followers" | "tiktok_followers" | "full_name" | "profile_pic_url" | "fit_reason"> | null };

const TABS = [
  ["draft", "Waiting for you", "Drafts, not sent yet. Approve, edit or drop each one."],
  ["approved", "Approved", "Going out one at a time in sending hours."],
  ["sent", "Sent", "Delivered to their inbox or requests folder."],
  ["failed", "Failed", "Instagram refused or the account was paused mid-send."],
  ["cancelled", "Not sent", "Dropped, or held back because the account was already talking to them."],
] as const;
type Tab = (typeof TABS)[number][0];

function Queue() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { data: account } = useAccount();
  const [tab, setTab] = useState<Tab>("draft");
  const [edits, setEdits] = useState<Record<string, string>>({});

  useLiveTables(["dm_queue"], [["queue"]]);

  const rowsQ = useQuery({
    queryKey: ["queue", tab],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dm_queue")
        .select("*, prospects(platform, ig_username, tiktok_username, followers, tiktok_followers, full_name, profile_pic_url, fit_reason)")
        .eq("status", tab)
        .order(tab === "sent" ? "sent_at" : "created_at", { ascending: tab !== "sent" })
        .limit(200);
      if (error) throw error;
      return data as Row[];
    },
  });
  const rows = rowsQ.data;

  const { data: counts } = useQuery({
    queryKey: ["queue", "counts"],
    queryFn: async () => {
      const got = await Promise.all(TABS.map(([key]) => supabase.from("dm_queue").select("id", { count: "exact", head: true }).eq("status", key)));
      return Object.fromEntries(TABS.map(([key], i) => [key, got[i]?.count ?? 0])) as Partial<Record<Tab, number>>;
    },
  });

  const patch = useMutation({
    mutationFn: async ({ ids, fields }: { ids: string[]; fields: Partial<QueueItem> }) => {
      const { error } = await supabase.from("dm_queue").update(fields).in("id", ids);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["queue"] }),
    onError: (e) => toast.error(e.message),
  });

  function approve(row: Row) {
    const body = (edits[row.id] ?? row.body).trim();
    const problem = !body
      ? "The message is empty."
      : row.kind !== "reply" && body.length > 300
        ? "Openers stay under 300 characters."
        : row.kind !== "reply" && /https?:\/\/|www\.|\.com/i.test(body)
          ? "No links in a first message, Instagram flags them."
          : null;
    if (problem) {
      toast.error(problem);
      return;
    }
    patch.mutate({ ids: [row.id], fields: { body, status: "approved", approved_at: new Date().toISOString(), approved_by: session?.user.id ?? null } });
    toast.success("Approved. It goes out in the next free slot.");
  }

  function approveAll() {
    if (!rows?.length) return;
    patch.mutate({ ids: rows.map((r) => r.id), fields: { status: "approved", approved_at: new Date().toISOString(), approved_by: session?.user.id ?? null } });
    toast.success(`${rows.length} approved.`);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Queue" sub={<>Every message the engine wants to send. Nothing goes out without a yes. {account === undefined ? <SkeletonInline width="7.5rem" /> : `Today ${account?.sent_today ?? 0} sent, ${capLabel(account)}.`}</>} />
        <div className="flex items-center gap-2 min-w-0 max-w-full">
          <Segmented id="queue" value={tab} onChange={setTab} options={TABS.map(([k, l, t]) => ({ value: k, label: l, tip: t, count: counts?.[k] }))} />
          {tab === "draft" && (
            <Btn onClick={approveAll} disabled={!rows?.length || patch.isPending} tip="Approve every draft. Sent one at a time." tipAlign="right">Approve all</Btn>
          )}
        </div>
      </div>

      {!rows ? (
        <Pending query={rowsQ} boxed><QueueSkeleton /></Pending>
      ) : !rows.length ? (
        <Panel><Empty text={tab === "draft" ? "Nothing waiting for you" : "Nothing here"} hint={tab === "draft" ? "When there are qualified students, press Write openers on the Prospects page." : undefined} /></Panel>
      ) : (
        <div className="space-y-4">
          {rows.map((row) => {
            const value = edits[row.id] ?? row.body;
            const over = row.kind !== "reply" && value.length > 300;
            return (
              <Panel key={row.id}>
                <div className="flex items-center gap-3 px-4 h-12 border-b border-line">
                  <Avatar name={row.prospects?.full_name || (row.prospects ? handleOf(row.prospects).handle : null)} src={row.prospects?.profile_pic_url} size={28} />
                  <div className="min-w-0 flex-1 text-[13.5px] truncate">
                    <span className="font-medium text-ink">@{row.prospects ? handleOf(row.prospects).handle || "unknown" : "unknown"}</span>
                    {row.prospects && <span className="ml-1.5 text-[11px] text-muted">on {handleOf(row.prospects).label}</span>}
                    {row.prospects?.full_name && <span className="ml-2 text-secondary">{row.prospects.full_name}</span>}
                  </div>
                  <Tag tone={row.kind === "reply" ? "magenta" : row.kind === "followup" ? "gold" : "violet"}>{row.kind === "opener" ? "First message" : row.kind === "followup" ? "Follow-up" : "Reply"}</Tag>
                  <span className="text-[12px] text-muted tabular-nums">{row.sent_at ? shortDate(row.sent_at) : timeAgo(row.created_at)}</span>
                </div>
                <div className="p-4 space-y-3">
                  {row.prospects?.fit_reason && <div className="text-[12.5px] text-secondary">{row.prospects.fit_reason}</div>}
                  {tab === "draft" ? (
                    <textarea className="input text-[14px] leading-[1.6]" rows={4} value={value} onChange={(e) => setEdits({ ...edits, [row.id]: e.target.value })} />
                  ) : (
                    <p className="text-[14px] leading-[1.6] text-ink whitespace-pre-wrap">{row.body}</p>
                  )}
                  {row.error && <div className={cn("text-[12.5px]", tab === "cancelled" ? "text-secondary" : "text-danger")}>{row.error}</div>}
                  {tab === "cancelled" && !row.error && <div className="text-[12.5px] text-secondary">Dropped.</div>}
                  <div className="flex items-center gap-2 flex-wrap">
                    {tab === "draft" && (
                      <>
                        <Btn variant="primary" onClick={() => approve(row)} disabled={patch.isPending || over} tip="Sends this text in the next free slot.">Approve</Btn>
                        <Btn onClick={() => patch.mutate({ ids: [row.id], fields: { status: "cancelled" } })} tip="Drops the draft. The student stays qualified.">Drop</Btn>
                        <span className={cn("ml-auto text-[12px] tabular-nums", over ? "text-danger" : "text-muted")}>{value.length} of 300</span>
                      </>
                    )}
                    {tab === "approved" && <Btn size="sm" onClick={() => patch.mutate({ ids: [row.id], fields: { status: "draft", approved_at: null } })} tip="Pulls it back to drafts before it sends.">Hold</Btn>}
                    {tab === "failed" && <Btn size="sm" onClick={() => patch.mutate({ ids: [row.id], fields: { status: "draft", error: null } })}>Back to drafts</Btn>}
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
            <div className="flex items-center gap-2"><Skeleton className="h-8 w-20 rounded-md" /><Skeleton className="h-8 w-14 rounded-md" /></div>
          </div>
        </Panel>
      ))}
    </div>
  );
}
