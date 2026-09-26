import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/desk/shell";
import { Headline, Icon, Panel, PanelHeader, Pending, Ring, Section, Skeleton, SkeletonInline, SkeletonLines, SkeletonText, Tag, cn } from "@/components/desk/kit";
import { capFor, engineAlive } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/")({
  component: Desk,
});

type Filter = (q: ReturnType<ReturnType<typeof supabase.from>["select"]>) => unknown;

async function count(table: "prospects" | "dm_queue" | "conversations" | "universities", filter: Filter) {
  const { count: n, error } = (await filter(supabase.from(table).select("id", { count: "exact", head: true }))) as { count: number | null; error: Error | null };
  if (error) throw error;
  return n ?? 0;
}

function Desk() {
  const accountQ = useAccount();
  const account = accountQ.data;
  useLiveTables(["prospects", "dm_queue", "conversations"], [["overview"]]);
  const overviewQ = useQuery({
    queryKey: ["overview"],
    queryFn: async () => {
      const [qualified, drafts, approved, sent, replied, interested, unread, human, unis] = await Promise.all([
        count("prospects", (q) => q.eq("stage", "qualified")),
        count("dm_queue", (q) => q.eq("status", "draft")),
        count("dm_queue", (q) => q.eq("status", "approved")),
        count("prospects", (q) => q.eq("stage", "sent")),
        count("prospects", (q) => q.in("stage", ["replied", "interested", "applied", "onboarded", "active"])),
        count("prospects", (q) => q.eq("stage", "interested")),
        count("conversations", (q) => q.eq("unread", true)),
        count("conversations", (q) => q.eq("needs_human", true)),
        count("universities", (q) => q),
      ]);
      return { qualified, drafts, approved, sent, replied, interested, unread, human, unis };
    },
  });
  const data = overviewQ.data;
  // Everything on this page needs both, so it all waits for both: no zeros or "not set up" first.
  const ready = data !== undefined && account !== undefined;

  const cap = capFor(account);
  const sent = account?.sent_today ?? 0;
  const alive = engineAlive(account);
  const engineWord = !account ? "Not set up" : !alive ? "Offline" : account.status === "active" ? "Running" : account.status === "cooldown" ? "Cooling down" : "Paused";

  return (
    <div className="space-y-10">
      <div className="flex items-end justify-between gap-6 flex-wrap">
        <Headline title="Desk" sub={account === undefined ? (accountQ.isError ? "Couldn't read the Instagram account just now. It retries by itself." : <SkeletonInline width="min(26rem, 70vw)" />) : account ? `Messaging as @${account.username}. Nothing leaves without an approval.` : "No Instagram account connected yet. The engine registers it on its first heartbeat."} />
        <div className="flex items-center gap-2">
          {account && account.status === "paused" && <Tag tone="danger" tip={account.status_reason ?? undefined}>Paused</Tag>}
          {account && account.status === "cooldown" && <Tag tone="gold" tip={account.status_reason ?? undefined}>Cooling down</Tag>}
        </div>
      </div>

      <Section title="Today" sub="Where the programme stands right now.">
        {!ready ? (
          <Pending query={[overviewQ, accountQ]} boxed><TodaySkeleton /></Pending>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="widget col-span-2 row-span-2 flex items-center gap-6">
              <Ring value={sent} max={cap ?? 0} size={120} stroke={11} tone="gold">
                <span className="text-[26px] font-semibold tabular-nums leading-none text-ink">{sent}</span>
                <span className="text-[11.5px] text-muted mt-1">{cap === null ? "no limit" : `of ${cap}`}</span>
              </Ring>
              <div className="min-w-0">
                <div className="widget-label">Sent today</div>
                <div className="mt-1 text-[15px] font-medium text-ink">{cap === null ? "No daily limit" : `Cap of ${cap} a day`}</div>
                <div className="mt-1 text-[12.5px] text-secondary">Sends are spaced by the gap in Settings. {data.approved > 0 ? `${data.approved} approved and waiting for a slot.` : "Nothing approved is waiting."}</div>
              </div>
            </div>
            <Widget label="Waiting for you" value={data.drafts} sub="first messages to approve" to="/queue" tone={data.drafts > 0 ? "gold" : undefined} />
            <Widget label="Replied" value={data.replied} sub={`${data.interested} interested`} to="/inbox" tone={data.interested > 0 ? "success" : undefined} />
            <Widget label="Qualified" value={data.qualified} sub="students with no opener yet" to="/prospects" />
            <Widget label="Engine" value={engineWord} sub={account?.status_reason ?? (alive ? "heartbeat fine" : "no heartbeat")} to="/engine" tone={!account || !alive ? "danger" : account.status === "active" ? "success" : "gold"} small />
          </div>
        )}
      </Section>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-6 items-start">
        <Panel>
          <PanelHeader title="Needs a person" tip="Things the engine will not do on its own." />
          {!ready ? (
            <Pending query={[overviewQ, accountQ]}><SkeletonLines rows={4} /></Pending>
          ) : (
            <div>
              <NeedRow n={data.drafts} label="first messages to approve" to="/queue" />
              <NeedRow n={data.human} label="conversations flagged for a human" to="/inbox" />
              <NeedRow n={data.unread} label="unread replies" to="/inbox" />
              <NeedRow n={data.qualified} label="qualified students, press Write openers" to="/prospects" />
              {account && !alive && <NeedRow n={1} label="the engine is offline" to="/engine" danger />}
              {account && alive && account.status !== "active" && <NeedRow n={1} label={`the engine is ${account.status}`} to="/engine" danger />}
            </div>
          )}
        </Panel>
        <Panel>
          <PanelHeader title="Pipeline" tip="Students by stage, from found to advisor." />
          {!data ? (
            <Pending query={overviewQ}><SkeletonLines rows={5} /></Pending>
          ) : (
            <div>
              <NeedRow n={data.qualified} label="qualified" to="/prospects" />
              <NeedRow n={data.sent} label="messaged, waiting on a reply" to="/prospects" />
              <NeedRow n={data.replied} label="replied" to="/inbox" />
              <NeedRow n={data.interested} label="interested" to="/prospects" />
              <NeedRow n={data.unis} label="universities on the list" to="/universities" />
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}

/** The Today grid in skeleton: the big sent-today ring on the left, four small widgets beside it. */
function TodaySkeleton() {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-busy>
      <div className="widget col-span-2 row-span-2 flex items-center gap-6">
        <Skeleton className="h-[120px] w-[120px] rounded-full shrink-0" />
        <div className="min-w-0 flex-1">
          <SkeletonText width="5rem" className="text-[12px]" />
          <SkeletonText width="8rem" className="mt-1 text-[15px]" />
          <SkeletonText width="min(18rem, 90%)" className="mt-1 text-[12.5px]" />
        </div>
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div key={i} className="widget">
          <SkeletonText width={["6.5rem", "4rem", "4.5rem", "3.5rem"][i]!} className="text-[12px]" />
          <Skeleton className="mt-2 h-[30px] w-12" />
          <SkeletonText width="8rem" className="mt-1.5 text-[12px]" />
        </div>
      ))}
    </div>
  );
}

function Widget({ label, value, sub, to, tone, small }: { label: string; value: number | string; sub: string; to: "/queue" | "/inbox" | "/prospects" | "/engine"; tone?: "gold" | "success" | "danger" | undefined; small?: boolean | undefined }) {
  const color = tone === "gold" ? "text-gold-ink" : tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : "text-ink";
  return (
    <Link to={to} className="widget block">
      <div className="widget-label">{label}</div>
      <div className={cn("mt-2 font-semibold leading-none tracking-[-0.02em] tabular-nums", small ? "text-[20px]" : "text-[30px]", color)}>{value}</div>
      <div className="mt-1.5 text-[12px] text-muted truncate">{sub}</div>
    </Link>
  );
}

function NeedRow({ n, label, to, danger }: { n: number; label: string; to: "/queue" | "/inbox" | "/prospects" | "/universities" | "/engine"; danger?: boolean | undefined }) {
  return (
    <Link to={to} className={cn("row", n === 0 && "opacity-60")}>
      <span className={cn("w-8 text-right font-semibold tabular-nums text-[14px]", danger ? "text-danger" : "text-ink")}>{danger ? "!" : n}</span>
      <span className="text-[13.5px] text-secondary flex-1">{label}</span>
      <Icon name="arrow" className="text-muted" />
    </Link>
  );
}
