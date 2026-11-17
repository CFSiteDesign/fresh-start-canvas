import { useQuery } from "@tanstack/react-query";

import { PageHead } from "@/components/portal/amb";
import {
  Empty,
  Panel,
  PanelHeader,
  Pending,
  SkeletonRows,
  Tag,
  cn,
} from "@/components/desk/kit";
import { RaceTo20 } from "@/components/portal/Bonuses";
import { useMyUni } from "@/components/portal/useMyUni";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";

type Row = {
  name: string;
  uni: string;
  mine: boolean;
  signups_month: number;
  signups_total: number;
  mates: number;
  deposits: number;
  score: number;
};

const MEDAL = ["🥇", "🥈", "🥉"] as const;

/** Another ambassador, blurred for the ambassador looking: their numbers are real, their name and uni stay hidden.
 *  The name itself never reaches the page, so it can't be read from under the blur. */
function Who({ r, hide, sub }: { r: Row; hide: boolean; sub?: boolean }) {
  if (!hide || r.mine) return <>{sub ? r.uni : r.name}</>;
  return (
    <span className="blur-[5px] select-none" aria-label="Another ambassador">
      {sub ? "Somewhere Uni" : "Ambassador"}
    </span>
  );
}
const PODIUM = [
  "bg-gold-tint border-gold",
  "bg-surface-2 border-line-strong",
  "bg-surface-2 border-line-strong",
] as const;

/** How every ambassador is doing: who's first, second and third, with sign-ups and trip deposits. */
export function LeagueTab({ demo }: { demo?: boolean | undefined }) {
  const { advisorId, signedIn, viewKind } = useMyUni(demo);
  // Ambassadors see the others blurred (the database doesn't send their names); the team sees everyone,
  // unless it's viewing the League as one ambassador.
  const { role } = useAuth();
  const hide = role !== "team" || (!!advisorId && !demo);

  const q = useQuery({
    queryKey: ["ambassador-league", demo ? "demo" : advisorId, viewKind],
    enabled: signedIn || !!demo,
    refetchInterval: 120_000,
    queryFn: async () => {
      const { data, error } = await db.rpc(
        "ambassador_league",
        advisorId && !demo ? { me: advisorId } : {},
      );
      if (error) throw new Error(error.message);
      // Another ambassador's name and uni come back empty: the database only names the one looking.
      return ((data ?? []) as (Omit<Row, "name" | "uni"> & { name: string | null; uni: string | null })[]).map(
        (r) => ({ ...r, name: r.name ?? "Ambassador", uni: r.uni ?? "" }),
      );
    },
  });
  const rows = q.data;
  const you = rows?.findIndex((r) => r.mine) ?? -1;
  const ahead = you > 0 && rows ? rows[you - 1] : null;
  const gap = you > 0 && rows && ahead ? ahead.score - rows[you]!.score : 0;

  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="The league · this month"
        title="Who's winning."
        sub="How every ambassador is doing this month. Score is giveaway sign-ups at your uni, plus 10 for every trip deposit paid."
      />

      {!rows ? (
        <Panel>
          <Pending query={q}>
            <SkeletonRows rows={5} />
          </Pending>
        </Panel>
      ) : !rows.length ? (
        <Panel>
          <Empty
            text="Nobody on the board yet"
            hint="The first sign-ups and deposits put ambassadors on the table."
          />
        </Panel>
      ) : (
        <>
          {!rows.some((r) => r.score > 0) ? (
            <Panel>
              <div className="p-5">
                <div className="text-[17px] font-semibold text-ink">Everyone starts at 0 🏁</div>
                <p className="mt-1 text-[13.5px] text-secondary">
                  The league opens with the giveaway on 1 November. The first sign-up at your uni
                  takes the lead, and every £50 trip deposit is worth 10.
                </p>
              </div>
            </Panel>
          ) : (
            <div className="grid grid-cols-1 min-[700px]:grid-cols-3 gap-3">
              {rows.slice(0, 3).map((r, i) => (
                <div
                  key={`${i}-${r.name}-${r.uni}`}
                  className={cn("rounded-2xl border p-4", PODIUM[i], r.mine && "ring-2 ring-ink")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[26px] leading-none" aria-hidden>
                      {MEDAL[i]}
                    </span>
                    <span className="text-[11.5px] uppercase tracking-wide text-muted">
                      {["1st", "2nd", "3rd"][i]}
                    </span>
                  </div>
                  <div className="mt-2 text-[17px] font-semibold text-ink">
                    <Who r={r} hide={hide} />
                    {r.mine && (
                      <span className="ml-2 text-[12px] font-medium text-secondary">(you)</span>
                    )}
                  </div>
                  <div className="text-[12.5px] text-muted">
                    <Who r={r} hide={hide} sub />
                  </div>
                  <div className="mt-3 text-[28px] font-semibold tabular-nums text-ink">
                    {r.score}
                  </div>
                  <div className="text-[12px] text-muted">
                    {r.signups_month} sign-ups · {r.deposits}{" "}
                    {r.deposits === 1 ? "deposit" : "deposits"}
                  </div>
                </div>
              ))}
            </div>
          )}

          {you >= 3 && ahead && (
            <p className="text-[13.5px] text-secondary">
              You&apos;re {you + 1}th.{" "}
              {gap > 0
                ? `${gap} more ${gap === 1 ? "point" : "points"} gets you past ${hide ? "the ambassador ahead" : ahead.name}.`
                : `Level with ${hide ? "the ambassador ahead" : ahead.name}. One more sign-up takes it.`}
            </p>
          )}

          <RaceTo20 rows={rows} hideOthers={hide} />

          <Panel>
            <PanelHeader
              title="Everyone"
              tip="Ranked by score. Sign-ups are this month; deposits are everyone at your uni who has paid the £50 to hold a trip spot."
            />
            <div className="divide-y divide-line">
              {rows.map((r, i) => (
                <div
                  key={`${i}-${r.name}-${r.uni}`}
                  className={cn(
                    "px-4 py-3 grid grid-cols-[2rem_minmax(0,1fr)_repeat(3,3.4rem)] min-[700px]:grid-cols-[2rem_minmax(0,1fr)_repeat(4,5rem)] gap-x-3 items-center",
                    r.mine && "bg-surface-2",
                  )}
                >
                  <span className="text-[13px] font-semibold tabular-nums text-muted">{i + 1}</span>
                  <div className="min-w-0">
                    <div className="text-[14px] font-semibold text-ink truncate">
                      <Who r={r} hide={hide} />
                      {r.mine && (
                        <Tag tone="violet" dot={false} className="ml-2">
                          You
                        </Tag>
                      )}
                    </div>
                    <div className="text-[12px] text-muted truncate">
                      <Who r={r} hide={hide} sub />
                    </div>
                  </div>
                  <Cell label="Sign-ups" value={r.signups_month} />
                  <Cell label="Deposits" value={r.deposits} />
                  <Cell label="Mates" value={r.mates} className="hidden min-[700px]:block" />
                  <Cell label="Score" value={r.score} strong />
                </div>
              ))}
            </div>
          </Panel>
          <p className="text-[12.5px] text-muted">
            Sign-ups count from 1 November. A deposit is someone at your uni who has paid the £50 to
            hold a place on the trip. Other ambassadors stay anonymous: you see their real numbers, not who they are.
          </p>
        </>
      )}
    </div>
  );
}

function Cell({
  label,
  value,
  strong,
  className,
}: {
  label: string;
  value: number;
  strong?: boolean;
  className?: string;
}) {
  return (
    <div className={cn("text-right", className)}>
      <div className="text-[10.5px] uppercase tracking-wide text-muted">{label}</div>
      <div
        className={cn(
          "text-[14px] tabular-nums",
          strong ? "font-semibold text-ink" : "text-secondary",
        )}
      >
        {value}
      </div>
    </div>
  );
}
