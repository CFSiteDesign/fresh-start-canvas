import { Navigate, Outlet, createFileRoute } from "@tanstack/react-router";

import { Shell } from "@/components/desk/shell";
import { Skeleton } from "@/components/desk/kit";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_desk")({
  component: DeskLayout,
});

function DeskLayout() {
  const { session, loading, role } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen bg-canvas p-3">
        <div className="glass rounded-[22px] h-[calc(100vh-24px)] w-[236px] p-5 space-y-3">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-20 mt-6" />
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4 w-16" />
        </div>
      </div>
    );
  }
  if (!session) return <Navigate to="/login" />;
  // Ambassadors only ever see their portal.
  if (role === "ambassador") return <Navigate to="/portal" />;

  return (
    <Shell>
      <Outlet />
    </Shell>
  );
}
