import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import type { LeadRow } from "@/components/concierge/Leads";
import { DEMO_AMBASSADOR, DEMO_LEADS } from "@/components/portal/demo";
import { uniShort, useMyUni, type MyUni } from "@/components/portal/useMyUni";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tripApi } from "@/lib/student/api";
import { signUpKey, type SignUp } from "@/components/portal/words";
import { creatorFor } from "@/lib/student/shared";

export {
  hiMessages,
  isPrivateSale,
  parentPitch,
  signUpKey,
  tripPitch,
} from "@/components/portal/words";
export type { SignUp, TripPage } from "@/components/portal/words";

// What the Today page and the Crew page read. The query keys match the tabs that already read the same things
// (My trip, Giveaway, League), so moving between them never loads anything twice.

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

/** The uni's giveaway: sign-ups, this week, mates, bookings, and the newest 500 (first name and Instagram only). */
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
    setMap((prev) => {
      const next = { ...prev, [signUpKey(s)]: Date.now() };
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // still marked for this visit
      }
      return next;
    });
  }
  return { messaged: map, mark, has: (s: SignUp) => !!map[signUpKey(s)] };
}

/** The moves they've ticked today, on this phone, for this uni (the team views several ambassadors on one browser). */
export function useDoneToday(scope: string | null) {
  const today = new Date().toLocaleDateString("en-CA");
  const key = `amb-moves:${today}:${scope ?? "none"}`;
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    try {
      setDone(JSON.parse(localStorage.getItem(key) ?? "[]") as string[]);
    } catch {
      setDone([]);
    }
  }, [key]);
  function toggle(id: string, on?: boolean) {
    setDone((prev) => {
      const has = prev.includes(id);
      const want = on ?? !has;
      if (want === has) return prev;
      const next = want ? [...prev, id] : prev.filter((d) => d !== id);
      try {
        localStorage.setItem(key, JSON.stringify(next));
      } catch {
        // ticked for this visit
      }
      return next;
    });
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
