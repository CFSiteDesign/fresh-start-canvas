import { createFileRoute } from "@tanstack/react-router";

import { CrewTab } from "@/components/portal/Crew";
import { crewSearch } from "@/components/portal/nav";

export const Route = createFileRoute("/demo/crew")({
  validateSearch: crewSearch,
  component: DemoCrew,
});

function DemoCrew() {
  const { filter } = Route.useSearch();
  return <CrewTab demo initialFilter={filter} />;
}
