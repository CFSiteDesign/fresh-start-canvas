import { createFileRoute } from "@tanstack/react-router";

import { GiveawayTab } from "@/components/portal/Giveaway";

export const Route = createFileRoute("/demo/giveaway")({
  component: () => <GiveawayTab demo />,
});
