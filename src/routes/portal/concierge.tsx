import { createFileRoute } from "@tanstack/react-router";

import { conciergeSearch } from "@/components/portal/nav";
import { ConciergeTab } from "@/components/portal/Pages";

export const Route = createFileRoute("/portal/concierge")({
  validateSearch: conciergeSearch,
  component: PortalConcierge,
});

function PortalConcierge() {
  const { ask } = Route.useSearch();
  return <ConciergeTab ask={ask} />;
}
