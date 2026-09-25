import { Navigate, Outlet, createFileRoute } from "@tanstack/react-router";

import { Shell } from "@/components/desk/shell";
import { useAuth } from "@/lib/auth";

export const Route = createFileRoute("/_desk")({
  component: DeskLayout,
});

function DeskLayout() {
  const { session, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-sm text-muted-foreground">Loading the desk</p>
      </div>
    );
  }
  if (!session) return <Navigate to="/login" />;

  return (
    <Shell>
      <Outlet />
    </Shell>
  );
}
