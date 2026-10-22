import { useQueries, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo } from "react";

import { Btn, Empty, Headline, Panel, Pending, SkeletonRows, Tag, Tip, cn } from "@/components/desk/kit";
import { db } from "@/lib/db";
import { timeAgo } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";
import { ukMobile } from "@/lib/student/shared";

export const Route = createFileRoute("/_desk/scoreboard")({
  component: Scoreboard,
});

type Advisor = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: string;
  university_id: string | null;
  last_active_at: string | null;
  user_id: string | null;
  universities: { name: string; short_name: string | null } | null;
};

type GiveawayStats = { total: number; week: number; mates: number; booked: number };
type Activity = Record<string, { chats7: number; leads: number; last: string | null }>;

const DAY = 86_400_000;
type State = "active" | "quiet" | "stale" | "new";

const STATE_LABEL: Record<State, { label: string; tone: "success" | "gold" | "danger" | "violet"; tip: string }> = {
  active: { label: "Active", tone: "success", tip: "Seen in the last 7 days." },
  quiet: { label: "Quiet", tone: "gold", tip: "Nothing for 8 to 14 days. Worth a nudge." },
  stale: { label: "Gone quiet", tone: "danger", tip: "Nothing for over 2 weeks. Message them." },
  new: { label: "Not started", tone: "violet", tip: "Hasn't signed in yet." },
};

function stateOf(last: string | null, signedUp: boolean): State {
  if (!last) return signedUp ? "stale" : "new";
  const days = (Date.now() - new Date(last).getTime()) / DAY;
  return days <= 7 ? "active" : days <= 14 ? "quiet" : "stale";
}

function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}

/** A ready-to-send message for what they need right now. Opens WhatsApp, or email if there's no number. */
function nudge(a: Advisor, state: State, uni: string) {
  const name = firstName(a.name);
  const text =
    state === "new"
      ? `Hey ${name}, it's Ewan from Mad Monkey. Have you had a chance to log into your ambassador portal yet? Press Tour in the top bar and it walks you round everything in a few minutes. Shout if you get stuck 🐒`
      : state === "active"
        ? `Hey ${name}, Ewan here. Good to see you on it. How's ${uni} looking? Anything working that the other ambassadors could nick?`
        : `Hey ${name}, Ewan here. Haven't seen you in the portal for a bit. Anything I can help with? Quick win: post a story set from Content ideas, it takes 5 minutes. How's ${uni} looking?`;
  const mobile = a.phone ? ukMobile(a.phone) : null;
  if (mobile) return { href: `https://wa.me/${mobile.replace("+", "")}?text=${encodeURIComponent(text)}`, via: "WhatsApp" };
  if (a.email) return { href: `mailto:${a.email}?subject=${encodeURIComponent("Mad Monkey ambassadors")}&body=${encodeURIComponent(text)}`, via: "email" };
  return null;
}

function Scoreboard() {
  useLiveTables(["advisors", "concierge_threads", "leads", "entrants"], [["scoreboard-advisors"], ["scoreboard-activity"]]);

  const advisorsQ = useQuery({
    queryKey: ["scoreboard-advisors"],
    queryFn: async () => {
      const { data, error } = await db
        .from("advisors")
        .select("*, universities!advisors_university_id_fkey(name, short_name)")
        .neq("status", "ended")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data as Advisor[];
    },
  });
  const advisors = advisorsQ.data;

  const activityQ = useQuery({
    queryKey: ["scoreboard-activity"],
    queryFn: async () => {
      const since = new Date(Date.now() - 7 * DAY).toISOString();
      const [{ data: t }, { data: l }] = await Promise.all([
        db.from("concierge_threads").select("advisor_id, last_message_at, created_at").not("advisor_id", "is", null).limit(5000),
        db.from("leads").select("advisor_id").not("advisor_id", "is", null).limit(5000),
      ]);
      const out: Activity = {};
      const get = (id: string) => (out[id] ??= { chats7: 0, leads: 0, last: null });
      for (const r of t ?? []) {
        const a = get(r.advisor_id as string);
        const at = (r.last_message_at ?? r.created_at) as string;
        if (at >= since) a.chats7 += 1;
        if (!a.last || at > a.last) a.last = at;
      }
      for (const r of l ?? []) get(r.advisor_id as string).leads += 1;
      return out;
    },
  });
  const activity = activityQ.data;

  // Giveaway numbers are per uni; each uni has one ambassador, so they're that ambassador's.
  const statsQs = useQueries({
    queries: (advisors ?? []).map((a) => ({
      queryKey: ["scoreboard-giveaway", a.university_id],
      enabled: !!a.university_id,
      staleTime: 60_000,
      queryFn: async () => {
        const { data, error } = await db.rpc("ambassador_giveaway", { uni: a.university_id! });
        if (error) throw new Error(error.message);
        return data as GiveawayStats;
      },
    })),
  });

  const rows = useMemo(() => {
    return (advisors ?? [])
      .map((a, i) => {
        const act = activity?.[a.id];
        const last = [a.last_active_at, act?.last].filter(Boolean).sort().at(-1) ?? null;
        const state = stateOf(last, !!a.user_id);
        const stats = statsQs[i]?.data ?? null;
        return { a, last, state, act, stats, uni: a.universities?.short_name || a.universities?.name || "their uni" };
      })
      // Who needs a nudge first: never started, then longest quiet.
      .sort((x, y) => {
        const rank = { new: 0, stale: 1, quiet: 2, active: 3 } as const;
        return rank[x.state] - rank[y.state] || (x.last ?? "").localeCompare(y.last ?? "");
      });
  }, [advisors, activity, statsQs]);

  const totals = {
    active: rows.filter((r) => r.state === "active").length,
    needs: rows.filter((r) => r.state !== "active").length,
    week: rows.reduce((s, r) => s + (r.stats?.week ?? 0), 0),
    booked: rows.reduce((s, r) => s + (r.stats?.booked ?? 0), 0),
  };

  return (
    <div className="space-y-6">
      <Headline
        title="Scoreboard"
        sub="Who's on it and who needs a nudge. Sign-ups and bookings are at their uni, and the quietest ambassadors are listed first."
      />

      <div className="grid grid-cols-2 min-[800px]:grid-cols-4 gap-3">
        <Tile label="Ambassadors" value={rows.length} />
        <Tile label="Active this week" value={totals.active} tone="success" />
        <Tile label="Need a nudge" value={totals.needs} tone={totals.needs ? "gold" : undefined} />
        <Tile label="Sign-ups this week" value={totals.week} sub={`${totals.booked} booked a trip`} />
      </div>

      <Panel>
        {!advisors ? (
          <Pending query={advisorsQ}>
            <SkeletonRows rows={5} />
          </Pending>
        ) : !rows.length ? (
          <Empty text="No ambassadors yet" hint="Add one on the Ambassadors page and they show up here." />
        ) : (
          <div className="divide-y divide-line">
            {rows.map(({ a, last, state, act, stats, uni }) => {
              const n = nudge(a, state, uni);
              const s = STATE_LABEL[state];
              return (
                <div key={a.id} className="px-4 py-3.5 grid grid-cols-1 min-[900px]:grid-cols-[minmax(0,1.3fr)_repeat(4,minmax(0,0.6fr))_auto] gap-x-4 gap-y-2 items-center">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[14.5px] font-semibold text-ink truncate">{a.name}</span>
                      <Tag tone={s.tone} tip={s.tip}>
                        {s.label}
                      </Tag>
                    </div>
                    <div className="text-[12.5px] text-muted truncate">
                      {uni} · {last ? `last seen ${timeAgo(last)}` : "never signed in"}
                    </div>
                  </div>
                  <Stat label="Sign-ups (7d)" value={stats?.week} sub={stats ? `${stats.total} total` : undefined} />
                  <Stat label="Mates brought" value={stats?.mates} />
                  <Stat label="Booked a trip" value={stats?.booked} />
                  <Stat label="Chats (7d)" value={act?.chats7 ?? 0} sub={`${act?.leads ?? 0} leads`} />
                  <div className="min-[900px]:text-right">
                    {n ? (
                      <Tip text={`Opens ${n.via} with a message written for where they're at.`}>
                        <a href={n.href} target="_blank" rel="noreferrer">
                          <Btn size="sm" variant={state === "active" ? "outline" : "primary"}>
                            {state === "active" ? "Say well done" : "Nudge"}
                          </Btn>
                        </a>
                      </Tip>
                    ) : (
                      <span className="text-[12px] text-muted">No contact details</span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
      <p className="text-[12.5px] text-muted">
        &quot;Last seen&quot; is their last sign-in or Concierge chat. Active means the last 7 days, quiet 8 to 14, and gone quiet over 14.
      </p>
    </div>
  );
}

function Tile({ label, value, sub, tone }: { label: string; value: number; sub?: string; tone?: "success" | "gold" | undefined }) {
  return (
    <div className="panel p-4">
      <div className="text-[11.5px] uppercase tracking-wide text-muted">{label}</div>
      <div className={cn("mt-1 text-[26px] font-semibold tabular-nums", tone === "success" && "text-success", tone === "gold" && "text-gold-ink", !tone && "text-ink")}>{value}</div>
      {sub && <div className="text-[12px] text-muted">{sub}</div>}
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: number | undefined; sub?: string | undefined }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] uppercase tracking-wide text-muted min-[900px]:hidden">{label}</div>
      <div className="text-[15px] font-semibold tabular-nums text-ink">{value ?? "–"}</div>
      {sub && <div className="text-[11.5px] text-muted">{sub}</div>}
    </div>
  );
}
