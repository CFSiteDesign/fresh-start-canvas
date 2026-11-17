import { Navigate, createFileRoute } from "@tanstack/react-router";

// Student replies is now part of the Concierge: one set of rules, facts and price checks for every reply.
export const Route = createFileRoute("/portal/questions/$threadId")({
  component: () => <Navigate to="/portal/concierge" replace />,
});
