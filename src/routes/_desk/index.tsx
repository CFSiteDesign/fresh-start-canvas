import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { useAccount } from "@/components/desk/shell";
import { PageHeader, Panel, Stat } from "@/components/desk/ui";
import { engineAlive, warmup } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";

export const Route = createFileRoute("/_desk/")({
  component: Overview,
});

async function count(table: "prospects" | "dm_queue" | "conversations" | "universities", filter: (q: any) => any) {
  const { count: n, error } = await filter(supabase.from(table).select("id", { count: "exact", head: true }));
  if (error) throw error;
  return n ?? 0;
}

function Overview() {
  const { data: account } = useAccount();
  useLiveTables(["prospects", "dm_queue", "conversations"], [["overview"]]);
  const { data } = useQuery({
    queryKey: ["overview"],
    queryFn: async () => ({
      qualified: await count("prospects", (q) => q.eq("stage", "qualified")),
      drafts: await count("dm_queue", (q) => q.eq("status", "draft")),
      approved: await count("dm_queue", (q) => q.eq("status", "approved")),
      sent: await count("prospects", (q) => q.eq("stage", "sent")),
      replied: await count("prospects", (q) => q.in("stage", ["replied", "interested"])),
      interested: await count("prospects", (q) => q.eq("stage", "interested")),
      unread: await count("conversations", (q) => q.eq("unread", true)),
      human: await count("conversations", (q) => q.eq("needs_human", true)),
      unis: await count("universities", (q) => q),
    }),
  });

  const w = warmup(account);
  const alive = engineAlive(account);

  return (
    <>
      <PageHeader title="Overview" blurb="What the programme looks like right now and what needs a person." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Sent today" value={`${account?.sent_today ?? 0} of ${w.cap}`} hint={account?.warmup_started_at ? `Warm-up week ${w.week}` : "Warm-up starts on the first send"} />
        <Stat label="Waiting for approval" value={data?.drafts ?? 0} hint={`${data?.approved ?? 0} approved and queued`} tone={data?.drafts ? "warn" : undefined} />
        <Stat label="Replied" value={data?.replied ?? 0} hint={`${data?.interested ?? 0} interested`} tone={data?.interested ? "ok" : undefined} />
        <Stat label="Engine" value={!account ? "Not set up" : !alive ? "Offline" : account.status === "active" ? "Running" : account.status === "cooldown" ? "Cooling down" : "Paused"} hint={account?.status_reason ?? undefined} tone={!account || !alive ? undefined : account.status === "active" ? "ok" : account.status === "cooldown" ? "warn" : "bad"} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel title="Needs you" blurb="Things only a person can do.">
          <ul className="flex flex-col gap-2 text-sm">
            <Row n={data?.drafts ?? 0} label="first messages to approve" to="/queue" />
            <Row n={data?.human ?? 0} label="conversations flagged for a human" to="/inbox" />
            <Row n={data?.unread ?? 0} label="unread replies" to="/inbox" />
            <Row n={data?.qualified ?? 0} label="qualified students with no opener yet" to="/prospects" />
            {account && !alive && (
              <li className="text-bad">
                The engine is not running. <Link to="/engine" className="underline">See why</Link>.
              </li>
            )}
            {account && alive && account.status !== "active" && (
              <li className="text-warn">
                The engine is {account.status}. <Link to="/engine" className="underline">Details</Link>.
              </li>
            )}
          </ul>
        </Panel>
        <Panel title="Pipeline" blurb="Students by stage.">
          <ul className="flex flex-col gap-2 text-sm">
            <Row n={data?.qualified ?? 0} label="qualified" to="/prospects" />
            <Row n={data?.sent ?? 0} label="messaged, waiting on a reply" to="/prospects" />
            <Row n={data?.replied ?? 0} label="replied" to="/inbox" />
            <Row n={data?.interested ?? 0} label="interested" to="/prospects" />
            <Row n={data?.unis ?? 0} label="universities on the list" to="/universities" />
          </ul>
        </Panel>
      </div>
    </>
  );
}

function Row({ n, label, to }: { n: number; label: string; to: "/queue" | "/inbox" | "/prospects" | "/universities" }) {
  return (
    <li className="flex items-baseline gap-2">
      <span className="w-8 text-right font-semibold tabular-nums">{n}</span>
      <Link to={to} className="text-muted-foreground hover:text-foreground">
        {label}
      </Link>
    </li>
  );
}
