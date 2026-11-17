import { Link, Navigate, Outlet, createFileRoute } from "@tanstack/react-router";

import { toast } from "@/components/desk/kit";
import { PortalFrame } from "@/components/portal/Frame";
import { DEMO_AMBASSADOR } from "@/components/portal/demo";
import { PortalDeepDives, PortalTour } from "@/components/tour/Hosts";
import { PORTAL_FONTS } from "@/lib/app-install";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/demo")({
  head: () => ({ meta: [{ title: "Ambassador demo, Mad Monkey" }], links: PORTAL_FONTS }),
  component: DemoLayout,
});

/** Exactly what an ambassador sees, shown as an example ambassador. For the team only: the Concierge and
 *  booking links are live (answered as an ambassador at her uni), links carry no code, and the leads are examples. */
function DemoLayout() {
  const { session, loading, role } = useAuth();

  if (!loading && !session) return <Navigate to="/admin" />;
  if (!loading && role === "ambassador") return <Navigate to="/portal" />;

  return (
    <PortalFrame
      base="/demo"
      loading={loading}
      naming={false}
      name={DEMO_AMBASSADOR.name}
      uni={DEMO_AMBASSADOR.uni}
      onSignOut={() => toast(`In the real portal, this signs ${DEMO_AMBASSADOR.firstName} out.`)}
      banner={<DemoBanner />}
      overlay={
        !loading && (
          <>
            <PortalTour base="/demo" persona={DEMO_AMBASSADOR} auto={false} />
            <PortalDeepDives base="/demo" />
          </>
        )
      }
    >
      <Outlet />
    </PortalFrame>
  );
}

function DemoBanner() {
  return (
    <div className="bg-[#081A17] text-[12.5px]">
      <div className="mx-auto max-w-[1180px] px-4 py-2 flex items-center gap-x-3 gap-y-1 flex-wrap">
        <span className="amb-chip amb-chip-amber h-[22px] text-[11.5px]">Demo</span>
        <span className="text-white/75 min-w-0">
          <span className="sm:hidden">As {DEMO_AMBASSADOR.firstName} at Exeter. Live answers, example leads.</span>
          <span className="hidden sm:inline">What an ambassador sees, as {DEMO_AMBASSADOR.firstName} at Exeter. Answers and prices are live. Links carry no code, and the leads are examples.</span>
        </span>
        <Link to="/" className="ml-auto font-semibold text-[#FFB238] hover:text-[#FFC566]"><span className="sm:hidden">Desk</span><span className="hidden sm:inline">Back to the desk</span></Link>
      </div>
    </div>
  );
}
