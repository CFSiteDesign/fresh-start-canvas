import { Link, useRouterState } from "@tanstack/react-router";

import { useMyUni } from "@/components/portal/useMyUni";
import { doubleWeek, inLaunchWeek } from "@/lib/student/shared";

/** The double week, while it's on: a giveaway's first week open, every entry counts double (Ewan, 16 Nov 2026).
 *  Null when it isn't on. */
export function useDoubleWeek(demo?: boolean) {
  const { uni } = useMyUni(demo);
  const opened = uni?.giveaway_opened_at ?? null;
  const week = uni?.giveaway_live ? doubleWeek(opened) : null;
  // Launch week (1 to 7 Nov 2026) had its own graphics and wording.
  return !week || inLaunchWeek() ? null : week;
}

/** The double week banner, so a new ambassador knows from day one that this is the week to push. On every portal
 *  page but Today, which carries it in its own header. */
export function DoubleWeekBanner({ demo }: { demo?: boolean }) {
  const week = useDoubleWeek(demo);
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const base = demo ? "/demo" : "/portal";
  if (!week || pathname === base || pathname === `${base}/`) return null;
  return (
    <Link
      to={demo ? "/demo/giveaway" : "/portal/giveaway"}
      className="mb-5 rounded-[18px] bg-[#0E2B26] text-[#F3F7F2] pl-3 pr-4 py-2.5 flex items-center gap-3 shadow-[0_18px_44px_-24px_rgba(14,43,38,.42)] hover:bg-[#143A33] transition-colors"
    >
      <span
        className="h-9 w-9 rounded-full bg-[#FFB238] grid place-items-center text-[18px] shrink-0"
        aria-hidden
      >
        🔥
      </span>
      <span className="min-w-0 flex-1 leading-tight">
        <span className="block text-[14.5px] font-extrabold amb-wide">
          Double week · {week.daysLeft === 1 ? "last day" : `${week.daysLeft} days left`}
        </span>
        <span className="block text-[12.5px] text-[#C9D9D1] truncate">
          Every entry counts double until {week.label}
        </span>
      </span>
      <span className="text-[13px] font-bold text-[#FFB238] shrink-0">Stories →</span>
    </Link>
  );
}
