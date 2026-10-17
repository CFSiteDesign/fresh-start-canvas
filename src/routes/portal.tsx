import { Link, Navigate, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { PortalFrame } from "@/components/portal/Frame";
import { PortalTour } from "@/components/tour/Hosts";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";

export const Route = createFileRoute("/portal")({
  head: () => ({ meta: [{ title: "Ambassador, UNI Advisors" }] }),
  component: PortalLayout,
});

/** The ambassador side for real: signed in as an ambassador (or a team member peeking). /demo shows it as an example ambassador. */
function PortalLayout() {
  const { session, loading, role, advisorId } = useAuth();
  const navigate = useNavigate();

  const meQ = useQuery({
    queryKey: ["me-advisor", advisorId],
    enabled: !!advisorId,
    queryFn: async () => {
      const { data } = await db.from("advisors").select("name, universities!advisors_university_id_fkey(name)").eq("id", advisorId!).maybeSingle();
      return data as { name: string; universities: { name: string } | null } | null;
    },
  });
  const me = meQ.data;

  if (!loading && !session) return <Navigate to="/login" />;
  // The header is on screen from the first frame; the name and uni wait for the ambassador's record,
  // so it never reads "UNI Advisors" first and then changes.
  const naming = loading || (!!advisorId && me === undefined && !meQ.isError);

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
      extra={!loading && role === "team" && <Link to="/" className="text-[12px] text-secondary hover:text-ink">Back to the desk</Link>}
      overlay={!loading && <PortalTour />}
    >
      <Outlet />
    </PortalFrame>
  );
}
