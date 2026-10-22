import { createFileRoute } from "@tanstack/react-router";

import { LeagueTab } from "@/components/portal/League";

export const Route = createFileRoute("/portal/league")({
  component: () => <LeagueTab />,
});
