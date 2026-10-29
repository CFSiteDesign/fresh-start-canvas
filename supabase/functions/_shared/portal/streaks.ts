// Posting streaks on the Content ideas tab: the days in a row an ambassador has posted something. A day counts when
// they tick it off: a day on This week's plan, Mark posted on an idea, or "I posted today". The days live in
// ambassador_posts (their own, one row per thing posted), so the streak follows them from Safari to the app.

export type Streak = {
  /** Days in a row up to today, or up to yesterday while today's still open. */
  current: number;
  best: number;
  postedToday: boolean;
  /** Monday to Sunday of this week: posted or not. */
  week: boolean[];
  total: number;
};

const DAY = 86_400_000;
const toDay = (iso: string) => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);

/** A date as yyyy-mm-dd in the ambassador's own time zone (their phone's), so midnight is their midnight. */
export function localDay(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function streak(dates: string[], today: string): Streak {
  const days = [...new Set(dates.filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)).map(toDay))].sort((a, b) => a - b);
  const set = new Set(days);
  const t = toDay(today);

  let best = 0;
  let run = 0;
  let prev = Number.NaN;
  for (const d of days) {
    run = d === prev + 1 ? run + 1 : 1;
    best = Math.max(best, run);
    prev = d;
  }

  const postedToday = set.has(t);
  let current = 0;
  for (let d = postedToday ? t : t - 1; set.has(d); d--) current++;

  // 1970-01-01 was a Thursday: day 4 is the first Monday.
  const monday = t - ((t - 4) % 7 + 7) % 7;
  const week = Array.from({ length: 7 }, (_, i) => set.has(monday + i));

  return { current, best, postedToday, week, total: days.length };
}

/** For the Concierge: their streak in words it can use. */
export function streakView(dates: string[], today: string) {
  const s = streak(dates, today);
  return {
    streak_days: s.current,
    best_streak: s.best,
    posted_today: s.postedToday,
    days_posted_this_week: s.week.filter(Boolean).length,
    where: "Their streak is at the top of the Content ideas tab. A day counts when they tick it off: a day on This week's plan, Mark posted on an idea, or I posted today.",
    ...(s.current && !s.postedToday ? { nudge: `Post today to keep the ${s.current}-day streak going.` } : {}),
  };
}
