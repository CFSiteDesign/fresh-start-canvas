import { createFileRoute } from "@tanstack/react-router";

import { CrewTab } from "@/components/portal/Crew";

export const Route = createFileRoute("/demo/crew")({
  component: () => <CrewTab demo />,
});
