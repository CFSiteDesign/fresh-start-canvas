import { useQueries, useQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { Btn, Empty, Headline, Panel, Pending, SkeletonRows, Tag, Tip, cn, toast } from "@/components/desk/kit";
import { planWeek, weekPlan } from "@/lib/content-ideas";
import { RaceTo20 } from "@/components/portal/Bonuses";
import { LAUNCH_GROUP_MESSAGES, launchDayLabel, nextGroupMessage } from "@/lib/launch";
import { db } from "@/lib/db";
import { ambassadorSignIns, latest, timeAgo } from "@/lib/desk";
import { useLiveTables } from "@/lib/realtime";
import { regionOf } from "@/lib/region";
import { bonusProgress, doubleWeek, emailLink, inLaunchWeek, whatsappLink, whatsappNumber } from "@/lib/student/shared";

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
  universities: { name: string; short_name: string | null; country: string | null; giveaway_live?: boolean | null; giveaway_opened_at?: string | null } | null;
};

type GiveawayStats = { total: number; week: number; mates: number; booked: number };
type Activity = Record<string, { chats7: number; leads: number; last: string | null }>;

const DAY = 86_400_000;
type State = "active" | "quiet" | "stale" | "new";

const STATE_LABEL: Record<State, { label: string; tone: "success" | "gold" | "danger" | "violet"; tip: string }> = {
  active: { label: "Active", tone: "success", tip: "Seen in the last 7 days." },
  quiet: { label: "Quiet", tone: "gold", tip: "Nothing for 8 to 14 days. Worth a nudge." },
  stale: { label: "Gone quiet", tone: "danger", tip: "Nothing for over 2 weeks. Message them." },
  new: { label: "Not started", tone: "violet", tip: "Hasn't signed in or used the Concierge yet." },
};

function stateOf(last: string | null): State {
  if (!last) return "new";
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
      ? `Hey ${name}, it's Ewan from Mad Monkey. Have you had a chance to log into your ambassador portal yet? Tap your initial at the top right, then Show me around: it walks you round everything in a few minutes. Shout if you get stuck 🐒`
      : state === "active"
        ? `Hey ${name}, Ewan here. Good to see you on it. How's ${uni} looking? Anything working that the other ambassadors could nick?`
        : `Hey ${name}, Ewan here. Haven't seen you in the portal for a bit. Anything I can help with? Quick win: open Today, it gives you three five-minute jobs, starting with saying hi to your new sign-ups. How's ${uni} looking?`;
  const mobile = a.phone ? whatsappNumber(a.phone) : null;
  if (mobile) return { href: `https://wa.me/${mobile.replace("+", "")}?text=${encodeURIComponent(text)}`, via: "WhatsApp" };
  if (a.email) return { href: `mailto:${a.email}?subject=${encodeURIComponent("Mad Monkey ambassadors")}&body=${encodeURIComponent(text)}`, via: "email" };
  return null;
}

type LeagueRow = { mine: boolean; score: number };

/** "next: $250 at 20": the next rung of their bonus ladder. */
function nextBonus(sold: number) {
  const b = bonusProgress(sold);
  return b.next ? `next: ${b.next.short} at ${b.next.spots}` : "top of the ladder";
}

/** Until the giveaway's launch is over: today's message for the ambassador WhatsApp group, or the next one. */
function LaunchMessage() {
  const m = nextGroupMessage();
  if (!m) return null;
  const n = LAUNCH_GROUP_MESSAGES.findIndex((x) => x.date === m.date) + 1;
  return (
    <Panel>
      <div className="p-4 space-y-3">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <div className="text-[14px] font-semibold text-ink">Launch week: message the ambassador group</div>
            <div className="text-[12.5px] text-muted">
              {m.today ? `Send it today (${m.when.toLowerCase()})` : `Next: ${launchDayLabel(m.date)}, ${m.when.toLowerCase()}`} · {n} of {LAUNCH_GROUP_MESSAGES.length}
            </div>
          </div>
          {m.today && <Tag tone="violet">Today</Tag>}
        </div>
        <p className="rounded-xl sq bg-surface-2 p-3.5 text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap">{m.text}</p>
        <div className="flex gap-2 flex-wrap">
          <Btn
            size="sm"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(m.text);
                toast.success("Copied. Paste it into the group.");
              } catch {
                toast.error("Couldn't copy. Select the text and copy it instead.");
              }
            }}
          >
            Copy
          </Btn>
          <a href={`https://wa.me/?text=${encodeURIComponent(m.text)}`} target="_blank" rel="noreferrer" className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2 h-7 px-2.5 text-[12.5px]">
            Open WhatsApp
          </a>
        </div>
      </div>
    </Panel>
  );
}

/** The same week count Content ideas and the Concierge use, so the plan matches what they see. */
const WEEK = () => planWeek();
const ordinal = (n: number) => `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0] ?? "th"}`;
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Their week in one message: giveaway sign-ups, trip deposits, the free place, the League, the Concierge and this week's posts. */
function weeklyText(a: Advisor, uni: string, stats: GiveawayStats | null, act: { chats7: number } | undefined, league: LeagueRow[], region: "UK" | "US") {
  const first = firstName(a.name);
  const pos = league.findIndex((r) => r.mine);
  const me = pos >= 0 ? league[pos]! : null;
  const plan = weekPlan(WEEK(), region);
  const lines = [`Hey ${first}! Your Mad Monkey week 🐒`, ""];
  if (stats) {
    lines.push(`Giveaway at ${uni}: ${plural(stats.week, "new sign-up")} this week, ${stats.total} in total${stats.mates ? `. ${stats.mates} came in on mates' links` : ""}.`);
    const b = bonusProgress(stats.booked);
    lines.push(`Your trip: ${plural(stats.booked, "spot")} sold${b.next ? `. ${b.toGo} more for ${b.next.reward}` : ". You're at the top of the bonus ladder"}.`);
  }
  if (me && league.some((r) => r.score > 0)) lines.push(`League: ${ordinal(pos + 1)} of ${league.length}, with ${plural(me.score, "point")}.`);
  else if (league.length) lines.push(`League: everyone's on 0 so far. The first sign-up takes the lead.`);
  lines.push(`Concierge: ${plural(act?.chats7 ?? 0, "chat")} this week.`);
  if (plan.length >= 2) {
    lines.push("", `This week's posts start with "${plan[0]!.idea}" (${plan[0]!.label}) and "${plan[1]!.idea}" (${plan[1]!.label}). The full plan is in Content ideas, This week.`);
  }
  if (inLaunchWeek()) lines.push("", "It's launch week: every mate who enters on a link is worth double. Push your link everywhere.");
  else {
    // Their giveaway's own double week: its first week open.
    const week = a.universities?.giveaway_live ? doubleWeek(a.universities.giveaway_opened_at) : null;
    if (week) lines.push("", `It's your double week 🔥 Every entry on your giveaway counts double until ${week.label}. Push your link everywhere.`);
  }
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  if (stats?.week) lines.push("", `Say hi to your ${plural(stats.week, "new sign-up")}: a message by name is what turns them into bookings. They're in Crew: ${origin}/portal/crew`);
  lines.push("", `Today's three jobs: ${origin}/portal`);
  return lines.join("\n");
}

function WeeklyUpdate({ a, uni, stats, act }: { a: Advisor; uni: string; stats: GiveawayStats | null; act: { chats7: number } | undefined }) {
  const region = regionOf(a.universities?.country);
  const q = useQuery({
    queryKey: ["weekly-league", a.id],
    queryFn: async () => {
      const { data, error } = await db.rpc("ambassador_league", { me: a.id });
      if (error) throw new Error(error.message);
      return (data ?? []) as LeagueRow[];
    },
  });
  if (!q.data) {
    return (
      <Pending query={q}>
        <div className="text-[12.5px] text-muted">Putting their week together…</div>
      </Pending>
    );
  }
  const text = weeklyText(a, uni, stats, act, q.data, region);
  const mobile = a.phone ? whatsappNumber(a.phone) : null;
  const send = mobile ? whatsappLink(mobile, text) : a.email ? emailLink(a.email, "Your Mad Monkey week", text) : null;
  return (
    <div className="rounded-xl sq bg-surface-2 p-3.5 space-y-2.5">
      <p className="text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap">{text}</p>
      <div className="flex gap-2 flex-wrap">
        <Btn
          size="sm"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(text);
              toast.success("Copied. Paste it into WhatsApp.");
            } catch {
              toast.error("Couldn't copy. Select the text instead.");
            }
          }}
        >
          Copy
        </Btn>
        {send && (
          <a href={send} target="_blank" rel="noreferrer">
            <Btn size="sm" variant="primary">
              {mobile ? "Send on WhatsApp" : "Send by email"}
            </Btn>
          </a>
        )}
      </div>
    </div>
  );
}

function Scoreboard() {
  const [weekly, setWeekly] = useState<string | null>(null);
  useLiveTables(["advisors", "concierge_threads", "leads", "entrants"], [["scoreboard-advisors"], ["scoreboard-activity"]]);

  const advisorsQ = useQuery({
    queryKey: ["scoreboard-advisors"],
    queryFn: async () => {
      const { data, error } = await db
        .from("advisors")
        .select("*, universities!advisors_university_id_fkey(*)")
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
      const [{ data: t }, { data: l }, signIns] = await Promise.all([
        db.from("concierge_threads").select("advisor_id, last_message_at, created_at").not("advisor_id", "is", null).limit(5000),
        db.from("leads").select("advisor_id").not("advisor_id", "is", null).limit(5000),
        ambassadorSignIns(),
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
      for (const [id, r] of signIns) {
        const a = get(id);
        a.last = latest(a.last, r.last_sign_in_at, r.last_portal_at);
      }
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
        const state = stateOf(last);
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

      <LaunchMessage />

      {rows.length > 0 && rows.every((r) => r.stats) && (
        <RaceTo20 rows={rows.map((r) => ({ name: firstName(r.a.name), uni: r.uni, mine: false, deposits: r.stats!.booked }))} />
      )}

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
                      {stats && bonusProgress(stats.booked).reached.length > 0 && (
                        <Tag tone="success" tip="The highest rung of the bonus ladder they've reached.">
                          {`Reached ${bonusProgress(stats.booked).reached.at(-1)!.short} at ${bonusProgress(stats.booked).reached.at(-1)!.spots}`}
                        </Tag>
                      )}
                    </div>
                    <div className="text-[12.5px] text-muted truncate">
                      {uni} · {last ? `last seen ${timeAgo(last)}` : "never signed in"}
                    </div>
                  </div>
                  <Stat label="Sign-ups (7d)" value={stats?.week} sub={stats ? `${stats.total} total` : undefined} />
                  <Stat label="Mates brought" value={stats?.mates} />
                  <Stat label="Spots sold" value={stats?.booked} sub={stats ? nextBonus(stats.booked) : undefined} />
                  <Stat label="Chats (7d)" value={act?.chats7 ?? 0} sub={`${act?.leads ?? 0} leads`} />
                  <div className="min-[900px]:text-right flex min-[900px]:justify-end gap-2 flex-wrap">
                    <Btn size="sm" variant="ghost" onClick={() => setWeekly(weekly === a.id ? null : a.id)} tip="Their week in one message: sign-ups, deposits, the League, the Concierge and this week's posts.">
                      {weekly === a.id ? "Close" : "Weekly update"}
                    </Btn>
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
                  {weekly === a.id && (
                    <div className="min-[900px]:col-span-6">
                      <WeeklyUpdate a={a} uni={uni} stats={stats} act={act} />
                    </div>
                  )}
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
