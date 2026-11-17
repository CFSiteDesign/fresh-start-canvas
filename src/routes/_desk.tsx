import { Navigate, Outlet, createFileRoute } from "@tanstack/react-router";

import { PageSkeleton } from "@/components/desk/kit";
import { Shell } from "@/components/desk/shell";
import { PORTAL_FONTS } from "@/lib/app-install";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_desk")({
  head: () => ({ links: PORTAL_FONTS }),
  component: DeskLayout,
});

function DeskLayout() {
  const { session, loading, role } = useAuth();

  if (!loading && !session) return <Navigate to="/admin" />;
  // Ambassadors only ever see their portal.
  if (!loading && role === "ambassador") return <Navigate to="/portal" />;

  // While the session is checked the desk is already on screen, rail and all, with the page in skeleton.
  // The same Shell stays mounted when the session arrives, so nothing reloads or jumps.
  return <Shell ready={!loading}>{loading ? <PageSkeleton /> : <Outlet />}</Shell>;
}
