import { Link } from "@tanstack/react-router";

import { useMyUni } from "@/components/portal/useMyUni";
import { doubleWeek, inLaunchWeek } from "@/lib/student/shared";

/**
 * The double week banner (Ewan, 16 Nov 2026): a giveaway's first week open, every entry counts double, so a new
 * ambassador knows from day one that this is the week to push. On every portal tab until the week's over.
 */
export function DoubleWeekBanner({ demo }: { demo?: boolean }) {
  const { uni } = useMyUni(demo);
  const opened = uni?.giveaway_opened_at ?? null;
  const week = uni?.giveaway_live ? doubleWeek(opened) : null;
  // Launch week (1 to 7 Nov 2026) had its own graphics and wording.
  if (!week || inLaunchWeek()) return null;
  return (
    <div className="panel mb-5 p-4 border-2 border-[#ff01aa] bg-[#fff0fa]">
      <div className="flex items-start gap-3 flex-wrap">
        <div className="text-[26px] leading-none" aria-hidden>
          🔥
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[15px] font-semibold text-ink">
            Your double week is on: {week.daysLeft === 1 ? "last day" : `${week.daysLeft} days left`}
          </div>
          <p className="mt-0.5 text-[13.5px] leading-[1.55] text-secondary">
            Your giveaway&apos;s first week, every entry counts double until <b className="text-ink">{week.label}</b>:
            sign-ups, mates, follows and story shares. It&apos;s the best week to get people in, so post your link
            everywhere.
          </p>
        </div>
        <Link to={demo ? "/demo/giveaway" : "/portal/giveaway"} className="btn-base h-9 px-4 rounded-full bg-ink text-white text-[13px] hover:opacity-90 shrink-0">
          Get stories
        </Link>
      </div>
    </div>
  );
}
