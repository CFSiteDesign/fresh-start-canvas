import { createFileRoute } from "@tanstack/react-router";

import { LeadsView } from "@/components/concierge/Leads";
import { Headline } from "@/components/desk/kit";

export const Route = createFileRoute("/_desk/leads")({
  component: LeadsPage,
});

function LeadsPage() {
  return (
    <div className="space-y-6">
      <Headline title="Leads" sub="Every HANDOFF TO EWAN card and every question the Concierge couldn't answer, tagged by ambassador and uni." />
      <LeadsView team />
    </div>
  );
}
