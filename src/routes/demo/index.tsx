import { createFileRoute } from "@tanstack/react-router";

import { ConciergeTab } from "@/components/portal/Pages";
import { DEMO_AMBASSADOR } from "@/components/portal/demo";

export const Route = createFileRoute("/demo/")({
  component: () => <ConciergeTab testUniversity={DEMO_AMBASSADOR.uni} />,
});
