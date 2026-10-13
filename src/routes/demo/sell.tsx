import { createFileRoute } from "@tanstack/react-router";

import { SellTab } from "@/components/portal/Sell";

export const Route = createFileRoute("/demo/sell")({
  component: () => <SellTab demo />,
});
