import { createFileRoute } from "@tanstack/react-router";

import { IdeasTab } from "@/components/portal/Ideas";

export const Route = createFileRoute("/portal/ideas")({
  component: () => <IdeasTab />,
});
