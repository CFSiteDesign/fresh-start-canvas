import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  // Like the Outreach OS desk: a page keeps its last data for the session, so going back to it paints
  // instantly and refreshes quietly behind. Skeletons only show on a genuine first load.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { gcTime: 12 * 60 * 60 * 1000, retry: 2 } },
  });

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    // Load a page's code as soon as a link to it is hovered or touched, so the click doesn't wait for it.
    defaultPreload: "intent",
    defaultPreloadStaleTime: 0,
  });

  return router;
};
