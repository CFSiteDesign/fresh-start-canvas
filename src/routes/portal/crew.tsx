import { createFileRoute } from "@tanstack/react-router";

import { CrewTab } from "@/components/portal/Crew";

export const Route = createFileRoute("/portal/crew")({
  component: () => <CrewTab />,
});
