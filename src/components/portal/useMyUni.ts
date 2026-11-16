import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { DEMO_AMBASSADOR } from "@/components/portal/demo";
import { useViewAs } from "@/components/portal/viewAs";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";
import { regionOf, type Region } from "@/lib/region";

export type MyUni = {
  id: string;
  name: string;
  short_name: string | null;
  slug?: string | null;
  giveaway_live?: boolean | null;
  /** When its giveaway first opened: its first week is a double week (dates.ts doubleWeek). */
  giveaway_opened_at?: string | null;
  trip_ambassador_id?: string | null;
};

/** The signed-in ambassador's uni, or the demo ambassador's. `undefined` while loading, `null` when there isn't one.
 *  Every column, not a list: a database without the giveaway and trip columns yet still finds the uni. */
export function useMyUni(demo?: boolean) {
  const { advisorId: ownAdvisor } = useAuth();
  // A team member can view the portal as one ambassador, or as a whole uni. Everyone else sees their own.
  const viewCtx = useViewAs();
  const view = demo ? null : (viewCtx?.view ?? null);
  const advisorId =
    view?.kind === "ambassador" ? view.id : view?.kind === "uni" ? null : ownAdvisor;
  const uniId = view?.kind === "uni" ? view.id : null;
  const q = useQuery({
    queryKey: ["my-uni", demo ? "demo" : (uniId ?? advisorId)],
    enabled: !!demo || !!advisorId || !!uniId,
    queryFn: async (): Promise<MyUni | null> => {
      if (demo) {
        const { data } = await db
          .from("universities")
          .select("*")
          .eq("name", DEMO_AMBASSADOR.uni)
          .maybeSingle();
        return data as MyUni | null;
      }
      if (uniId) {
        const { data } = await db.from("universities").select("*").eq("id", uniId).maybeSingle();
        return data as MyUni | null;
      }
      const { data } = await db
        .from("advisors")
        .select("universities!advisors_university_id_fkey(*)")
        .eq("id", advisorId!)
        .maybeSingle();
      return (data as { universities: MyUni | null } | null)?.universities ?? null;
    },
  });
  return {
    q,
    uni: q.data,
    advisorId,
    signedIn: !!demo || !!advisorId || !!uniId,
    viewKind: view?.kind ?? null,
  };
}

/** "Exeter" from "University of Exeter" when there's no short name. */
export function uniShort(u: Pick<MyUni, "name" | "short_name">) {
  return u.short_name || u.name.replace(/^University of /i, "").replace(/ University$/i, "");
}

/** UK or US, from the ambassador's uni. The team can flip it to preview the other version. */
export function useRegion(demo?: boolean) {
  const { role } = useAuth();
  const { uni } = useMyUni(demo);
  const [picked, setPicked] = useState<Region | null>(null);
  const region =
    picked ?? regionOf((uni as { country?: string | null } | null | undefined)?.country);
  return { region, setRegion: setPicked, canSwitch: role === "team" };
}
