import { Panel, PanelHeader, Tag, cn } from "@/components/desk/kit";
import { BONUS_LADDER, RACE, bonusProgress, raceState } from "@/lib/student/shared";

/** Their place on the bonus ladder: what they've reached, the next step and how far it is, and the perks. */
export function BonusLadder({ sold, short }: { sold: number; short: string }) {
  const p = bonusProgress(sold);
  return (
    <Panel>
      <PanelHeader
        title="Your bonuses"
        tip="A spot is a student booked on your uni's trip. Bonuses come from real sales, on top of your commission."
      />
      <div className="p-4 space-y-4">
        <p className="text-[15px] font-semibold text-ink">
          All of this, and you still go on the trip.
        </p>
        <div className="grid grid-cols-4 gap-2">
          {BONUS_LADDER.map((m) => {
            const done = p.sold >= m.spots;
            const next = p.next?.spots === m.spots;
            return (
              <div
                key={m.spots}
                className={cn(
                  "rounded-xl sq border p-2.5 text-center",
                  done
                    ? "bg-success-tint border-success"
                    : next
                      ? "border-ink bg-surface"
                      : "border-line bg-surface-2",
                )}
              >
                <div className="text-[11px] uppercase tracking-wide text-muted">
                  {m.spots} spots
                </div>
                <div
                  className={cn(
                    "text-[15px] font-semibold tabular-nums",
                    done ? "text-success" : "text-ink",
                  )}
                >
                  {m.short}
                </div>
                <div className="text-[11px] text-muted">
                  {done ? "Reached" : next ? "Next" : " "}
                </div>
              </div>
            );
          })}
        </div>
        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between gap-2 text-[13px]">
            <span className="text-ink">
              <span className="font-semibold tabular-nums">{p.sold}</span>{" "}
              {p.sold === 1 ? "spot" : "spots"} sold at {short}
            </span>
            <span className="text-secondary">
              {p.next ? `${p.toGo} more for ${p.next.reward}` : "Top of the ladder"}
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
            <div
              className="h-full bg-success transition-all"
              style={{ width: `${Math.round(p.step * 100)}%` }}
            />
          </div>
        </div>
        <ul className="space-y-1.5 text-[13.5px] leading-[1.5] text-ink">
          <li>
            <span className="font-semibold">The race to {RACE.spots}:</span> the first ambassador to
            sell {RACE.spots} spots gets {RACE.reward}. The League tab shows who&apos;s closest.
          </li>
          <li>
            <span className="font-semibold">Free nights:</span> one at any Mad Monkey for every
            person on your trip.{" "}
            {p.freeNights ? `That's ${p.freeNights} so far.` : "21 people booked = 21 nights."}
          </li>
          <li>
            <span className="font-semibold">Your content:</span> make great content on the trip and
            we&apos;ll share the best of it on Mad Monkey&apos;s channels.
          </li>
        </ul>
        <div className="rounded-xl sq bg-gold-tint p-3.5">
          <div className="text-[11.5px] uppercase tracking-wide text-gold-ink">The big one</div>
          <div className="text-[16px] font-semibold text-ink">
            Ambassador of the year: six months of free travel
          </div>
        </div>
      </div>
    </Panel>
  );
}

type Row = { name: string; uni: string; mine: boolean; deposits: number };

/** Everyone's spots sold against the first-to-20 prize. */
export function RaceTo20({ rows }: { rows: Row[] }) {
  const r = raceState(rows);
  const head = r.winner
    ? `${r.winner.name} (${r.winner.uni}) got to ${RACE.spots} first.`
    : r.there.length > 1
      ? `${r.there.length} ambassadors have hit ${RACE.spots}. Ewan confirms who got there first.`
      : r.leader
        ? `${r.leader.mine ? "You're" : `${r.leader.name} is`} closest, on ${r.leader.deposits}.`
        : `Nobody has sold a spot yet. The first to ${RACE.spots} gets ${RACE.reward}.`;
  return (
    <Panel>
      <PanelHeader
        title={`The race to ${RACE.spots}`}
        tip="Spots sold on each uni's trip. The first ambassador to 20 gets an extra $500."
        right={<Tag tone="magenta">{`+${RACE.prize}`}</Tag>}
      />
      <div className="p-4 space-y-3">
        <p className="text-[13.5px] text-ink">{head}</p>
        <div className="space-y-2">
          {r.standings.map((x) => (
            <div
              key={`${x.name}-${x.uni}`}
              className="grid grid-cols-[minmax(0,9rem)_1fr_2.5rem] items-center gap-3"
            >
              <div className="min-w-0">
                <div
                  className={cn(
                    "text-[13px] truncate",
                    x.mine ? "font-semibold text-ink" : "text-ink",
                  )}
                >
                  {x.name}
                  {x.mine ? " (you)" : ""}
                </div>
                <div className="text-[11.5px] text-muted truncate">{x.uni}</div>
              </div>
              <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
                <div
                  className={cn("h-full", x.mine ? "bg-ink" : "bg-magenta")}
                  style={{
                    width: `${Math.min(100, Math.round((x.deposits / RACE.spots) * 100))}%`,
                  }}
                />
              </div>
              <div className="text-right text-[13px] font-semibold tabular-nums text-ink">
                {x.deposits}
              </div>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  );
}
