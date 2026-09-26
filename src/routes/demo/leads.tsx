import { createFileRoute } from "@tanstack/react-router";

import { LeadsTab } from "@/components/portal/Pages";
import { DEMO_LEADS } from "@/components/portal/demo";

export const Route = createFileRoute("/demo/leads")({
  component: () => <LeadsTab example={DEMO_LEADS} />,
});
