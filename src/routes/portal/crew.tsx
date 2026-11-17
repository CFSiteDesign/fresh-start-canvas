import { createFileRoute } from "@tanstack/react-router";

import { CrewTab } from "@/components/portal/Crew";
import { crewSearch } from "@/components/portal/nav";

export const Route = createFileRoute("/portal/crew")({
  validateSearch: crewSearch,
  component: PortalCrew,
});

function PortalCrew() {
  const { filter } = Route.useSearch();
  return <CrewTab initialFilter={filter} />;
}
