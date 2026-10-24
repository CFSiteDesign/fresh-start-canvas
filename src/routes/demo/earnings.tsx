import { createFileRoute } from "@tanstack/react-router";

import { EarningsTab } from "@/components/portal/Earnings";

export const Route = createFileRoute("/demo/earnings")({
  component: () => <EarningsTab demo />,
});
