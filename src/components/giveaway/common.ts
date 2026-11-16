import { useQuery } from "@tanstack/react-query";

import { deskApi, tripDeskApi } from "@/lib/student/api";
import { emailLink, welcomeMessage, welcomeTripFor, whatsappLink, type DeskEntrant, type DeskTrip } from "@/lib/student/shared";

/** Every uni's trip, for the welcome's trip lines. The same list (and cache) as the Uni trips page. */
export function useWelcomeTrips() {
  const q = useQuery({ queryKey: ["tr-trips"], queryFn: tripDeskApi.trips });
  // If the trips can't be read, the welcome still goes, just without the trip lines.
  return { trips: q.isError ? [] : q.data?.trips, query: q };
}

export function useGiveawayUnis() {
  return useQuery({ queryKey: ["gw-unis"], queryFn: async () => (await deskApi.unis()).unis });
}

/** +447700900123 as people write it: 07700 900123. */
export function ukNumber(n: string | null | undefined) {
  if (!n) return "";
  return n.startsWith("+44") ? `0${n.slice(3, 7)} ${n.slice(7)}` : n;
}

/** The two links that go in every message: their own page (private) and their share link. */
export function linksFor(e: Pick<DeskEntrant, "uniSlug" | "token" | "shareCode">) {
  const origin = window.location.origin;
  return { me: `${origin}/win/${e.uniSlug}/me?t=${e.token}`, share: `${origin}/win/${e.uniSlug}?r=${e.shareCode}` };
}

/** How to reach them: their number as people write it, else their email. */
export function contactLine(e: { whatsapp: string | null; email?: string | null }) {
  return ukNumber(e.whatsapp) || e.email || "";
}

/** WhatsApp when they gave a number, email when they gave an email. */
export function welcomeVia(e: Pick<DeskEntrant, "whatsapp" | "email">): "WhatsApp" | "email" | null {
  return e.whatsapp ? "WhatsApp" : e.email ? "email" : null;
}

/** The welcome, with their uni's trip in: the trip that matches the link they signed up on. */
export function welcomeFor(e: DeskEntrant, trips: DeskTrip[]) {
  const trip = trips.find((t) => t.slug && t.slug === e.uniSlug);
  const lines = trip ? welcomeTripFor(trip, window.location.origin) : null;
  return welcomeMessage(e, linksFor(e), "Ewan", new Date(), e.whatsapp ? "whatsapp" : "email", lines, trip?.giveaway_opened_at ?? null);
}

export function welcomeLink(e: DeskEntrant, trips: DeskTrip[]) {
  if (e.whatsapp) return whatsappLink(e.whatsapp, welcomeFor(e, trips));
  if (e.email) return emailLink(e.email, "You're in the Mad Monkey giveaway 🐒", welcomeFor(e, trips));
  return null;
}

export const SOURCE_LABEL: Record<string, string> = { entered: "Entered", follow: "Follows us", referral: "Mate on their link", story: "Story share" };

/** Saves a text file from the browser. */
export function download(name: string, body: string, type: string) {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function csv(rows: (string | number | null | undefined)[][]) {
  return rows.map((r) => r.map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
}
