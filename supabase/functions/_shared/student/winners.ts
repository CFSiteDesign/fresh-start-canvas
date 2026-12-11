// Last month's winners, for the ambassador whose giveaway page they entered on (Ewan, 5 Dec 2026: "launch it in their
// concierge, give them the name, and then also get them to DM"). The ambassador DMs their winner, the winner claims
// with Mad Monkey's customer service (Kyle Kenny, 3 Dec 2026: email CS@madmonkeyhostels.com and mention STUDENT
// AMBASSADOR WIN), and the ambassador announces them once the winner says their first name can be shared.
// A uni's winners are its own monthly draw's, plus the shared "every uni" draw's when that winner entered there.
// Voided draws (redrawn) never show. First name and Instagram only, as in Crew: never a number or an email.

import { drawMonth, monthName, previousMonth } from "./dates.ts";
import { creatorFor } from "./creators.ts";
import { christmasTrip, type DrawKind, type GiveawayAdminStore } from "./giveaway.ts";

/** How a winner claims (Kyle Kenny, Mad Monkey, 3 Dec 2026). */
export const CLAIM = {
  email: "CS@madmonkeyhostels.com",
  phrase: "STUDENT AMBASSADOR WIN",
} as const;
export const claimLine = () =>
  `To claim it and book your stay, email ${CLAIM.email} and mention ${CLAIM.phrase}.`;
/** From the terms: 48 hours to reply, and the nights taken within 12 months of the draw. */
export const REPLY_HOURS = 48;

export type UniWinner = {
  drawId: string;
  kind: DrawKind;
  /** "2026-11". */
  period: string;
  /** "November". */
  month: string;
  /** True for the shared draw across every uni, false for the uni's own. */
  shared: boolean;
  first: string;
  instagram: string | null;
  /** "7 free nights at Mad Monkey, for you and a mate". */
  prize: string;
  /** "drawn": waiting on the winner. "confirmed": the desk has checked them ("They check out"). */
  status: "drawn" | "confirmed";
  drawnAt: string;
  /** The day the nights have to be taken by: 12 months after the draw. "2 December 2027". */
  takeBy: string;
};

const firstOf = (name: string | null) => (name ?? "").trim().split(/\s+/)[0] || "your winner";
const lower = (s: string) => `${s.charAt(0).toLowerCase()}${s.slice(1)}`;
const cap = (s: string) => `${s.charAt(0).toUpperCase()}${s.slice(1)}`;

/** Last month's winners at this uni (or creator page), own draw first. */
export async function winnersFor(
  store: Pick<GiveawayAdminStore, "drawsInPeriod" | "entrantsById">,
  universityId: string,
  now = new Date(),
): Promise<UniWinner[]> {
  const period = previousMonth(drawMonth(now));
  const draws = (await store.drawsInPeriod("monthly", period)).filter((d) => d.status !== "voided");
  if (!draws.length) return [];
  const people = new Map(
    (await store.entrantsById(draws.map((d) => d.winner_id))).map((e) => [e.id, e]),
  );
  const out: UniWinner[] = [];
  for (const d of draws) {
    const e = people.get(d.winner_id);
    if (!e) continue;
    const shared = d.university_id === null;
    if (shared ? e.university_id !== universityId : d.university_id !== universityId) continue;
    const drawn = new Date(d.created_at);
    const takeBy = new Date(
      Date.UTC(drawn.getUTCFullYear() + 1, drawn.getUTCMonth(), drawn.getUTCDate()),
    );
    out.push({
      drawId: d.id,
      kind: d.kind,
      period: d.period,
      month: monthName(d.period),
      shared,
      first: firstOf(e.first_name),
      instagram: e.instagram_handle?.replace(/^@/, "") || null,
      prize: d.prize,
      status: d.status === "confirmed" ? "confirmed" : "drawn",
      drawnAt: d.created_at,
      takeBy: takeBy.toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    });
  }
  return out.sort((a, b) => Number(a.shared) - Number(b.shared));
}

export type WinnerWho = { ambassador: string; uni: string; uniSlug: string | null };

/** The DM the ambassador sends their winner on Instagram: you've won, how to claim (Kyle's line), reply in 48 hours,
 *  and may I share your first name. */
export function winnerDm(w: UniWinner, who: WinnerWho) {
  const creator = !!creatorFor(who.uniSlug);
  const me = firstOf(who.ambassador);
  return [
    `Hey ${w.first}! It's ${me}${creator ? "" : `, Mad Monkey's ambassador at ${who.uni}`} 🐒 You've won ${creator ? "my Mad Monkey" : "our"} ${w.month} giveaway 🎉 ${cap(w.prize)}${/mate/.test(w.prize) ? " (a dorm bed each, at any Mad Monkey hostel)" : " (a dorm bed at any Mad Monkey hostel)"}.`,
    `${claimLine()} Take the nights any time before ${w.takeBy}.`,
    `Reply here within ${REPLY_HOURS} hours so I know you've got this, or we have to draw someone else.`,
    `And is it OK if I share your first name when I announce it? A selfie would be amazing too, but only if you want.`,
  ].join("\n\n");
}

/** What the ambassador posts once the winner's said yes to their name: the story's words (the calm look, slap.ts)
 *  and the caption. */
export function winnerAnnouncement(
  w: UniWinner,
  who: WinnerWho,
  link: string | null,
  now = new Date(),
) {
  const creator = !!creatorFor(who.uniSlug);
  const won = cap(w.prize).replace("for you and a mate", "for them and a mate");
  const [what, extra] = won.split(", ");
  const xmas = christmasTrip(now);
  const next = xmas
    ? `${xmas.name} is open now, drawn ${xmas.drawnShort}.`
    : `${monthName(drawMonth(now))}'s draw is open now.`;
  const tag = w.instagram ? `@${w.instagram}` : w.first;
  return {
    tape: [`${creator ? "My" : `${who.uni}'s`} ${w.month} winner`],
    head: ["Congrats", `${w.first}.`] as [string, string],
    rows: [what!, ...(extra ? [cap(extra)] : [])],
    pill: next,
    cta: "Enter the next one ↓",
    // Tags Mad Monkey, so they see it (Kyle Kenny, 11 Dec 2026), and says it's an ad, like every caption.
    caption: `${w.month}'s winner is ${tag} 🎉 ${won}. ${next} Free to enter${link ? `: ${link}` : ", link in my bio"}\n#ad @madmonkeyhostels ambassador`,
  };
}

/** For the Concierge: who won, and what the ambassador does next, in a few lines. */
export function winnersBrief(ws: UniWinner[], who: WinnerWho) {
  if (!ws.length) return "";
  const lines = ws.map(
    (w) =>
      `- ${w.first}${w.instagram ? ` (@${w.instagram})` : ""}: ${w.shared ? "the shared draw across every uni, entered on this page" : "this page's own draw"}, ${lower(w.prize)}. ${w.status === "confirmed" ? "Checked by Mad Monkey." : "Waiting on the winner's reply."}`,
  );
  return [
    `${who.uni}'s ${ws[0]!.month} giveaway winner${ws.length > 1 ? "s" : ""}:`,
    ...lines,
    `What the ambassador does: DM the winner on Instagram (the ready message is on Today, under "Your ${ws[0]!.month} winner"). ${claimLine()} The winner replies within ${REPLY_HOURS} hours. Once the winner says their first name can be shared, post the winner story from Today. Never share a winner's surname, number or email.`,
  ].join("\n");
}
