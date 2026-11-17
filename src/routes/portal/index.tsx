import { Navigate, createFileRoute } from "@tanstack/react-router";

import { TodayTab } from "@/components/portal/Home";

// Today, the portal's front page (18 Nov 2026). The Concierge moved to /portal/concierge; an old link to a chat
// (/portal?chat=…) still opens that chat there.
export const Route = createFileRoute("/portal/")({
  validateSearch: (s: Record<string, unknown>): { chat?: string } =>
    typeof s["chat"] === "string" ? { chat: s["chat"] } : {},
  component: PortalToday,
});

function PortalToday() {
  const { chat } = Route.useSearch();
  if (chat) return <Navigate to="/portal/concierge" search={{ chat }} replace />;
  return <TodayTab />;
}
