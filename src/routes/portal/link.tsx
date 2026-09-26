import { createFileRoute } from "@tanstack/react-router";

import { LinkTab } from "@/components/portal/Pages";

export const Route = createFileRoute("/portal/link")({
  component: LinkTab,
});
