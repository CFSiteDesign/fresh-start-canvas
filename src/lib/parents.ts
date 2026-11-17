// The trip for a parent: what the portal's Share sheet and the trip page's "Send it to my parents" say about what's
// organised. Only what the trip's own "included" list says (itineraries.ts), in plain words.

/** What's organised, in one sentence for a parent, from the trip's own "included" list: only what's on it. */
export function includedLine(included: string[]) {
  const has = (re: RegExp) => included.some((i) => re.test(i));
  const parts = [
    has(/\bbeds?\b|nights? at mad monkey|accommodation/i) && {
      words: "every night's bed",
      plural: false,
    },
    has(/transport|transfer|ferr|bus\b/i) && {
      words: "the transport between stops",
      plural: false,
    },
    has(/activit/i) && { words: "the activities", plural: true },
  ].filter(Boolean) as { words: string; plural: boolean }[];
  const crew = has(/crew/i);
  if (!parts.length) return crew ? "There's a 24/7 local crew with us." : "";
  const words = parts.map((p) => p.words);
  const list =
    words.length > 1 ? `${words.slice(0, -1).join(", ")} and ${words.at(-1)}` : words[0]!;
  const verb = parts.length > 1 || parts[0]!.plural ? "are" : "is";
  return `It's all organised: ${list} ${verb} included${crew ? ", and there's a 24/7 local crew with us" : ""}.`;
}
