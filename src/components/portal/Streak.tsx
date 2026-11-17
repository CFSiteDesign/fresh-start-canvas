import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import { Btn, cn, toast } from "@/components/desk/kit";
import { useMyUni } from "@/components/portal/useMyUni";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { localDay, streak } from "@/lib/streaks";

// The days they posted live on their account (ambassador_posts), so the streak follows them from Safari to the
// home-screen app. A copy stays in this browser for the demo, for a team member's preview, and until the table's
// on the database.
const LOCAL = "mm-posts";
type Entry = { on: string; item: string };

function readLocal(): Entry[] {
  try {
    const v = JSON.parse(localStorage.getItem(LOCAL) ?? "[]") as Entry[];
    return Array.isArray(v)
      ? v.filter((e) => typeof e?.on === "string" && typeof e?.item === "string")
      : [];
  } catch {
    return [];
  }
}
function writeLocal(v: Entry[]) {
  try {
    localStorage.setItem(LOCAL, JSON.stringify(v.slice(-400)));
  } catch {
    // keeps working for this visit
  }
}

const MILESTONES: Record<number, string> = {
  3: "3 days in a row. You're on a roll 🔥",
  7: "A whole week, every day. Legend 🔥",
  14: "Two weeks straight. Your uni's noticing 🔥",
  30: "30 days in a row 🏆",
};

/** Their posting log: what they've ticked off as posted, and on which day. */
export function usePostLog(demo?: boolean) {
  const { advisorId } = useMyUni(demo);
  const { advisorId: own } = useAuth();
  // Only the ambassador writes their own days: not the demo, not a team member viewing as them.
  const mine = !demo && !!advisorId && advisorId === own;
  const queryClient = useQueryClient();
  const key = ["my-posts", advisorId];
  const q = useQuery({
    queryKey: key,
    enabled: !demo && !!advisorId,
    retry: false,
    staleTime: 60_000,
    queryFn: async () => {
      const since = localDay(new Date(Date.now() - 400 * 86_400_000));
      const { data, error } = await db
        .from("ambassador_posts")
        .select("posted_on, item")
        .eq("advisor_id", advisorId!)
        .gte("posted_on", since);
      if (error) throw new Error(error.message);
      return ((data ?? []) as { posted_on: string; item: string }[]).map((r) => ({
        on: r.posted_on,
        item: r.item,
      }));
    },
  });
  const [local, setLocal] = useState<Entry[]>([]);
  useEffect(() => setLocal(readLocal()), []);
  const onServer = mine && q.isSuccess;
  // A team member viewing as an ambassador sees that ambassador's days.
  const entries = !demo && advisorId && q.isSuccess ? q.data : local;
  const s = useMemo(
    () =>
      streak(
        entries.map((e) => e.on),
        localDay(),
      ),
    [entries],
  );

  function setEntries(next: Entry[]) {
    if (onServer) queryClient.setQueryData(key, next);
    setLocal(next);
    writeLocal(next);
  }

  async function log(item: string) {
    const on = localDay();
    if (entries.some((e) => e.on === on && e.item === item)) return;
    const before = streak(
      entries.map((e) => e.on),
      on,
    );
    const next = [...entries, { on, item }];
    setEntries(next);
    const after = streak(
      next.map((e) => e.on),
      on,
    );
    if (after.current > before.current && MILESTONES[after.current])
      toast.success(MILESTONES[after.current]!);
    if (onServer) {
      const { error } = await db.from("ambassador_posts").insert({ posted_on: on, item });
      if (error && error.code !== "23505") void queryClient.invalidateQueries({ queryKey: key });
    }
  }

  async function unlog(item: string) {
    const on = localDay();
    if (!entries.some((e) => e.on === on && e.item === item)) return;
    setEntries(entries.filter((e) => !(e.on === on && e.item === item)));
    if (onServer) {
      const { error } = await db
        .from("ambassador_posts")
        .delete()
        .eq("advisor_id", advisorId!)
        .eq("posted_on", on)
        .eq("item", item);
      if (error) void queryClient.invalidateQueries({ queryKey: key });
    }
  }

  // Settled: the days on the server have loaded (or there's nothing to load).
  const loaded = !!demo || !advisorId || q.isFetched || q.isError;
  return { streak: s, log, unlog, canLog: mine || !!demo || !advisorId, loaded };
}

const DAYS = ["M", "T", "W", "T", "F", "S", "S"];

/** The streak, along the top of Content ideas: days in a row, this week's days, and one tap to log today. */
export function StreakBar({ log }: { log: ReturnType<typeof usePostLog> }) {
  const s = log.streak;
  const todayIndex = (new Date().getDay() + 6) % 7;
  const line = s.postedToday
    ? s.current > 1
      ? "Posted today. Come back tomorrow to keep it going."
      : "Posted today. Post tomorrow to start a streak."
    : s.current
      ? `Post today to keep your ${s.current}-day streak.`
      : s.best
        ? "Post today to start a new streak."
        : "Post today to start a streak.";
  return (
    <div data-tour="streak" className="panel px-4 py-3 flex items-center gap-x-4 gap-y-2 flex-wrap">
      <div className="flex items-center gap-2.5 min-w-0">
        <span
          className={cn("text-[22px] leading-none", !s.current && "grayscale opacity-50")}
          aria-hidden
        >
          🔥
        </span>
        <div className="min-w-0">
          <div className="text-[15px] font-semibold text-ink leading-tight tabular-nums">
            {s.current ? `${s.current}-day streak` : "No streak yet"}
            {s.best > s.current && (
              <span className="ml-2 text-[12px] font-normal text-muted">Best: {s.best}</span>
            )}
          </div>
          <div className="text-[12.5px] text-secondary leading-tight">{line}</div>
        </div>
      </div>
      <div className="flex items-center gap-1.5 ml-auto" aria-label="This week">
        {DAYS.map((d, i) => (
          <span
            key={i}
            title={
              ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]
            }
            className={cn(
              "h-7 w-7 rounded-full grid place-items-center text-[11px] font-semibold",
              s.week[i] ? "bg-success text-white" : "bg-surface-2 text-muted",
              i === todayIndex && !s.week[i] && "ring-2 ring-ink/30",
            )}
          >
            {s.week[i] ? "✓" : d}
          </span>
        ))}
      </div>
      {!s.postedToday && log.canLog && (
        <Btn size="sm" variant="primary" onClick={() => void log.log("today")}>
          I posted today
        </Btn>
      )}
    </div>
  );
}
