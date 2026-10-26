// The launch plan as data for the PDF, filled in for Exeter as the example.
import { LAUNCH_DAYS, LAUNCH_GROUP_MESSAGES, fillLaunch, launchDayLabel } from "../../../supabase/functions/_shared/portal/launch.ts";
const who = { uni: "Exeter", link: "all-in-concierge.lovable.app/win/exeter" };
const days = LAUNCH_DAYS.map((d) => ({
  date: d.date,
  label: launchDayLabel(d.date),
  title: d.title,
  why: fillLaunch(d.why, who),
  steps: d.steps.map((s) => fillLaunch(s, who)),
  copy: d.copy.map((c) => ({ label: c.label, where: c.where, text: fillLaunch(c.text, who) })),
  message: LAUNCH_GROUP_MESSAGES.find((m) => m.date === d.date) ?? null,
}));
console.log(JSON.stringify(days, null, 1));
