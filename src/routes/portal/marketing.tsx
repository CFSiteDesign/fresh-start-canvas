import { createFileRoute } from "@tanstack/react-router";

import { MarketingTab } from "@/components/portal/Marketing";

export const Route = createFileRoute("/portal/marketing")({
  component: () => <MarketingTab />,
});
