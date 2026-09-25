import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useAccount } from "@/components/desk/shell";
import { Avatar, Empty, PageHeader, Pill } from "@/components/desk/ui";
import { initials, shortDate, timeAgo, warmup, type Prospect, type QueueItem } from "@/lib/desk";
import { useAuth } from "@/lib/auth";
import { useLiveTables } from "@/lib/realtime";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_desk/queue")({
  component: Queue,
});

type Row = QueueItem & { prospects: Pick<Prospect, "ig_username" | "full_name" | "profile_pic_url" | "fit_reason"> | null };

const TABS = [
  { key: "draft", label: "Waiting for you" },
  { key: "approved", label: "Approved, sending" },
  { key: "sent", label: "Sent" },
  { key: "failed", label: "Failed" },
] as const;

function Queue() {
  const queryClient = useQueryClient();
  const { session } = useAuth();
  const { data: account } = useAccount();
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>("draft");
  const [edits, setEdits] = useState<Record<string, string>>({});

  useLiveTables(["dm_queue"], [["queue"]]);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["queue", tab],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("dm_queue")
        .select("*, prospects(ig_username, full_name, profile_pic_url, fit_reason)")
        .eq("status", tab)
        .order(tab === "sent" ? "sent_at" : "created_at", { ascending: tab !== "sent" })
        .limit(200);
      if (error) throw error;
      return data as Row[];
    },
  });

  const { data: counts } = useQuery({
    queryKey: ["queue", "counts"],
    queryFn: async () => {
      const out: Record<string, number> = {};
      for (const t of TABS) {
        const { count } = await supabase.from("dm_queue").select("id", { count: "exact", head: true }).eq("status", t.key);
        out[t.key] = count ?? 0;
      }
      return out;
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
  }

  function approveAll() {
    if (!rows?.length) return;
    if (warmup(account).week <= 1) {
      toast.error("Approve all unlocks after the first warm-up week. Approve one at a time for now.");
      return;
    }
    patch.mutate({ ids: rows.map((r) => r.id), fields: { status: "approved", approved_at: new Date().toISOString(), approved_by: session?.user.id ?? null } });
  }

  const w = warmup(account);

  return (
    <>
      <PageHeader
        title="Queue"
        blurb={`Every message the engine wants to send. Nothing goes out until someone approves it. Today: ${account?.sent_today ?? 0} of ${w.cap} sent.`}
        actions={
          tab === "draft" && (
            <Button variant="outline" onClick={approveAll} disabled={!rows?.length || patch.isPending}>
              Approve all
            </Button>
          )
        }
      />
      <div className="mb-4 flex flex-wrap gap-1">
        {TABS.map((t) => (
          <button key={t.key} type="button" onClick={() => setTab(t.key)} className={cn("rounded-md px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground", tab === t.key && "bg-secondary text-foreground")}>
            {t.label}
            {counts?.[t.key] != null && <span className="ml-2 text-xs tabular-nums">{counts[t.key]}</span>}
          </button>
        ))}
      </div>

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading</p>
      ) : !rows?.length ? (
        <Empty title={tab === "draft" ? "Nothing waiting" : "Nothing here"} blurb={tab === "draft" ? "Press Write openers on the Prospects page when there are qualified students." : undefined} />
      ) : (
        <ul className="flex flex-col gap-3">
          {rows.map((row) => {
            const value = edits[row.id] ?? row.body;
            return (
              <li key={row.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex items-start gap-3">
                  <Avatar src={row.prospects?.profile_pic_url} text={initials(row.prospects?.full_name, row.prospects?.ig_username ?? "?")} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-medium">
                        @{row.prospects?.ig_username ?? "unknown"}
                        {row.prospects?.full_name && <span className="ml-2 font-normal text-muted-foreground">{row.prospects.full_name}</span>}
                      </p>
                      <Pill>{row.kind === "opener" ? "First message" : row.kind === "followup" ? "Follow-up" : "Reply"}</Pill>
                      <span className="ml-auto text-xs text-muted-foreground">{row.sent_at ? `Sent ${shortDate(row.sent_at)}` : timeAgo(row.created_at)}</span>
                    </div>
                    {row.prospects?.fit_reason && <p className="mt-1 text-xs text-muted-foreground">{row.prospects.fit_reason}</p>}
                    {tab === "draft" ? (
                      <Textarea className="mt-3 min-h-24 text-sm" value={value} onChange={(e) => setEdits({ ...edits, [row.id]: e.target.value })} />
                    ) : (
                      <p className="mt-3 whitespace-pre-wrap text-sm">{row.body}</p>
                    )}
                    {row.error && <p className="mt-2 text-xs text-bad">{row.error}</p>}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {tab === "draft" && (
                        <>
                          <Button size="sm" onClick={() => approve(row)} disabled={patch.isPending}>
                            Approve
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => patch.mutate({ ids: [row.id], fields: { status: "cancelled" } })}>
                            Drop
                          </Button>
                          <span className={cn("ml-auto text-xs tabular-nums", value.length > 300 && row.kind !== "reply" ? "text-bad" : "text-muted-foreground")}>{value.length} characters</span>
                        </>
                      )}
                      {tab === "approved" && (
                        <Button size="sm" variant="outline" onClick={() => patch.mutate({ ids: [row.id], fields: { status: "draft", approved_at: null } })}>
                          Hold
                        </Button>
                      )}
                      {tab === "failed" && (
                        <Button size="sm" variant="outline" onClick={() => patch.mutate({ ids: [row.id], fields: { status: "draft", error: null } })}>
                          Back to drafts
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
