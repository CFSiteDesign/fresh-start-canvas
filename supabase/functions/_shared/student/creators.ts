// Creator ambassadors: people who aren't at a uni but bring their own mates and followers along while making content
// (Amber, 16 Nov 2026). Everything in the portal hangs off a university, so each creator has their own "uni" record
// (Amber's Crew), but nothing a student or the creator sees calls it a uni: the giveaway is "Amber × Mad Monkey",
// it's open to anyone 18+, it's left out of the uni picker and the uni-vs-uni table, and the posts and stories are
// written in the creator's own voice ("come to Cambodia with me").
//
// Keyed by the record's link name (/win/<slug>, /trip/<slug>), like the info packs. To add a creator: set up their
// "uni" on the desk as for Amber, then add a line here.

export type Creator = { /** Their first name, as students see it. */ name: string };

export const CREATORS: Record<string, Creator> = {
  "ambers-crew": { name: "Amber" },
};

/** The creator behind a "uni", or null for a real uni. */
export function creatorFor(slug: string | null | undefined): Creator | null {
  return slug ? (CREATORS[slug] ?? null) : null;
}
