import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Panel, PanelHeader, Tag, cn } from "@/components/desk/kit";
import { uniShort, useMyUni } from "@/components/portal/useMyUni";
import { LAUNCH_DAYS, fillLaunch, launchDayLabel, launchState } from "@/lib/launch";

// Ticked days live in this browser only, like the weekly plan's. Wrapped: storage can be blocked.
const KEY = "mm-launch";
function loadDone(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]") as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}
function saveDone(done: string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(done));
  } catch {
    // keeps working for this visit
  }
}

/** Their uni's short name and giveaway link, for the words to paste. */
function useWords(demo?: boolean) {
  const { uni } = useMyUni(demo);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  return {
    uni: uni ? uniShort(uni) : "your uni",
    link: uni?.slug && uni.giveaway_live ? `${origin}/win/${uni.slug}` : null,
  };
}

/** The giveaway's launch, one job a day from the Friday before it opens to the last day entries count double. */
export function LaunchWeek({
  demo,
  onGraphic,
}: {
  demo?: boolean | undefined;
  /** Opens Story Studio on a design. */
  onGraphic?: ((template: string) => void) | undefined;
}) {
  const words = useWords(demo);
  const state = launchState();
  const today = state.phase === "on" ? state.index : -1;
  const [done, setDone] = useState<string[]>([]);
  // Days gone by fold up, so today is the first thing open.
  const [shut, setShut] = useState<string[]>(
    LAUNCH_DAYS.slice(0, Math.max(0, today)).map((d) => d.date),
  );
  useEffect(() => setDone(loadDone()), []);

  function tick(date: string) {
    const next = done.includes(date) ? done.filter((d) => d !== date) : [...done, date];
    setDone(next);
    saveDone(next);
  }
  const fill = (t: string) => fillLaunch(t, words);
  const count = LAUNCH_DAYS.filter((d) => done.includes(d.date)).length;

  return (
    <div className="space-y-4">
      <Panel>
        <PanelHeader
          title={`Launch week: ${count} of ${LAUNCH_DAYS.length} done`}
          tip="One job a day. Tick each one off when it's done."
          right={<Tag tone="magenta">Entries count double 1 to 7 Nov</Tag>}
        />
        <div className="p-4 space-y-3">
          <p className="text-[13.5px] leading-[1.55] text-ink">
            {state.phase === "on" ? (
              <>
                Day {today + 1} of {LAUNCH_DAYS.length}. Today:{" "}
                <span className="font-semibold">{state.day.title}</span>.
              </>
            ) : state.phase === "before" ? (
              <>
                The giveaway opens on <span className="font-semibold">Sunday 1 November</span>, and
                the plan starts on {launchDayLabel(LAUNCH_DAYS[0]!.date)}. Before then: put your link in your bio, print
                your posters and line up your group chats.
              </>
            ) : (
              <>Launch week&apos;s done. Your weekly plan is under This week.</>
            )}
          </p>
          {!words.link && (
            <p className="text-[12.5px] text-gold-ink">
              Your uni&apos;s giveaway isn&apos;t switched on yet, so the words below say [your
              giveaway link]. Ewan&apos;s on it.
            </p>
          )}
          <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
            <div
              className="h-full bg-success transition-all"
              style={{ width: `${(count / LAUNCH_DAYS.length) * 100}%` }}
            />
          </div>
        </div>
      </Panel>

      {LAUNCH_DAYS.map((d, i) => {
        const closed = shut.includes(d.date);
        const ok = done.includes(d.date);
        return (
          <Panel key={d.date} className={cn(i === today && "ring-2 ring-violet")}>
            <div className="p-4 space-y-3">
              <div className="flex items-start justify-between gap-3">
                <button
                  type="button"
                  className="min-w-0 text-left"
                  onClick={() =>
                    setShut((s) => (closed ? s.filter((x) => x !== d.date) : [...s, d.date]))
                  }
                >
                  <div className="text-[12px] text-muted">{launchDayLabel(d.date)}</div>
                  <h3 className="text-[15.5px] font-semibold text-ink">{d.title}</h3>
                </button>
                <div className="flex items-center gap-2 shrink-0">
                  {i === today && <Tag tone="violet">Today</Tag>}
                  <Btn size="sm" variant={ok ? "primary" : undefined} onClick={() => tick(d.date)}>
                    {ok ? "Done" : "Mark done"}
                  </Btn>
                </div>
              </div>
              {!closed && (
                <>
                  <p className="text-[13.5px] leading-[1.55] text-secondary">{fill(d.why)}</p>
                  <ol className="list-decimal pl-5 space-y-1 text-[13.5px] leading-[1.55] text-ink">
                    {d.steps.map((s) => (
                      <li key={s}>{fill(s)}</li>
                    ))}
                  </ol>
                  {d.copy.map((c) => (
                    <div key={c.label} className="rounded-xl sq bg-surface-2 p-3.5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12px] font-medium text-secondary">
                          {c.label} · {c.where}
                        </span>
                        <CopyBtn text={fill(c.text)} />
                      </div>
                      <p className="text-[14px] leading-[1.6] text-ink whitespace-pre-wrap">
                        {fill(c.text)}
                      </p>
                    </div>
                  ))}
                  {d.template && onGraphic && (
                    <Btn size="sm" onClick={() => onGraphic(d.template!)}>
                      Make the graphic
                    </Btn>
                  )}
                </>
              )}
            </div>
          </Panel>
        );
      })}
      <p className="text-[12.5px] text-muted">
        Not sure how to do one? Ask the Concierge: it knows today&apos;s job and has your link.
      </p>
    </div>
  );
}

/** A line at the top of the Concierge tab until launch week's over: the countdown, then today's job. */
export function LaunchCard() {
  const words = useWords();
  const state = launchState();
  if (state.phase === "over") return null;
  const to =
    typeof window !== "undefined" && window.location.pathname.startsWith("/demo")
      ? "/demo/ideas"
      : "/portal/ideas";
  return (
    <Panel>
      <div className="p-4 flex items-center gap-4 flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="text-[14px] font-semibold text-ink">
            {state.phase === "on"
              ? `Launch week, day ${state.index + 1}: ${state.day.title}`
              : "The giveaway launches on Sunday 1 November"}
          </div>
          <div className="text-[13px] text-secondary">
            {state.phase === "on"
              ? fillLaunch(state.day.why, words)
              : `Your launch plan starts on ${launchDayLabel(LAUNCH_DAYS[0]!.date)}${state.days_to_go > 0 ? `, in ${state.days_to_go} day${state.days_to_go === 1 ? "" : "s"}` : ""}. One job a day, with the words ready to paste.`}
          </div>
        </div>
        <Link
          to={to as "/portal/ideas"}
          className="btn-base h-9 px-4 rounded-full bg-ink text-white text-[13px] hover:opacity-90"
        >
          {state.phase === "on" ? "Today's job" : "See the plan"}
        </Link>
      </div>
    </Panel>
  );
}
