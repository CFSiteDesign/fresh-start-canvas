import { createFileRoute } from "@tanstack/react-router";

import { TripsPage } from "@/components/trips/TripsPage";

export const Route = createFileRoute("/_desk/trips")({
  component: TripsPage,
});
