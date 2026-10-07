import { useQuery } from "@tanstack/react-query";

import { deskApi } from "@/lib/student/api";
import { welcomeMessage, whatsappLink, type DeskEntrant } from "@/lib/student/shared";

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

export function welcomeFor(e: DeskEntrant) {
  return welcomeMessage(e, linksFor(e));
}

export function welcomeLink(e: DeskEntrant) {
  return e.whatsapp ? whatsappLink(e.whatsapp, welcomeFor(e)) : null;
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
