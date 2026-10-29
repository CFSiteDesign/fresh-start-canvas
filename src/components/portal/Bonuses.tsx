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

/** The pot at the finish line: gold coins in a black pot, with a rainbow over it. */
function PotOfGold({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label="A pot of gold">
      <path d="M8 34a24 24 0 0 1 48 0" fill="none" stroke="#ff4d6d" strokeWidth="3.5" />
      <path d="M12.5 34a19.5 19.5 0 0 1 39 0" fill="none" stroke="#ffb703" strokeWidth="3.5" />
      <path d="M17 34a15 15 0 0 1 30 0" fill="none" stroke="#8ac926" strokeWidth="3.5" />
      <path d="M21.5 34a10.5 10.5 0 0 1 21 0" fill="none" stroke="#4cc9f0" strokeWidth="3.5" />
      <ellipse cx="32" cy="38" rx="15" ry="5" fill="#f4c430" stroke="#b8860b" strokeWidth="1.5" />
      <circle cx="26" cy="35.5" r="3.2" fill="#ffd84d" stroke="#b8860b" />
      <circle cx="33" cy="34" r="3.2" fill="#ffd84d" stroke="#b8860b" />
      <circle cx="39" cy="35.8" r="3.2" fill="#ffd84d" stroke="#b8860b" />
      <path d="M15 40c0 10 6 17 17 17s17-7 17-17z" fill="#1d1d22" />
      <rect x="13" y="38" width="38" height="5" rx="2.5" fill="#2b2b33" />
    </svg>
  );
}

const initials = (name: string) => name.trim().slice(0, 2).toUpperCase();

/** The race to 20 as a track: everyone's runner on a lane, a flag at the free trip, and a pot of gold at the finish. */
/** `hideOthers`: an ambassador looking, so the other runners are anonymous (the desk shows names). */
export function RaceTo20({ rows, hideOthers = false }: { rows: Row[]; hideOthers?: boolean }) {
  const r = raceState(rows);
  const anon = (x: Row) => hideOthers && !x.mine;
  const head = r.winner
    ? `${r.winner.mine ? "You" : anon(r.winner) ? "Another ambassador" : `${r.winner.name} (${r.winner.uni})`} got to ${RACE.spots} first and took the pot.`
    : r.there.length > 1
      ? `${r.there.length} ambassadors have hit ${RACE.spots}. Ewan confirms who got there first.`
      : r.leader
        ? `${r.leader.mine ? "You're" : anon(r.leader) ? "Someone's" : `${r.leader.name} is`} out in front on ${r.leader.deposits}. First to ${RACE.spots} takes the pot.`
        : `Everyone's on the start line. First to ${RACE.spots} spots takes the pot: ${RACE.reward}.`;
  const at = (n: number) => `${Math.min(100, (n / RACE.spots) * 100)}%`;
  return (
    <Panel>
      <PanelHeader
        title={`The race to ${RACE.spots}`}
        tip="Spots sold on each uni's trip. The first ambassador to 20 gets an extra $500."
        right={<Tag tone="gold">{`${RACE.prize} pot`}</Tag>}
      />
      <div className="p-4 space-y-4">
        <p className="text-[14px] font-medium text-ink">{head}</p>
        <div className="grid grid-cols-[minmax(0,7.5rem)_1fr_4.5rem] gap-x-3 gap-y-3 items-center pt-4">
          {r.standings.map((x, i) => (
            <div key={`${i}-${x.name}-${x.uni}`} className="contents">
              <div className="min-w-0">
                <div
                  className={cn(
                    "text-[13px] truncate",
                    x.mine ? "font-semibold text-ink" : "text-ink",
                  )}
                >
                  {anon(x) ? <span className="blur-[4px] select-none">Ambassador</span> : x.name}
                  {x.mine ? " (you)" : ""}
                </div>
                <div className="text-[11.5px] text-muted truncate">
                  {anon(x) ? "Another uni" : x.uni} · {x.deposits}
                </div>
              </div>
              <div className="relative h-9 rounded-full bg-surface-2 border border-line">
                {/* The ground covered behind the runner, the gold finish line at 20, five-spot marks, and the free trip at 10. */}
                <span
                  className={cn(
                    "absolute inset-y-0 left-0 rounded-full",
                    x.mine ? "bg-ink/10" : "bg-magenta-tint",
                  )}
                  style={{ width: at(x.deposits) }}
                />
                <span className="absolute -top-1 -bottom-1 right-0 w-1 rounded-full bg-gold" />
                {[5, 15].map((n) => (
                  <span
                    key={n}
                    className="absolute top-1.5 bottom-1.5 w-px bg-line-strong"
                    style={{ left: at(n) }}
                  />
                ))}
                <span
                  className="absolute top-0 bottom-0 w-px bg-success"
                  style={{ left: at(10) }}
                />
                {i === 0 && (
                  <span
                    className="absolute -top-5 -translate-x-1/2 text-[10.5px] font-medium text-success whitespace-nowrap"
                    style={{ left: at(10) }}
                  >
                    Free trip
                  </span>
                )}
                <span
                  className={cn(
                    "absolute top-1/2 -translate-y-1/2 -translate-x-1/2 grid place-items-center h-7 w-7 rounded-full text-[10.5px] font-bold border-2 border-white transition-all",
                    x.mine ? "bg-ink text-white" : "bg-magenta text-white",
                  )}
                  style={{ left: `max(14px, min(calc(100% - 14px), ${at(x.deposits)}))` }}
                  title={`${anon(x) ? "Another ambassador" : x.name}: ${x.deposits} of ${RACE.spots}`}
                >
                  {anon(x) ? "?" : initials(x.name)}
                </span>
              </div>
              {i === 0 ? (
                <div
                  className="flex flex-col items-center"
                  style={{ gridRow: `span ${r.standings.length}` }}
                >
                  <PotOfGold className="w-16 h-16" />
                  <div className="text-[12px] font-semibold text-gold-ink">{RACE.prize}</div>
                  <div className="text-[10.5px] text-muted">at {RACE.spots}</div>
                </div>
              ) : null}
            </div>
          ))}
        </div>
        <p className="text-[12.5px] text-muted">
          Each runner is an ambassador&apos;s spots sold on their uni trip. The green line is 10: a
          free trip. The pot at {RACE.spots} is {RACE.reward} for whoever gets there first.
        </p>
      </div>
    </Panel>
  );
}
