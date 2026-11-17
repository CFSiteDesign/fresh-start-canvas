import { createFileRoute } from "@tanstack/react-router";

import { leadsSearch } from "@/components/portal/nav";
import { LeadsTab } from "@/components/portal/Pages";

export const Route = createFileRoute("/portal/leads")({
  validateSearch: leadsSearch,
  component: PortalLeads,
});

function PortalLeads() {
  const { view, lead } = Route.useSearch();
  return <LeadsTab view={view} lead={lead} />;
}
