import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";

import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useAccount } from "@/components/desk/shell";
import { Empty, PageHeader, Panel, Pill, Stat } from "@/components/desk/ui";
import { JOB_LABEL, engineAlive, queueJob, shortDate, timeAgo, warmup, type Job } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/engine")({
  component: Engine,
});

function Engine() {
  const queryClient = useQueryClient();
  const { data: account } = useAccount();
  const [openJob, setOpenJob] = useState<string | null>(null);

  useLiveTables(["jobs"], [["jobs"]]);

  const { data: jobs } = useQuery({
    queryKey: ["jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*").order("created_at", { ascending: false }).limit(40);
      if (error) throw error;
      return data as Job[];
    },
    refetchInterval: 15000,
  });

  const run = useMutation({
    mutationFn: ({ kind, params }: { kind: Job["kind"]; params?: Record<string, unknown> }) => queueJob(kind, params),
    onSuccess: (_d, v) => toast.success(`${JOB_LABEL[v.kind]} queued. The engine picks it up within a minute.`),
    onError: (e) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async (status: "active" | "paused") => {
      if (!account) return;
      const { error } = await supabase.from("ig_accounts").update({ status, status_reason: status === "paused" ? "Paused from the desk" : null, cooldown_until: null }).eq("id", account.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["account"] }),
    onError: (e) => toast.error(e.message),
  });

  const alive = engineAlive(account);
  const w = warmup(account);

  return (
    <>
      <PageHeader
        title="Engine"
        blurb="The worker that runs the Instagram account. It only ever sends what the queue has approved."
        actions={
          <>
            <Button variant="outline" onClick={() => run.mutate({ kind: "sync" })} disabled={run.isPending}>
              Check the inbox now
            </Button>
            <Button variant="outline" onClick={() => run.mutate({ kind: "draft_openers", params: { limit: 30 } })} disabled={run.isPending}>
              Write openers
            </Button>
            {account && account.status === "active" ? (
              <Button variant="outline" className="text-bad" onClick={() => setStatus.mutate("paused")}>
                Pause sending
              </Button>
            ) : account ? (
              <Button onClick={() => setStatus.mutate("active")}>Resume sending</Button>
            ) : null}
          </>
        }
      />

      {!account ? (
        <Empty title="The engine has not connected yet" blurb="Start it on the machine that holds the Instagram session. It registers the account here on its first heartbeat." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Stat label="Worker" value={alive ? "Online" : "Offline"} hint={`Last heartbeat ${timeAgo(account.last_seen_at)}`} tone={alive ? "ok" : "bad"} />
            <Stat
              label="Account"
              value={account.status === "active" ? "Sending" : account.status === "cooldown" ? "Cooling down" : account.status === "paused" ? "Paused" : "Logged out"}
              hint={account.status_reason ?? (account.cooldown_until ? `Until ${shortDate(account.cooldown_until)}` : `@${account.username}`)}
              tone={account.status === "active" ? "ok" : account.status === "cooldown" ? "warn" : "bad"}
            />
            <Stat label="Sent today" value={`${account.sent_today} of ${w.cap}`} hint={account.last_sent_at ? `Last send ${timeAgo(account.last_sent_at)}` : "Nothing sent yet"} />
            <Stat label="Warm-up" value={account.warmup_started_at ? `Week ${w.week}` : "Not started"} hint={account.warmup_started_at ? `Day ${w.day}. Caps: 10, 20, 30, then 40 a day.` : "Starts on the first real send."} />
          </div>

          {account.status === "paused" && account.status_reason && !account.status_reason.startsWith("Paused from") && (
            <div className="mt-4 rounded-xl border border-bad/40 bg-bad/10 p-4 text-sm">
              <p className="font-medium text-bad">Instagram pushed back and the engine stopped itself.</p>
              <p className="mt-1 text-muted-foreground">{account.status_reason}</p>
              <p className="mt-2 text-xs text-muted-foreground">Open the account in the Instagram app, clear any challenge or notice, wait a few hours, then press Resume sending.</p>
            </div>
          )}

          <Panel title="Recent runs" blurb="What the engine was asked to do and how it went." className="mt-6">
            {!jobs?.length ? (
              <p className="text-sm text-muted-foreground">Nothing yet.</p>
            ) : (
              <ul className="divide-y divide-border">
                {jobs.map((j) => (
                  <li key={j.id} className="py-3">
                    <button type="button" className="flex w-full items-center gap-3 text-left" onClick={() => setOpenJob(openJob === j.id ? null : j.id)}>
                      <span className="text-sm font-medium">{JOB_LABEL[j.kind]}</span>
                      <Pill tone={j.status === "done" ? "ok" : j.status === "failed" ? "bad" : j.status === "running" ? "accent" : "neutral"}>{j.status === "running" ? "running" : j.status === "queued" ? "waiting" : j.status}</Pill>
                      <span className="ml-auto text-xs text-muted-foreground">{timeAgo(j.created_at)}</span>
                    </button>
                    {j.summary && <p className="mt-1 text-sm text-muted-foreground">{j.summary}</p>}
                    {openJob === j.id && Array.isArray(j.log) && j.log.length > 0 && (
                      <ol className="mt-2 max-h-64 overflow-y-auto rounded-md bg-background p-3 font-mono text-[11px] text-muted-foreground">
                        {(j.log as { t: string; line: string }[]).map((l, i) => (
                          <li key={i}>
                            <span className="opacity-60">{shortDate(l.t)}</span> {l.line}
                          </li>
                        ))}
                      </ol>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </>
      )}
    </>
  );
}
