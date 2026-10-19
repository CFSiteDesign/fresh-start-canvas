import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/student-questions")({
  server: {
    handlers: {
      // Retired: ambassadors draft student replies in the Concierge, which checks every price and date,
      // uses Ewan's facts and hands off to him. This endpoint no longer calls a model.
      POST: async () =>
        Response.json({ error: "Student replies are now part of the Concierge. Open the Concierge tab." }, { status: 410 }),
    },
  },
});
