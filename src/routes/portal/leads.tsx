import { createFileRoute } from "@tanstack/react-router";

import { LeadsTab } from "@/components/portal/Pages";

export const Route = createFileRoute("/portal/leads")({
  component: () => <LeadsTab />,
});
