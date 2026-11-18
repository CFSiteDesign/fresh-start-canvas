import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";

import type { LeadRow } from "@/components/concierge/Leads";
import { DEMO_AMBASSADOR, DEMO_LEADS, DEMO_SIGNUPS } from "@/components/portal/demo";
import { uniShort, useMyUni, type MyUni } from "@/components/portal/useMyUni";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { tripApi } from "@/lib/student/api";
import {
  checkInDue,
  quickTripPage,
  signUpKey,
  type SignUp,
  type TripPage,
} from "@/components/portal/words";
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

/** The uni's trip, live: what it is, spots and the weekly price. Every page that shows the trip reads it here.
 *  The trip function takes a few seconds to answer, so until it does, the same page is worked out from the uni's row
 *  and its paid bookings (quickTripPage, tested to match), and nothing waits for it. */
export function useTripPage(uni: MyUni | null | undefined, demo?: boolean) {
  const paid = useGiveawayStats(uni, demo).data?.booked;
  const quick = useMemo(() => quickTripPage(uni, paid), [uni, paid]);
  return useQuery({
    queryKey: ["my-trip-page", uni?.slug],
    enabled: !!uni?.slug,
    staleTime: 60_000,
    queryFn: (): Promise<TripPage> => tripApi.page(uni!.slug!, null, null),
    placeholderData: () => quick,
  });
}

/** The uni's giveaway: sign-ups, this week, mates, bookings, and the newest 500 (first name and Instagram only).
 *  The demo keeps the uni's real numbers but shows example people (demo.ts), never real students. */
export function useGiveawayStats(uni: MyUni | null | undefined, demo?: boolean) {
  return useQuery({ ...giveawayStatsQuery(uni, demo), enabled: !!uni?.id, staleTime: 60_000 });
}

/** The query itself, for pages that read it with their own conditions (the Giveaway page, only once it's live). */
export function giveawayStatsQuery(uni: MyUni | null | undefined, demo?: boolean) {
  return {
    queryKey: demo ? ["my-giveaway", uni?.id, "demo"] : ["my-giveaway", uni?.id],
    queryFn: async (): Promise<GiveawayStats> => {
      const { data, error } = await db.rpc("ambassador_giveaway", { uni: uni!.id });
      if (error) throw new Error(error.message);
      const stats = data as GiveawayStats;
      if (!demo) return stats;
      return {
        ...stats,
        recent: DEMO_SIGNUPS,
        leaders: [
          { name: "Priya", mates: 3 },
          { name: "Sam", mates: 2 },
        ],
      };
    },
  };
}

/** Where the portal keeps this ambassador's things on the phone: their uni, and the demo apart from the real one. */
export function localScope(uni: MyUni | null | undefined, demo?: boolean) {
  return uni?.id ? (demo ? `demo-${uni.id}` : uni.id) : null;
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

/** Who they've messaged, on this phone: when they first said hi, and when they checked in (the one friendly second
 *  message). Keyed by name and sign-up time, since that's all the portal sees. */
export function useMessaged(scope: string | null | undefined) {
  const hi = useLocal<Record<string, number>>(scope ? `amb-messaged:${scope}` : null, EMPTY_MAP);
  const checked = useLocal<Record<string, number>>(
    scope ? `amb-checkedin:${scope}` : null,
    EMPTY_MAP,
  );
  return {
    /** When they first said hi, by person. */
    messaged: hi.value,
    /** When they checked in, by person. */
    checkedIn: checked.value,
    loaded: hi.loaded && checked.loaded,
    /** A message sent: the hello the first time, the check-in after that. */
    mark: (s: SignUp) => {
      const k = signUpKey(s);
      if (!hi.value[k]) hi.set((prev) => (prev[k] ? prev : { ...prev, [k]: Date.now() }));
      else checked.set((prev) => ({ ...prev, [k]: Date.now() }));
    },
    has: (s: SignUp) => !!hi.value[signUpKey(s)],
    /** Said hi 3 to 30 days ago, not checked in since, not booked, and on Instagram: time for one friendly check-in. */
    due: (s: SignUp, now = Date.now()) => checkInDue(s, hi.value, checked.value, now),
  };
}

/** The moves they've ticked today, on this phone, for this uni (the team views several ambassadors on one browser). */
export function useDoneToday(scope: string | null) {
  const today = new Date().toLocaleDateString("en-CA");
  const l = useLocal<string[]>(scope ? `amb-moves:${today}:${scope}` : null, EMPTY_LIST);
  function toggle(id: string, on?: boolean) {
    l.set((prev) => {
      const has = prev.includes(id);
      const want = on ?? !has;
      if (want === has) return prev;
      return want ? [...prev, id] : prev.filter((d) => d !== id);
    });
  }
  return { done: l.value, loaded: l.loaded, toggle };
}

/** The name the portal calls their uni (or "Amber" on a creator's). */
export function placeName(uni: MyUni | null | undefined) {
  if (!uni) return "";
  return creatorFor(uni.slug)?.name ?? uniShort(uni);
}

export { DEMO_AMBASSADOR };

/** A number they've seen before, kept on this phone: is it higher now, and by how much. `markSeen` stores the
 *  current value. The first time there's nothing stored, it counts as seen. Every part of the page that watches the
 *  same key agrees (the dot on Crew goes the moment Crew is opened). */
export function useSeen(key: string | null, value: number | undefined) {
  const l = useLocal<number | null>(key, null);
  const ready = l.loaded && typeof value === "number";
  const delta = ready && l.value !== null ? Math.max(0, value - l.value) : 0;
  // Nothing stored yet: start counting from now.
  useEffect(() => {
    if (ready && l.value === null) l.set(value!);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, l.value, value]);
  return {
    delta,
    isNew: delta > 0,
    markSeen: () => {
      if (typeof value === "number") l.set(value);
    },
  };
}

/** New sign-ups since they last opened Crew: the dot on Crew in the bottom bar. */
export function useNewSignUps(demo?: boolean) {
  const { uni } = useMyUni(demo);
  const stats = useGiveawayStats(uni, demo).data;
  const scope = localScope(uni, demo);
  return useSeen(scope ? `amb-seen-signups:${scope}` : null, stats?.total);
}

/** The ambassador's first name, from their record (so the team viewing as someone sees that person's name).
 *  `loading` until it's in: Today's top waits for it, so the name isn't added to the headline in front of them. */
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
  return { first: q.data ?? "", loading: q.isLoading };
}

const EMPTY_MAP: Record<string, number> = {};
const EMPTY_LIST: string[] = [];
const LOCAL_EVENT = "amb-local";

/** A value kept on this phone (localStorage). Every part of the page reading the same key shares it: when one saves
 *  it, the others see it at once. `loaded` stays false until it's been read for the current key, so nothing is decided
 *  from a default, or from another ambassador's value when the team switches who they're viewing. */
export function useLocal<T>(key: string | null, fallback: T) {
  const [state, setState] = useState<{ key: string | null; value: T }>({
    key: null,
    value: fallback,
  });
  useEffect(tidyOldDays, []);
  useEffect(() => {
    if (!key) {
      setState({ key: null, value: fallback });
      return;
    }
    const read = () => {
      let value = fallback;
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) value = JSON.parse(raw) as T;
      } catch {
        // unreadable or blocked: the default
      }
      setState({ key, value });
    };
    read();
    const onSave = (e: Event) => {
      if ((e as CustomEvent<string>).detail === key) read();
    };
    window.addEventListener(LOCAL_EVENT, onSave);
    return () => window.removeEventListener(LOCAL_EVENT, onSave);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const loaded = key !== null && state.key === key;
  function set(next: T | ((prev: T) => T)) {
    if (!key) return;
    // Start from what's saved, so two parts saving one after the other don't lose either change.
    let prev = loaded ? state.value : fallback;
    try {
      const raw = localStorage.getItem(key);
      if (raw !== null) prev = JSON.parse(raw) as T;
    } catch {
      // keep what's in memory
    }
    const value = typeof next === "function" ? (next as (p: T) => T)(prev) : next;
    setState({ key, value });
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Not saved (storage full or blocked): kept in memory for this visit. The others aren't told, or they'd
      // re-read storage and undo it.
      return;
    }
    window.dispatchEvent(new CustomEvent(LOCAL_EVENT, { detail: key }));
  }
  return { value: loaded ? state.value : fallback, loaded, set };
}

let tidied = false;
/** The day-by-day keys (the day's plan, its ticks, its party) are only needed for today: drop anything over a week
 *  old, once a visit, so a browser that views many ambassadors doesn't fill up. */
function tidyOldDays() {
  if (tidied) return;
  tidied = true;
  try {
    const cutoff = new Date(Date.now() - 7 * 86_400_000).toLocaleDateString("en-CA");
    for (const k of Object.keys(localStorage)) {
      const m = /^amb-(?:plan|moves|party):(\d{4}-\d{2}-\d{2})/.exec(k);
      if (m && m[1]! < cutoff) localStorage.removeItem(k);
    }
  } catch {
    // nothing to tidy
  }
}
