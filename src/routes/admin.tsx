import { createFileRoute } from "@tanstack/react-router";

import { SignIn } from "@/components/auth/SignIn";
import { PORTAL_FONTS } from "@/lib/app-install";

// The Mad Monkey team signs in here and lands on the desk.
export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Team sign in, Mad Monkey" }], links: PORTAL_FONTS }),
  component: () => <SignIn audience="team" />,
});
