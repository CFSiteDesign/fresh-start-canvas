// The trip for a parent: what the portal's Share sheet and the trip page's "Send it to my parents" say about what's
// organised. Only what the trip's own "included" list says (itineraries.ts), in plain words.

/** What's organised, in one sentence for a parent, from the trip's own "included" list: only what's on it. */
export function includedLine(included: string[]) {
  const has = (re: RegExp) => included.some((i) => re.test(i));
  const parts = [
    has(/\bbeds?\b|nights? at mad monkey|accommodation/i) && "every night's bed",
    has(/transport|transfer|ferr|bus\b/i) && "the transport between stops",
    has(/activit/i) && "the activities",
  ].filter(Boolean) as string[];
  const crew = has(/crew/i);
  if (!parts.length) return crew ? "There's a 24/7 local crew with us." : "";
  const list = parts.length > 1 ? `${parts.slice(0, -1).join(", ")} and ${parts.at(-1)}` : parts[0]!;
  return `It's all organised: ${list} ${parts.length > 1 ? "are" : "is"} included${crew ? ", and there's a 24/7 local crew with us" : ""}.`;
}
