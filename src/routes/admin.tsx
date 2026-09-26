import { createFileRoute } from "@tanstack/react-router";

import { SignIn } from "@/components/auth/SignIn";

// The Mad Monkey team signs in here and lands on the desk.
export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Team sign in, UNI Advisors" }] }),
  component: () => <SignIn audience="team" />,
});
