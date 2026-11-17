import { Link, Navigate, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { supabase } from "@/integrations/supabase/client";
import { DoubleWeekBanner } from "@/components/portal/DoubleWeek";
import { PortalFrame } from "@/components/portal/Frame";
import { ViewAsProvider, ViewPicker, useViewAs } from "@/components/portal/viewAs";
import { PortalDeepDives, PortalTour } from "@/components/tour/Hosts";
import { APP_HEAD, PORTAL_FONTS } from "@/lib/app-install";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";

export const Route = createFileRoute("/portal")({
  head: () => ({ meta: [{ title: "Mad Monkey Ambassadors" }, ...APP_HEAD.meta], links: [...APP_HEAD.links, ...PORTAL_FONTS] }),
  component: () => (
    <ViewAsProvider>
      <PortalLayout />
    </ViewAsProvider>
  ),
});

/** The ambassador side for real: signed in as an ambassador (or a team member peeking). /demo shows it as an example ambassador. */
function PortalLayout() {
  const { session, loading, role, advisorId: ownAdvisor } = useAuth();
  const navigate = useNavigate();
  // The team can view the portal as one ambassador, or as a whole uni.
  const view = useViewAs()?.view ?? null;
  const advisorId =
    view?.kind === "ambassador" ? view.id : view?.kind === "uni" ? null : ownAdvisor;

  const meQ = useQuery({
    queryKey: ["me-advisor", view?.kind === "uni" ? `uni:${view.id}` : advisorId],
    enabled: !!advisorId || view?.kind === "uni",
    queryFn: async () => {
      if (view?.kind === "uni") {
        const { data } = await db
          .from("universities")
          .select("name, short_name")
          .eq("id", view.id)
          .maybeSingle();
        return data
          ? {
              name: `${(data as { short_name: string | null; name: string }).short_name || (data as { name: string }).name} (whole uni)`,
              universities: { name: (data as { name: string }).name },
            }
          : null;
      }
      const { data } = await db
        .from("advisors")
        .select("name, universities!advisors_university_id_fkey(name)")
        .eq("id", advisorId!)
        .maybeSingle();
      return data as { name: string; universities: { name: string } | null } | null;
    },
  });
  const me = meQ.data;

  // Notes the visit for the desk's Last active: people stay signed in for weeks, so a sign-in alone misses most of them.
  const signedInAmbassador = role === "ambassador" && !!session;
  useEffect(() => {
    if (!signedInAmbassador) return;
    const touch = () => {
      if (document.visibilityState === "visible") void db.rpc("touch_portal_visit").then(() => undefined);
    };
    touch();
    document.addEventListener("visibilitychange", touch);
    return () => document.removeEventListener("visibilitychange", touch);
  }, [signedInAmbassador]);

  if (!loading && !session) return <Navigate to="/login" />;
  // The header is on screen from the first frame; the name and uni wait for the ambassador's record,
  // so it never reads "UNI Advisors" first and then changes.
  const naming =
    loading || ((!!advisorId || view?.kind === "uni") && me === undefined && !meQ.isError);

  async function signOut() {
    await supabase.auth.signOut();
    navigate({ to: role === "team" ? "/admin" : "/login" });
  }

  return (
    <PortalFrame
      base="/portal"
      loading={loading}
      naming={naming}
      name={me?.name ?? (role === "team" ? "Ambassador view" : "UNI Advisors")}
      uni={me?.universities?.name ?? "Mad Monkey ambassador"}
      onSignOut={signOut}
      extra={
        !loading &&
        role === "team" && (
          <>
            <ViewPicker />
            <Link to="/" className="ml-auto font-semibold text-[#FFB238] hover:text-[#FFC566]">
              Back to the desk
            </Link>
          </>
        )
      }
      overlay={
        !loading && (
          <>
            <PortalTour />
            <PortalDeepDives />
          </>
        )
      }
    >
      {!loading && <DoubleWeekBanner />}
      <Outlet />
    </PortalFrame>
  );
}
