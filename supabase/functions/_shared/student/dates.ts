// Dates for the giveaway and the uni trip, always on the UK clock: the students
// are at UK unis, and the functions run in UTC. Shared by the student pages and
// the edge functions, so it uses nothing but the standard library.

const TZ = "Europe/London";
const DAY = 86_400_000;

/** The UK wall-clock reading of an instant. */
function ukClock(d: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    year: "numeric",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "numeric",
    second: "numeric",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  return { y: get("year"), m: get("month"), d: get("day"), h: get("hour"), min: get("minute"), s: get("second") };
}

/** Minutes the UK is ahead of UTC at that instant: 0 in winter, 60 in summer. */
function ukOffsetMs(d: Date) {
  const c = ukClock(d);
  return Date.UTC(c.y, c.m - 1, c.d, c.h, c.min, c.s) - Math.floor(d.getTime() / 1000) * 1000;
}

/** Midnight at the start of a UK calendar day. Day 0 is the last day of the month before. */
export function ukMidnight(y: number, m: number, day: number) {
  const guess = Date.UTC(y, m - 1, day);
  return new Date(guess - ukOffsetMs(new Date(guess)));
}

/** The giveaway opens on 1 November 2026 and the first 7-nights draw is on 30 November (Ewan, 22 Oct 2026).
 *  Anything earned before then counts towards that first draw. */
export const FIRST_DRAW_MONTH = "2026-11";

/** Launch week, 1 to 7 November 2026 (UK time): every mate who gets in on someone's link is worth double. */
export const LAUNCH_WEEK = { start: "2026-11-01", end: "2026-11-07" } as const;

export function inLaunchWeek(d = new Date()) {
  const day = ukDay(d);
  return day >= LAUNCH_WEEK.start && day <= LAUNCH_WEEK.end;
}

/** "2026-11-16": the UK calendar day of an instant. */
function ukDay(d: Date) {
  const c = ukClock(d);
  return `${c.y}-${String(c.m).padStart(2, "0")}-${String(c.d).padStart(2, "0")}`;
}

/** Every new ambassador's giveaway gets its own double week (Ewan, 16 Nov 2026): every entry counts double from the
 *  moment it opens until the end of the UK day a week later, like launch week did for the first unis. */
export const DOUBLE_WEEK_DAYS = 7;

/** The last double day ("2026-11-23", UK) of a giveaway that opened then; null if it hasn't opened. */
export function doubleWeekEnd(openedAt: string | null | undefined) {
  if (!openedAt) return null;
  const c = ukClock(new Date(openedAt));
  return new Date(Date.UTC(c.y, c.m - 1, c.d + DOUBLE_WEEK_DAYS)).toISOString().slice(0, 10);
}

/** A giveaway's own double week, while it's on: its last day, as "2026-11-23" and "Monday 23 November". */
export function doubleWeek(openedAt: string | null | undefined, d = new Date()) {
  const end = doubleWeekEnd(openedAt);
  if (!end || new Date(openedAt!).getTime() > d.getTime() || ukDay(d) > end) return null;
  const last = new Date(`${end}T12:00:00Z`);
  return {
    until: end,
    label: last.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: TZ }),
    daysLeft: Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${ukDay(d)}T00:00:00Z`)) / DAY) + 1,
  };
}

/** Every entry counts double right now: launch week, or this giveaway's own first week. */
export function doubleEntries(d = new Date(), openedAt?: string | null) {
  return inLaunchWeek(d) || !!doubleWeek(openedAt, d);
}

/** "2026-11": the month whose 7-nights draw this counts towards. Never earlier than the first draw. */
export function drawMonth(d = new Date()) {
  const c = ukClock(d);
  const month = `${c.y}-${String(c.m).padStart(2, "0")}`;
  return month < FIRST_DRAW_MONTH ? FIRST_DRAW_MONTH : month;
}

function splitMonth(month: string) {
  const [y = 1970, m = 1] = month.split("-").map(Number);
  return { y, m };
}

/** The last moment of the month, UK time. */
export function endOfMonth(month: string) {
  const { y, m } = splitMonth(month);
  return new Date(ukMidnight(y, m + 1, 1).getTime() - 1);
}

/** The 7-nights draw runs on the last day of each month. Noon, for display. */
export function drawDate(month = drawMonth()) {
  const { y, m } = splitMonth(month);
  return new Date(ukMidnight(y, m + 1, 0).getTime() + 12 * 3_600_000);
}

export function monthLabel(month: string) {
  const { y, m } = splitMonth(month);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

export function monthName(month: string) {
  return monthLabel(month).split(" ")[0] ?? month;
}

/** The month before, for the desk's "draw last month" default. */
export function previousMonth(month = drawMonth()) {
  const { y, m } = splitMonth(month);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

// Academic terms for the termly draw. Placeholder dates: real ones vary by uni,
// so set them per year. Breaks roll into the next term.
export const TERMS = [
  // The Christmas Trip Giveaway (giveaway.ts christmasTrip): moved from 11 to 17 December (Ewan, 30 Nov 2026), then to
  // close on Christmas Eve and be drawn on Christmas Day, "so we can gift it like a present" (Ewan, 11 Dec 2026).
  // `draw` is the day it's drawn, when that isn't the term's last day.
  { key: "2026-autumn", label: "Autumn term", end: "2026-12-24", draw: "2026-12-25" },
  { key: "2027-spring", label: "Spring term", end: "2027-03-26" },
  { key: "2027-summer", label: "Summer term", end: "2027-06-11" },
] as const;

export type Term = (typeof TERMS)[number];

/** The last moment of a term's final day, UK time. */
export function termEnd(t: Term) {
  const [y = 1970, m = 1, d = 1] = t.end.split("-").map(Number);
  return new Date(ukMidnight(y, m, d + 1).getTime() - 1);
}

export function termFor(d = new Date()): Term {
  return TERMS.find((t) => d.getTime() <= termEnd(t).getTime()) ?? TERMS[TERMS.length - 1]!;
}

export function termByKey(key: string): Term {
  return TERMS.find((t) => t.key === key) ?? TERMS[0];
}

/** The termly draw runs on the term's last day, or on its own `draw` day once the term has closed. Noon, for display. */
export function termDrawDate(key: string) {
  const t = termByKey(key);
  if ("draw" in t) {
    const [y = 1970, m = 1, d = 1] = t.draw.split("-").map(Number);
    return new Date(ukMidnight(y, m, d).getTime() + 12 * 3_600_000);
  }
  return new Date(termEnd(t).getTime() + 1 - 12 * 3_600_000);
}

/** Monday 00:00 of this week, UK time: story shares count once a week. */
export function weekStart(d = new Date()) {
  const c = ukClock(d);
  const weekday = new Date(Date.UTC(c.y, c.m - 1, c.d)).getUTCDay(); // 0 is Sunday
  return ukMidnight(c.y, c.m, c.d - ((weekday + 6) % 7));
}

export function addDays(d: Date, n: number) {
  return new Date(d.getTime() + n * DAY);
}

export function daysUntil(d: Date, from = new Date()) {
  return Math.max(0, Math.ceil((d.getTime() - from.getTime()) / DAY));
}

/** Final balance is due 30 days before departure. */
export function finalBalanceDate(departure: Date) {
  return new Date(departure.getTime() - 30 * DAY);
}

export function longDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: TZ });
}

export function shortDate(d: Date) {
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: TZ });
}
