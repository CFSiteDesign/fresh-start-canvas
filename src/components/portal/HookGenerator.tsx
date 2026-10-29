import { useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Panel, PanelHeader } from "@/components/desk/kit";
import { tripHooks, type HookInput } from "@/lib/post-kit";
import type { StudioData } from "@/lib/story-templates";

export const hookInput = (d: StudioData): HookInput => ({
  uni: d.uniShort,
  region: d.region,
  trip: d.trip
    ? {
        destination: d.trip.destination,
        days: d.trip.days,
        weekly: d.trip.weeklyHook,
        route: d.trip.route,
        departs: d.trip.departs,
        spotsLeft: d.trip.spotsLeft,
      }
    : null,
  giveaway: !!d.giveaway,
});

/** Ten opening lines for their own trip at the press of a button, and ten more on every press after. */
export function HookGenerator({ data }: { data: StudioData | null }) {
  const [round, setRound] = useState<number | null>(null);
  if (!data) return null;
  const hooks = round == null ? [] : tripHooks(hookInput(data), round);

  return (
    <Panel tour="hook-generator">
      <PanelHeader
        title="Hooks for your trip"
        tip="The first second decides if people keep watching. Say or show one of these right at the start."
        right={hooks.length ? <CopyBtn text={hooks.join("\n")} /> : undefined}
      />
      {round == null ? (
        <div className="p-4 flex items-center justify-between gap-3 flex-wrap">
          <p className="text-[13.5px] text-secondary">
            Ten opening lines with {data.uniShort}
            {data.trip ? ` and ${data.trip.destination}` : ""} in, ready to copy.
          </p>
          <Btn variant="primary" onClick={() => setRound(0)}>
            Give me 10 hooks
          </Btn>
        </div>
      ) : (
        <>
          <ol className="divide-y divide-line">
            {hooks.map((h, i) => (
              <li key={h} className="px-4 py-2.5 flex items-center gap-3">
                <span className="w-5 shrink-0 text-[12px] font-semibold text-muted tabular-nums">
                  {i + 1}
                </span>
                <span className="flex-1 min-w-0 text-[14px] leading-snug text-ink">{h}</span>
                <CopyBtn text={h} />
              </li>
            ))}
          </ol>
          <div className="px-4 py-3 border-t border-line flex items-center justify-between gap-3">
            <span className="text-[12px] text-muted">Pick one, film it, post it.</span>
            <Btn size="sm" onClick={() => setRound((r) => (r ?? 0) + 1)}>
              10 more
            </Btn>
          </div>
        </>
      )}
    </Panel>
  );
}
