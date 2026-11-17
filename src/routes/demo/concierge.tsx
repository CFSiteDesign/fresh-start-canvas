import { createFileRoute } from "@tanstack/react-router";

import { ConciergeTab } from "@/components/portal/Pages";
import { DEMO_AMBASSADOR } from "@/components/portal/demo";
import { conciergeSearch } from "@/components/portal/nav";

export const Route = createFileRoute("/demo/concierge")({
  validateSearch: conciergeSearch,
  component: DemoConcierge,
});

function DemoConcierge() {
  const { ask } = Route.useSearch();
  return <ConciergeTab testUniversity={DEMO_AMBASSADOR.uni} ask={ask} />;
}
