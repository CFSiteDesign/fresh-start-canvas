import { createFileRoute } from "@tanstack/react-router";

import { MyTripTab } from "@/components/portal/MyTrip";

export const Route = createFileRoute("/demo/trip")({
  component: () => <MyTripTab demo />,
});
