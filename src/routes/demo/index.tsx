import { Navigate, createFileRoute } from "@tanstack/react-router";

import { TodayTab } from "@/components/portal/Home";

// Today, the demo's front page. An old link to a demo chat (/demo?chat=…) opens that chat in the demo's Concierge.
export const Route = createFileRoute("/demo/")({
  validateSearch: (s: Record<string, unknown>): { chat?: string } =>
    typeof s["chat"] === "string" ? { chat: s["chat"] } : {},
  component: DemoToday,
});

function DemoToday() {
  const { chat } = Route.useSearch();
  if (chat) return <Navigate to="/demo/concierge" search={{ chat }} replace />;
  return <TodayTab demo />;
}
