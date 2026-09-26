import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";

import { supabase } from "@/integrations/supabase/client";
import { EngineSetup } from "@/components/desk/EngineSetup";
import { useAccount } from "@/components/desk/shell";
import { Btn, Empty, Headline, Icon, Panel, PanelHeader, Pending, Section, Skeleton, SkeletonLines, SkeletonStats, Stat, Tag, cn, toast } from "@/components/desk/kit";
import { JOB_LABEL, capFor, capLabel, engineAlive, queueJob, shortDate, timeAgo, type Job } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/engine")({
  component: Engine,
});

const JOB_TONE = { done: "success", failed: "danger", running: "violet", queued: "gold", cancelled: "muted" } as const;

function Engine() {
  const queryClient = useQueryClient();
  const accountQ = useAccount();
  const account = accountQ.data;
  const [openJob, setOpenJob] = useState<string | null>(null);

  useLiveTables(["jobs"], [["jobs"]]);

  const jobsQ = useQuery({
    queryKey: ["jobs"],
    queryFn: async () => {
      const { data, error } = await supabase.from("jobs").select("*").order("created_at", { ascending: false }).limit(40);
      if (error) throw error;
      return data as Job[];
    },
    refetchInterval: 15000,
  });
  const jobs = jobsQ.data;

  const run = useMutation({
    mutationFn: ({ kind, params }: { kind: Job["kind"]; params?: Record<string, unknown> | undefined }) => queueJob(kind, params),
    onSuccess: (_d, v) => toast.success(`${JOB_LABEL[v.kind]} queued. The engine picks it up within a minute.`),
    onError: (e) => toast.error(e.message),
  });

  const setStatus = useMutation({
    mutationFn: async (status: "active" | "paused") => {
      if (!account) return;
      const { error } = await supabase.from("ig_accounts").update({ status, status_reason: status === "paused" ? "Paused from the desk" : null, cooldown_until: null }).eq("id", account.id);
      if (error) throw error;
    },
    onSuccess: (_d, s) => {
      toast.success(s === "active" ? "Sending resumed." : "Sending paused.");
      queryClient.invalidateQueries({ queryKey: ["account"] });
    },
    onError: (e) => toast.error(e.message),
  });

  const alive = engineAlive(account);
  const cap = capFor(account);
  const pushedBack = account?.status === "paused" && account.status_reason && !account.status_reason.startsWith("Paused from");

  return (
    <div className="space-y-10">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Engine" sub="The worker that runs the Instagram account. It only ever sends what the Queue has approved." />
        <div className="flex items-center gap-2 flex-wrap">
          {account && (
            <>
              <Btn onClick={() => run.mutate({ kind: "sync" })} disabled={run.isPending} tip="Reads the inbox now, not on the next pass.">Check the inbox</Btn>
              <Btn onClick={() => run.mutate({ kind: "draft_openers", params: { limit: 30 } })} disabled={run.isPending} tip="Drafts an opener for each qualified student without one."><Icon name="spark" />Write openers</Btn>
            </>
          )}
          {account === undefined ? (
            <Skeleton className="h-8 w-[118px] rounded-md" />
          ) : account && account.status === "active" ? (
            <Btn variant="danger" onClick={() => setStatus.mutate("paused")} tip="Stops sending and inbox reads until Resume.">Pause sending</Btn>
          ) : account ? (
            <Btn variant="primary" onClick={() => setStatus.mutate("active")} tip="Lets the engine send again, inside the hours and caps." tipAlign="right">Resume sending</Btn>
          ) : null}
        </div>
      </div>

      {account === undefined && accountQ.isError ? (
        <Pending query={accountQ} boxed>{null}</Pending>
      ) : account === undefined ? (
        <>
          <Section title="Right now" sub="Heartbeat, account state, today's sends and the cap if there is one.">
            <Panel className="overflow-hidden"><SkeletonStats n={4} /></Panel>
          </Section>
          <Section title="Recent runs" sub="What the engine was asked to do and how it went, in plain English.">
            <Panel><PanelHeader title="Runs" right={<span className="text-[12px] text-muted">Click a run for its steps</span>} /><SkeletonLines rows={4} /></Panel>
          </Section>
        </>
      ) : !account ? (
        <EngineSetup account={null} />
      ) : (
        <>
          <EngineSetup account={account} />
          <Section title="Right now" sub="Heartbeat, account state, today's sends and the cap if there is one.">
            <Panel className="overflow-hidden">
              <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-line">
                <Stat label="Worker" value={alive ? "Online" : "Offline"} tone={alive ? "success" : "danger"} hint={`Last heartbeat ${timeAgo(account.last_seen_at)}`} tip="Offline after two minutes with no heartbeat." />
                <Stat
                  label="Account"
                  value={account.status === "active" ? "Sending" : account.status === "cooldown" ? "Cooling down" : account.status === "paused" ? "Paused" : "Logged out"}
                  tone={account.status === "active" ? "success" : account.status === "cooldown" ? "gold" : "danger"}
                  hint={account.status_reason ?? (account.cooldown_until ? `Until ${shortDate(account.cooldown_until)}` : `@${account.username}`)}
                  tip="Cooldown is an automatic wait. Paused needs a person."
                />
                <Stat label="Sent today" value={account.sent_today} suffix={capLabel(account)} hint={account.last_sent_at ? `Last send ${timeAgo(account.last_sent_at)}` : "Nothing sent yet"} tip="Counts first messages, follow-ups and replies together." />
                <Stat label="Daily cap" value={cap === null ? "None" : cap} hint={cap === null ? "Set one in Settings if you want a ceiling." : "Change it in Settings. 0 means no limit."} tip="No warm-up ramp. Sends everything approved." />
              </div>
            </Panel>
            {pushedBack && (
              <Panel className="border-danger/30">
                <div className="p-5">
                  <div className="text-[13.5px] font-medium text-danger">Instagram pushed back and the engine stopped itself.</div>
                  <div className="mt-1 text-[13.5px] text-ink">{account.status_reason}</div>
                  <div className="mt-2 text-[12.5px] text-secondary">Open the account in the Instagram app, clear any challenge or notice, wait a few hours, then press Resume sending.</div>
                </div>
              </Panel>
            )}
          </Section>

          <Section title="Recent runs" sub="What the engine was asked to do and how it went, in plain English.">
            <Panel>
              <PanelHeader title="Runs" right={<span className="text-[12px] text-muted">Click a run for its steps</span>} />
              {!jobs ? (
                <Pending query={jobsQ}><SkeletonLines rows={4} /></Pending>
              ) : !jobs.length ? (
                <Empty text="Nothing yet" hint="Runs appear here when you press Find students, Write openers or Check the inbox." />
              ) : (
                <div>
                  {jobs.map((j) => (
                    <div key={j.id} className={cn("border-b border-line last:border-b-0")}>
                      <button type="button" className="row" onClick={() => setOpenJob(openJob === j.id ? null : j.id)}>
                        <span className="text-[13.5px] font-medium text-ink">{JOB_LABEL[j.kind]}</span>
                        <Tag tone={JOB_TONE[j.status]}>{j.status === "running" ? "running" : j.status === "queued" ? "waiting" : j.status}</Tag>
                        <span className="min-w-0 flex-1 text-[12.5px] text-secondary truncate">{j.summary ?? ""}</span>
                        <span className="text-[12px] text-muted tabular-nums">{timeAgo(j.created_at)}</span>
                      </button>
                      {openJob === j.id && (
                        <div className="px-4 pb-4">
                          {j.summary && <p className="text-[13.5px] text-ink mb-2">{j.summary}</p>}
                          {Array.isArray(j.log) && j.log.length > 0 ? (
                            <ol className="max-h-64 overflow-y-auto rounded-md bg-surface-2 p-3 mono text-secondary space-y-0.5">
                              {(j.log as { t: string; line: string }[]).map((l, i) => <li key={i}><span className="text-muted">{shortDate(l.t)}</span> {l.line}</li>)}
                            </ol>
                          ) : (
                            <p className="text-[12.5px] text-muted">No step log for this run.</p>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </Panel>
          </Section>
        </>
      )}
    </div>
  );
}
