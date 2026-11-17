import type { LeadRow } from "@/components/concierge/Leads";

/** The example ambassador the /demo page is shown as. Her code is the example the tour already uses. */
export const DEMO_AMBASSADOR = { name: "Maya Patel", firstName: "Maya", uni: "University of Exeter", code: "MAYAEXETER" } as const;

// From the top of the hour, so the examples keep the same times across reloads (the portal remembers people by
// name and sign-up time).
const HOUR = Math.floor(Date.now() / 3600e3) * 3600e3;
const ago = (hours: number) => new Date(HOUR - hours * 3600e3).toISOString();

function lead(id: string, fields: Partial<LeadRow>): LeadRow {
  return {
    id, kind: "lead", status: "new", user_id: null, advisor_id: null, thread_id: null, university: DEMO_AMBASSADOR.uni, name: null,
    contact: null, contact_consent: false, interested_in: null, travel_window: null, group_size: null, budget: null, notes: null,
    question: null, told_them: null, booking_link: null, created_at: ago(2), advisors: { name: DEMO_AMBASSADOR.name }, ...fields,
  };
}

/** Example leads for My leads. Made up: no real students, no prices, no contact details. */
export const DEMO_LEADS: LeadRow[] = [
  lead("demo-1", { name: "Jess", interested_in: "Vietnam", travel_window: "July, after exams", group_size: "4", budget: "Wants to keep it cheap", notes: "Going with three flatmates. First big trip for all of them.", created_at: ago(3) }),
  lead("demo-2", { kind: "escalation", question: "Is the Exeter uni trip definitely going ahead next summer?", notes: "Asked for the travel society.", told_them: "Uni trips aren't confirmed yet, so this has gone to Ewan and he'll come back to you.", created_at: ago(6) }),
  lead("demo-3", { name: "Priya", interested_in: "Cambodia", travel_window: "Easter", group_size: "9", notes: "Rugby club group. A Squad Leader chance.", status: "contacted", created_at: ago(30) }),
  lead("demo-4", { name: "Tom", interested_in: "Bali", travel_window: "December", group_size: "2", notes: "First time abroad without family.", status: "booked", created_at: ago(80) }),
  lead("demo-5", { name: "Sam", interested_in: "Bali", travel_window: "Summer", group_size: "1", notes: "Went quiet after the first reply.", status: "lost", created_at: ago(200) }),
];

/** Example sign-ups for the demo's Today and Crew (and its Giveaway list): made up, so the team can show the portal
 *  without real students' names on screen. Their Instagram is never opened from the demo. */
export const DEMO_SIGNUPS = [
  ["Jess", "jess.example", 3, "story", false],
  ["Priya", "priya.example", 9, "bio", false],
  ["Tom", null, 20, "library", false],
  ["Sam", "sam.example", 31, "friend", true],
  ["Ellie", "ellie.example", 44, "story", false],
  ["Ben", "ben.example", 52, "su", false],
  ["Grace", null, 70, "halls", false],
  ["Noah", "noah.example", 90, "story", false],
].map(([name, instagram, hours, source, booked]) => ({
  name: name as string,
  instagram: instagram as string | null,
  at: ago(hours as number),
  source: source as string,
  booked: booked as boolean,
}));
