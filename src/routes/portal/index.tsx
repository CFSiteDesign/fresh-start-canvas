import { createFileRoute } from "@tanstack/react-router";

import { ConciergeTab } from "@/components/portal/Pages";

export const Route = createFileRoute("/portal/")({
  component: () => <ConciergeTab />,
});
