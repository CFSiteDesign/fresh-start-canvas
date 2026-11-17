import { createFileRoute } from "@tanstack/react-router";

import { TodayTab } from "@/components/portal/Home";

export const Route = createFileRoute("/demo/")({
  component: () => <TodayTab demo />,
});
