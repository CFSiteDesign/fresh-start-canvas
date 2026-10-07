import { createFileRoute } from "@tanstack/react-router";

import { GiveawayPage } from "@/components/giveaway/GiveawayPage";

export const Route = createFileRoute("/_desk/giveaway")({
  component: GiveawayPage,
});
