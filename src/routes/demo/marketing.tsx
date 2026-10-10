import { createFileRoute } from "@tanstack/react-router";

import { MarketingTab } from "@/components/portal/Marketing";

export const Route = createFileRoute("/demo/marketing")({
  component: () => <MarketingTab demo />,
});
