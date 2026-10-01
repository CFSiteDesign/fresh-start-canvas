import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { Headline, Icon, Panel, PanelHeader, Pending, Ring, Section, Skeleton, SkeletonLines, SkeletonText, cn } from "@/components/desk/kit";
import { TO_SEND } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/")({
  component: Desk,
});

type Filter = (q: ReturnType<ReturnType<typeof supabase.from>["select"]>) => unknown;

async function count(table: "prospects" | "dm_queue" | "universities", filter: Filter) {
  const { count: n, error } = (await filter(supabase.from(table).select("id", { count: "exact", head: true }))) as { count: number | null; error: Error | null };
  if (error) throw error;
  return n ?? 0;
}

const REPLIED = ["replied", "interested", "applied", "onboarded", "active"] as const;

function Desk() {
  useLiveTables(["prospects", "dm_queue", "universities"], [["overview"]]);
  const overviewQ = useQuery({
    queryKey: ["overview"],
    queryFn: async () => {
      const midnight = new Date();
      midnight.setHours(0, 0, 0, 0);
      const weekAgo = new Date(Date.now() - 7 * 86400e3).toISOString();
      const [toSend, sentToday, sentWeek, sourced, qualified, queued, messaged, replied, waiting, interested, unis] = await Promise.all([
        count("dm_queue", (q) => q.in("status", TO_SEND)),
        count("dm_queue", (q) => q.eq("status", "sent").gte("sent_at", midnight.toISOString())),
        count("dm_queue", (q) => q.eq("status", "sent").gte("sent_at", weekAgo)),
        count("prospects", (q) => q.eq("stage", "sourced")),
        count("prospects", (q) => q.eq("stage", "qualified")),
        count("prospects", (q) => q.eq("stage", "queued")),
        count("prospects", (q) => q.eq("stage", "sent")),
        count("prospects", (q) => q.in("stage", [...REPLIED])),
        count("prospects", (q) => q.eq("stage", "replied")),
        count("prospects", (q) => q.eq("stage", "interested")),
        count("universities", (q) => q),
      ]);
      return { toSend, sentToday, sentWeek, sourced, qualified, queued, messaged, replied, waiting, interested, unis };
    },
  });
  const data = overviewQ.data;

  return (
    <div className="space-y-10">
      <Headline title="Desk" sub="Find students on TikTok and Instagram, write their first message here, then send it from the app. Nothing here logs into either." />

      <Section title="Today" sub="Where the programme stands right now.">
        {!data ? (
          <Pending query={overviewQ} boxed><TodaySkeleton /></Pending>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Link to="/queue" className="widget col-span-2 row-span-2 flex items-center gap-6">
              <Ring value={data.sentToday} max={data.sentToday + data.toSend} size={120} stroke={11} tone="gold">
                <span className="text-[26px] font-semibold tabular-nums leading-none text-ink">{data.sentToday}</span>
                <span className="text-[11.5px] text-muted mt-1">sent today</span>
              </Ring>
              <div className="min-w-0">
                <div className="widget-label">Sent today</div>
                <div className="mt-1 text-[15px] font-medium text-ink">{data.toSend ? `${data.toSend} still to send` : "Nothing waiting to send"}</div>
                <div className="mt-1 text-[12.5px] text-secondary">{data.sentWeek} this week. Copy each message from the Queue, send it in the app, then mark it sent.</div>
              </div>
            </Link>
            <Widget label="To send" value={data.toSend} sub="first messages written" to="/queue" tone={data.toSend > 0 ? "gold" : undefined} />
            <Widget label="To review" value={data.sourced} sub="found, waiting for a yes or no" to="/prospects" />
            <Widget label="Qualified" value={data.qualified} sub="no first message yet" to="/prospects" />
            <Widget label="Replied" value={data.replied} sub={`${data.interested} interested`} to="/prospects" tone={data.interested > 0 ? "success" : undefined} />
          </div>
        )}
      </Section>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-6 items-start">
        <Panel tour="needs">
          <PanelHeader title="Needs a person" tip="Sending and replying happen in the TikTok and Instagram apps, by a person." />
          {!data ? (
            <Pending query={overviewQ}><SkeletonLines rows={5} /></Pending>
          ) : (
            <div>
              <NeedRow n={data.toSend} label="first messages to send" to="/queue" />
              <NeedRow n={data.sourced} label="found students to review" to="/prospects" />
              <NeedRow n={data.qualified} label="qualified students, press Write openers" to="/prospects" />
              <NeedRow n={data.waiting} label="replied, answer them in the app" to="/prospects" />
              <NeedRow n={data.interested} label="interested, send the application link" to="/prospects" />
            </div>
          )}
        </Panel>
        <Panel>
          <PanelHeader title="Pipeline" tip="Students by stage, from found to advisor." />
          {!data ? (
            <Pending query={overviewQ}><SkeletonLines rows={6} /></Pending>
          ) : (
            <div>
              <NeedRow n={data.sourced} label="found, to review" to="/prospects" />
              <NeedRow n={data.qualified} label="qualified" to="/prospects" />
              <NeedRow n={data.queued} label="first message written" to="/queue" />
              <NeedRow n={data.messaged} label="messaged, waiting on a reply" to="/prospects" />
              <NeedRow n={data.replied} label="replied" to="/prospects" />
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

function Widget({ label, value, sub, to, tone, small }: { label: string; value: number | string; sub: string; to: "/queue" | "/prospects"; tone?: "gold" | "success" | "danger" | undefined; small?: boolean | undefined }) {
  const color = tone === "gold" ? "text-gold-ink" : tone === "success" ? "text-success" : tone === "danger" ? "text-danger" : "text-ink";
  return (
    <Link to={to} className="widget block">
      <div className="widget-label">{label}</div>
      <div className={cn("mt-2 font-semibold leading-none tracking-[-0.02em] tabular-nums", small ? "text-[20px]" : "text-[30px]", color)}>{value}</div>
      <div className="mt-1.5 text-[12px] text-muted truncate">{sub}</div>
    </Link>
  );
}

function NeedRow({ n, label, to, danger }: { n: number; label: string; to: "/queue" | "/prospects" | "/universities"; danger?: boolean | undefined }) {
  return (
    <Link to={to} className={cn("row", n === 0 && "opacity-60")}>
      <span className={cn("w-8 text-right font-semibold tabular-nums text-[14px]", danger ? "text-danger" : "text-ink")}>{danger ? "!" : n}</span>
      <span className="text-[13.5px] text-secondary flex-1">{label}</span>
      <Icon name="arrow" className="text-muted" />
    </Link>
  );
}
