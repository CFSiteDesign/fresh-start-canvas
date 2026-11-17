import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import type { LeadRow } from "@/components/concierge/Leads";
import { DEMO_AMBASSADOR, DEMO_LEADS } from "@/components/portal/demo";
import { uniShort, useMyUni, type MyUni } from "@/components/portal/useMyUni";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { includedLine } from "@/lib/parents";
import { tripApi } from "@/lib/student/api";
import {
  DEPOSIT_PENCE,
  PRIVATE_SALE,
  creatorFor,
  gbp,
  itineraryFor,
  longDate,
} from "@/lib/student/shared";

// What the Today page and the Crew page read. The query keys match the tabs that already read the same things
// (My trip, Giveaway, League), so moving between them never loads anything twice.

export type SignUp = {
  name: string | null;
  instagram?: string | null;
  at: string;
  source: string | null;
  booked: boolean;
};
export type GiveawayStats = {
  total: number;
  week: number;
  mates: number;
  booked: number;
  sources: { source: string | null; n: number }[];
  leaders: { name: string | null; mates: number }[];
  recent: SignUp[];
};

export type LeagueRow = {
  mine: boolean;
  name: string;
  uni: string;
  score: number;
  signups?: number;
  deposits?: number;
};

/** The uni's trip, live: what it is, spots and the weekly price. */
export function useTripPage(uni: MyUni | null | undefined) {
  return useQuery({
    queryKey: ["my-trip-page", uni?.slug],
    enabled: !!uni?.slug,
    staleTime: 60_000,
    queryFn: () => tripApi.page(uni!.slug!, null, null),
  });
}

/** The uni's giveaway: sign-ups, this week, mates, bookings, and the newest 50 (first name and Instagram only). */
export function useGiveawayStats(uni: MyUni | null | undefined) {
  return useQuery({
    queryKey: ["my-giveaway", uni?.id],
    enabled: !!uni?.id,
    staleTime: 60_000,
    queryFn: async () => {
      const { data, error } = await db.rpc("ambassador_giveaway", { uni: uni!.id });
      if (error) throw new Error(error.message);
      return data as GiveawayStats;
    },
  });
}

/** This month's league, with the ambassador's own row marked. */
export function useLeague(demo?: boolean) {
  const { advisorId, signedIn, viewKind } = useMyUni(demo);
  return useQuery({
    queryKey: ["ambassador-league", demo ? "demo" : advisorId, viewKind],
    enabled: signedIn || !!demo,
    refetchInterval: 120_000,
    queryFn: async () => {
      const { data, error } = await db.rpc(
        "ambassador_league",
        advisorId && !demo ? { me: advisorId } : {},
      );
      if (error) throw new Error(error.message);
      return (
        (data ?? []) as (Omit<LeagueRow, "name" | "uni"> & {
          name: string | null;
          uni: string | null;
        })[]
      ).map((r) => ({
        ...r,
        name: r.name ?? "Ambassador",
        uni: r.uni ?? "",
      })) as LeagueRow[];
    },
  });
}

/** Their newest leads (students handed to Ewan), for the Today page. The demo's are examples. */
export function useRecentLeads(demo?: boolean) {
  const { advisorId, uni, viewKind } = useMyUni(demo);
  const { role } = useAuth();
  return useQuery({
    queryKey: ["leads", "today", demo ? "demo" : advisorId, viewKind, uni?.name],
    enabled: !!demo || !!advisorId || viewKind === "uni",
    staleTime: 60_000,
    queryFn: async (): Promise<LeadRow[]> => {
      if (demo) return DEMO_LEADS;
      let q = db.from("leads").select("*").order("created_at", { ascending: false }).limit(20);
      // An ambassador only ever gets their own back; the team viewing as someone narrows it the same way.
      if (role === "team")
        q =
          viewKind === "uni" ? q.eq("university", uni?.name ?? "") : q.eq("advisor_id", advisorId!);
      const { data, error } = await q;
      if (error) throw new Error(error.message);
      return (data ?? []) as LeadRow[];
    },
  });
}

export type TripPage = NonNullable<ReturnType<typeof useTripPage>["data"]>;

/** A trip sold in private chats only (Thailand for now, desk.ts PRIVATE_SALE): Mad Monkey can't advertise it, so the
 *  portal never offers to share it, post it or pitch it to sign-ups. They talk about it when someone asks. */
export function isPrivateSale(page: TripPage | undefined) {
  return !!page?.trip && PRIVATE_SALE.has(page.trip.destination);
}

/** The trip in words, for a group chat or a story: real price, real dates, real spots. Null for a private-sale trip. */
export function tripPitch(page: TripPage | undefined, origin: string) {
  const trip = page?.trip;
  if (!trip || !page.weekly || isPrivateSale(page)) return null;
  const url = `${origin}/trip/${trip.slug}`;
  const when = longDate(new Date(`${trip.departs}T00:00:00Z`));
  const left = page.spots ? ` Only ${page.spots.remaining} spots left.` : "";
  if (trip.creator)
    return {
      url,
      text: `I'm taking a crew to ${trip.destination} 🌴 ${trip.days} days (${trip.route.join(" → ")}), from ${when}. ${gbp(DEPOSIT_PENCE)} holds your spot and the rest is ${page.weekly.hook}.${left} Come with me: ${url}`,
    };
  return {
    url,
    text: `${trip.short}'s end-of-year trip is on sale 🌴 ${trip.days} days in ${trip.destination} (${trip.route.join(" → ")}), from ${when}. ${gbp(DEPOSIT_PENCE)} holds your spot and the rest is ${page.weekly.hook}.${left} ${url}`,
  };
}

/** The trip for a parent: written as the student, about what's organised and how it's paid. Only what the trip
 *  page itself says: what's included comes from the itinerary, the money from the live price. */
export function parentPitch(page: TripPage | undefined, origin: string) {
  const trip = page?.trip;
  if (!trip || !page.weekly || isPrivateSale(page)) return null;
  const url = `${origin}/trip/${trip.slug}`;
  const when = longDate(new Date(`${trip.departs}T00:00:00Z`));
  const it = itineraryFor({ destination: trip.destination, itinerary_key: trip.itinerary_key });
  const whose = trip.creator
    ? `a Mad Monkey trip with ${trip.creator}`
    : `${trip.short}'s end-of-year trip with Mad Monkey`;
  const included = includedLine(it?.included ?? []);
  return {
    url,
    text: `Hi! This is the trip I'd love to do: ${whose}, ${trip.days} days in ${trip.destination} from ${when}.${included ? ` ${included}` : ""} ${gbp(DEPOSIT_PENCE)} holds my place and the rest is ${page.weekly.hook}, all paid off before we go. Everything's here: ${url}`,
  };
}

/** The three ways to say hi to someone who entered the giveaway. First name and trip facts only. */
export function hiMessages(p: {
  name: string;
  uniShort: string;
  creator: string | null;
  page: TripPage | undefined;
  origin: string;
}) {
  const first = (p.name || "").trim().split(/\s+/)[0] || "there";
  // A private-sale trip isn't pitched to anyone who hasn't asked: just a hello.
  const trip = isPrivateSale(p.page) ? null : p.page?.trip;
  const weekly = p.page?.weekly?.hook;
  const url = trip ? `${p.origin}/trip/${trip.slug}` : null;
  const left = p.page?.spots?.remaining;
  const where = trip ? trip.destination : "Southeast Asia";
  const month = trip
    ? new Date(`${trip.departs}T00:00:00Z`).toLocaleDateString("en-GB", {
        month: "long",
        timeZone: "UTC",
      })
    : null;
  const whose = p.creator ? "my" : `${p.uniShort}'s`;
  const out: { key: string; label: string; text: string }[] = [
    {
      key: "hi",
      label: "Friendly hello",
      text: `Hey ${first}! Thanks for entering the giveaway 🙌 fingers crossed for the draw!${trip ? ` Have you seen ${whose} trip to ${where}${month ? ` in ${month}` : ""}? ${trip.days} days, and ${gbp(DEPOSIT_PENCE)} holds a spot.` : ""} Any questions, just ask 😊`,
    },
  ];
  if (trip && weekly && url)
    out.push({
      key: "pitch",
      label: "The trip, with the price",
      text: `Hey ${first}! You're in the draw 🤞 Quick one: ${p.creator ? `I'm taking a crew to ${where}` : `${p.uniShort}'s end-of-year trip is going to ${where}`}${month ? ` in ${month}` : ""}, ${trip.days} days (${trip.route.join(" → ")}). ${gbp(DEPOSIT_PENCE)} holds your spot, then it's ${weekly}. Fancy it? ${url}`,
    });
  if (trip && url && typeof left === "number")
    out.push({
      key: "nudge",
      label: "Spots are going",
      text: `Hey ${first}, only ${left} spots left on the ${where} trip now 👀 Want one? ${gbp(DEPOSIT_PENCE)} holds it: ${url}`,
    });
  return out;
}

/** Who they've already messaged, on this phone. Keyed by name and sign-up time, since that's all the portal sees. */
export function useMessaged(uniId: string | null | undefined) {
  const key = `amb-messaged:${uniId ?? "none"}`;
  const [map, setMap] = useState<Record<string, number>>({});
  useEffect(() => {
    try {
      setMap(JSON.parse(localStorage.getItem(key) ?? "{}") as Record<string, number>);
    } catch {
      setMap({});
    }
  }, [key]);
  function mark(s: SignUp) {
    const next = { ...map, [signUpKey(s)]: Date.now() };
    setMap(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // still marked for this visit
    }
  }
  return { messaged: map, mark, has: (s: SignUp) => !!map[signUpKey(s)] };
}

export function signUpKey(s: SignUp) {
  return `${(s.name ?? "").toLowerCase()}|${s.at}`;
}

/** The moves they've ticked today, on this phone. */
export function useDoneToday() {
  const today = new Date().toLocaleDateString("en-CA");
  const key = `amb-moves:${today}`;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(key) ?? "[]") as string[]);
    } catch {
      setDone([]);
    }
  }, [key]);
  function toggle(id: string, on?: boolean) {
    const has = done.includes(id);
    const want = on ?? !has;
    if (want === has) return;
    const next = want ? [...done, id] : done.filter((d) => d !== id);
    setDone(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      // ticked for this visit
    }
  }
  return { done, toggle };
}

/** The name the portal calls their uni (or "Amber" on a creator's). */
export function placeName(uni: MyUni | null | undefined) {
  if (!uni) return "";
  return creatorFor(uni.slug)?.name ?? uniShort(uni);
}

export { DEMO_AMBASSADOR };

/** A number they've seen before, kept on this phone: is it higher now, and by how much. `markSeen` stores the
 *  current value. The first time there's nothing stored, it counts as seen. */
export function useSeen(key: string | null, value: number | undefined) {
  const [stored, setStored] = useState<number | null | undefined>(undefined);
  useEffect(() => {
    if (!key) return;
    try {
      const v = localStorage.getItem(key);
      setStored(v === null ? null : Number(v));
    } catch {
      setStored(null);
    }
  }, [key]);
  const ready = key !== null && stored !== undefined && typeof value === "number";
  const delta = ready && stored !== null ? Math.max(0, value - stored) : 0;
  function markSeen() {
    if (!key || typeof value !== "number") return;
    try {
      localStorage.setItem(key, String(value));
    } catch {
      // seen for this visit only
    }
    setStored(value);
  }
  // Nothing stored yet: start counting from now.
  useEffect(() => {
    if (ready && stored === null) markSeen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, stored]);
  return { delta, isNew: delta > 0, markSeen };
}

/** New sign-ups since they last opened Crew: the dot on Crew in the bottom bar. */
export function useNewSignUps(demo?: boolean) {
  const { uni } = useMyUni(demo);
  const stats = useGiveawayStats(uni).data;
  return useSeen(uni?.id ? `amb-seen-signups:${uni.id}` : null, stats?.total);
}

/** The ambassador's first name, from their record (so the team viewing as someone sees that person's name). */
export function useAmbassadorFirstName(demo?: boolean) {
  const { advisorId } = useMyUni(demo);
  const q = useQuery({
    queryKey: ["advisor-first-name", demo ? "demo" : advisorId],
    enabled: !!demo || !!advisorId,
    staleTime: 600_000,
    queryFn: async () => {
      if (demo) return DEMO_AMBASSADOR.firstName as string;
      const { data } = await db.from("advisors").select("name").eq("id", advisorId!).maybeSingle();
      return ((data as { name?: string } | null)?.name ?? "").trim().split(/\s+/)[0] ?? "";
    },
  });
  return q.data ?? "";
}
