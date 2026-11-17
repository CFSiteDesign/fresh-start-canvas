import { createFileRoute } from "@tanstack/react-router";

import { SignIn } from "@/components/auth/SignIn";
import { APP_HEAD, PORTAL_FONTS } from "@/lib/app-install";

// Ambassadors sign in here and land in their portal.
export const Route = createFileRoute("/login")({
  head: () => ({ meta: [{ title: "Ambassador sign in, Mad Monkey" }, ...APP_HEAD.meta], links: [...APP_HEAD.links, ...PORTAL_FONTS] }),
  component: () => <SignIn audience="ambassador" />,
});
