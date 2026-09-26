import { createFileRoute } from "@tanstack/react-router";

import { SignIn } from "@/components/auth/SignIn";

// Ambassadors sign in here and land in their portal.
export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Ambassador sign in, UNI Advisors" }] }),
  component: () => <SignIn audience="ambassador" />,
});
