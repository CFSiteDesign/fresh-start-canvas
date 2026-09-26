import { createFileRoute } from "@tanstack/react-router";

import { LeadsView } from "@/components/concierge/Leads";
import { Headline } from "@/components/desk/kit";

export const Route = createFileRoute("/portal/leads")({
  component: PortalLeads,
});

function PortalLeads() {
  return (
    <div className="space-y-5">
      <Headline title="My leads" sub="Students you've handed to Ewan, and the questions he's picking up for you." />
      <LeadsView team={false} />
    </div>
  );
}
