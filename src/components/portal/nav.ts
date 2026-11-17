// The ambassador portal's map (Ewan, 18 Nov 2026: fewer, clearer places than the old row of ten tabs).
// Five sections in the phone's bottom bar, each with its own pages as tabs along the top of the section.
// Every old address still works: the pages kept their routes, they just live in a section now.

export type PortalBase = "/portal" | "/demo";

export type SectionKey = "today" | "post" | "crew" | "trip" | "me" | "ask";

type Page = { path: string; label: string };
type Section = { key: SectionKey; label: string; pages: Page[] };

const SECTIONS: Section[] = [
  { key: "today", label: "Today", pages: [{ path: "", label: "Today" }] },
  {
    key: "post",
    label: "Post",
    pages: [
      { path: "/marketing", label: "Ready to post" },
      { path: "/ideas", label: "Content ideas" },
      { path: "/giveaway", label: "Giveaway" },
    ],
  },
  {
    key: "crew",
    label: "Crew",
    pages: [
      { path: "/crew", label: "Sign-ups" },
      { path: "/leads", label: "My leads" },
      { path: "/link", label: "Booking link" },
    ],
  },
  {
    key: "trip",
    label: "Trip",
    pages: [
      { path: "/trip", label: "My trip" },
      { path: "/sell", label: "Sell" },
    ],
  },
  {
    key: "me",
    label: "Me",
    pages: [
      { path: "/earnings", label: "Earnings" },
      { path: "/league", label: "League" },
    ],
  },
  { key: "ask", label: "Concierge", pages: [{ path: "/concierge", label: "Concierge" }] },
];

/** The five in the bottom bar (the Concierge has its own button at the top). */
export const MAIN_SECTIONS = SECTIONS.filter((s) => s.key !== "ask");

export function sectionHref(base: PortalBase, s: Section) {
  return `${base}${s.pages[0]!.path}`;
}

export function pageHref(base: PortalBase, p: Page) {
  return `${base}${p.path}`;
}

/** Which section a path is in, e.g. /portal/leads is Crew. */
export function sectionFor(base: PortalBase, pathname: string): Section {
  const rest = pathname.startsWith(base) ? pathname.slice(base.length).replace(/\/+$/, "") : "";
  if (!rest) return SECTIONS[0]!;
  return (
    SECTIONS.find((s) =>
      s.pages.some((p) => p.path && (rest === p.path || rest.startsWith(`${p.path}/`))),
    ) ?? SECTIONS[0]!
  );
}

export type { Section, Page };

/** The Concierge page's address: ?ask= puts a question in the box (from Today's buttons), ?chat= opens a chat. */
export type ConciergeSearch = { ask?: string; chat?: string };
export const conciergeSearch = (s: Record<string, unknown>): ConciergeSearch => ({
  ...(typeof s["ask"] === "string" && s["ask"] ? { ask: s["ask"].slice(0, 500) } : {}),
  ...(typeof s["chat"] === "string" && s["chat"] ? { chat: s["chat"] } : {}),
});

/** My leads' address: ?view= opens a list (all, new, …), ?lead= opens one lead (Today's "Ewan answered" links here). */
export type LeadsSearch = {
  view?: "new" | "escalation" | "contacted" | "booked" | "lost" | "all";
  lead?: string;
};
const LEAD_VIEW_NAMES = ["new", "escalation", "contacted", "booked", "lost", "all"] as const;
export const leadsSearch = (s: Record<string, unknown>): LeadsSearch => ({
  ...(typeof s["view"] === "string" && (LEAD_VIEW_NAMES as readonly string[]).includes(s["view"])
    ? { view: s["view"] as NonNullable<LeadsSearch["view"]> }
    : {}),
  ...(typeof s["lead"] === "string" && s["lead"] ? { lead: s["lead"] } : {}),
});

/** Crew's address: ?filter= opens one list (Today's "Check in with 2 people" opens Check in). */
export type CrewSearch = { filter?: "new" | "checkin" | "messaged" | "booked" | "all" };
const CREW_FILTERS = ["new", "checkin", "messaged", "booked", "all"] as const;
export const crewSearch = (s: Record<string, unknown>): CrewSearch =>
  typeof s["filter"] === "string" && (CREW_FILTERS as readonly string[]).includes(s["filter"])
    ? { filter: s["filter"] as NonNullable<CrewSearch["filter"]> }
    : {};
