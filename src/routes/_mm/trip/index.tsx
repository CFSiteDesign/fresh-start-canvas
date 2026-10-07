import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { Footer, Header, Skel } from "@/components/mm/Chrome";
import { SpotsBoard } from "@/components/mm/SpotsBoard";
import { tripApi } from "@/lib/student/api";
import { rememberTouch } from "@/lib/student/local";
import { DEPOSIT_PENCE, gbp, longDate } from "@/lib/student/shared";

type Search = { r?: string | undefined };

// The uni trip site's front door: pick your uni, see the price and the spots
// straight away. The weekly figure is the hook, so it leads on every card.
export const Route = createFileRoute("/_mm/trip/")({
  validateSearch: (s: Record<string, unknown>): Search => ({ r: typeof s["r"] === "string" ? s["r"] : undefined }),
  head: () => ({
    meta: [
      { title: "Mad Monkey · Uni trip" },
      { name: "description", content: "Your uni's end-of-year trip to Asia. £50 holds your spot, pay the rest off weekly." },
      { property: "og:title", content: "The end-of-year uni trip" },
      { property: "og:description", content: "Your uni, one trip, limited spots. £50 holds your spot." },
    ],
  }),
  component: TripHome,
});

function TripHome() {
  const { r } = Route.useSearch();
  useEffect(() => rememberTouch(r, undefined), [r]);
  const homeQ = useQuery({ queryKey: ["mm-trip-home"], queryFn: tripApi.home });
  const data = homeQ.data;

  return (
    <main className="mx-auto max-w-md px-4">
      <Header eyebrow="End-of-year uni trip" />
      <h1 className="mm-display mm-hero mt-8">
        {data === undefined ? (
          <Skel w="90%" className="h-[0.9em]" />
        ) : data.headline ? (
          <>
            {data.headline.days ? `${data.headline.days} days in Asia` : "The end-of-year trip"}, from{" "}
            <span className="bg-mm-lime px-1.5 text-mm-ink [box-decoration-break:clone]">{data.headline.hook}</span>.
          </>
        ) : (
          <>The end-of-year trip.</>
        )}
      </h1>
      <p className="mt-4 text-lg font-medium">Your uni, one trip, limited spots. {gbp(DEPOSIT_PENCE)} holds your spot and you pay the rest off weekly. Pick yours.</p>
      <ul className="mt-10 space-y-10">
        {data === undefined ? (
          homeQ.isError ? (
            <li className="border-3 border-mm-orange p-3 font-semibold text-mm-orange">
              Couldn&apos;t load the trips.{" "}
              <button type="button" className="underline underline-offset-2" onClick={() => homeQ.refetch()}>Try again</button>
            </li>
          ) : (
            [0, 1].map((i) => <li key={i} aria-hidden className="mm-skeleton h-72" />)
          )
        ) : data.boards.length === 0 ? (
          <li className="border-3 border-dashed border-mm-bone p-4 font-semibold">No trips are open yet. Check back soon.</li>
        ) : (
          data.boards.map((b) => (
            <li key={b.slug}>
              <Link to="/trip/$uni" params={{ uni: b.slug }} search={{}} className="block transition-transform hover:-translate-y-1">
                <SpotsBoard spots={b.spots} heading={b.short} eyebrow={`${b.destination} · ${b.days} days · ${longDate(new Date(`${b.departs}T00:00:00Z`))}`} recent={b.recent} size="sm">
                  <p className="mt-3 flex items-baseline gap-2 border-t-3 border-mm-ink pt-3">
                    <span className="mm-display text-4xl">{b.weekly.label}</span>
                    <span className="font-black uppercase">a week, all in</span>
                  </p>
                  <span className="mm-btn mm-btn-lime mt-3 w-full">See the trip →</span>
                </SpotsBoard>
              </Link>
            </li>
          ))
        )}
      </ul>
      <Footer />
    </main>
  );
}
