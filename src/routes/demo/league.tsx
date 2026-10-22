import { createFileRoute } from "@tanstack/react-router";

import { LeagueTab } from "@/components/portal/League";

export const Route = createFileRoute("/demo/league")({
  component: () => <LeagueTab demo />,
});
