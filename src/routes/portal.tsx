import { Link, Navigate, Outlet, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { supabase } from "@/integrations/supabase/client";
import { PageSkeleton, SkeletonText, Toaster } from "@/components/desk/kit";
import { PortalTour } from "@/components/tour/Hosts";
import { startTour } from "@/lib/tours";
import { useAuth } from "@/lib/auth";
import { db } from "@/lib/db";

export const Route = createFileRoute("/portal")({
  head: () => ({ meta: [{ title: "Ambassador, UNI Advisors" }] }),
  component: PortalLayout,
});

const TABS = [
  { to: "/portal", label: "Concierge", exact: true },
  { to: "/portal/link", label: "Booking link", exact: false },
  { to: "/portal/leads", label: "My leads", exact: false },
] as const;

/** The ambassador side: phone-first, three things only. Team members can open it to see what ambassadors see. */
function PortalLayout() {
  const { session, loading, role, advisorId } = useAuth();
  const navigate = useNavigate();

  const meQ = useQuery({
    queryKey: ["me-advisor", advisorId],
    enabled: !!advisorId,
    queryFn: async () => {
      const { data } = await db.from("advisors").select("name, universities(name)").eq("id", advisorId!).maybeSingle();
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
    <div className="min-h-screen relative">
      <div className="atmosphere" aria-hidden><span className="a1" /><span className="a2" /><span className="a3" /></div>
      <header className="sticky top-0 z-20 px-3 pt-3">
        <div className="glass rounded-[18px] mx-auto max-w-[1100px] px-4 py-2.5 flex items-center gap-3 flex-wrap">
          <img src="/brand/mad-monkey-mark.png" alt="Mad Monkey" width={40} height={32} className="h-8 w-10 max-w-none object-contain shrink-0" />
          {/* Fixed width, so the tabs beside it never move when the name arrives. */}
          <div className="leading-tight mr-2 w-40 min-w-0 shrink-0">
            {naming ? (
              <>
                <SkeletonText width="6rem" className="text-[13.5px]" />
                <SkeletonText width="8.5rem" className="text-[11px]" />
              </>
            ) : (
              <>
                <div className="text-[13.5px] font-semibold text-ink truncate">{me?.name ?? (role === "team" ? "Ambassador view" : "UNI Advisors")}</div>
                <div className="text-[11px] text-muted truncate">{me?.universities?.name ?? "Mad Monkey ambassador"}</div>
              </>
            )}
          </div>
          <nav className="flex items-center gap-1 overflow-x-auto order-3 w-full sm:order-none sm:w-auto sm:flex-1">
            {TABS.map((t) => (
              <Link key={t.to} to={t.to} activeOptions={{ exact: t.exact }} className="nav-item px-3 whitespace-nowrap" activeProps={{ className: "nav-item active px-3 whitespace-nowrap" }}>
                {t.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3">
            {!loading && role === "team" && <Link to="/" className="text-[12px] text-secondary hover:text-ink">Back to the desk</Link>}
            <button type="button" data-tour="replay" onClick={() => startTour("portal")} className="text-[12px] text-secondary hover:text-ink">Tour</button>
            <button type="button" onClick={signOut} className="text-[12px] text-muted hover:text-ink">Sign out</button>
          </div>
        </div>
      </header>
      <main className="relative z-[1] mx-auto max-w-[1100px] px-4 pt-6 pb-24">
        {loading ? <PageSkeleton /> : <Outlet />}
      </main>
      {!loading && <PortalTour />}
      <Toaster />
    </div>
  );
}
