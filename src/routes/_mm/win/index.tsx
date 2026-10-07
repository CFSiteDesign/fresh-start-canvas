import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";

import { Footer, Header, Skel } from "@/components/mm/Chrome";
import { HeroPhoto, PrizeDuo, StackEntries, Ticker, TripCarousel } from "@/components/mm/Giveaway";
import { studentApi } from "@/lib/student/api";
import { rememberTouch } from "@/lib/student/local";

type Search = { r?: string | undefined; src?: string | undefined };

// The giveaway's front door. Most people skip it: story links and QR codes go straight to their uni.
export const Route = createFileRoute("/_mm/win/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    r: typeof s["r"] === "string" ? s["r"] : undefined,
    src: typeof s["src"] === "string" ? s["src"] : undefined,
  }),
  component: GiveawayHome,
});

function GiveawayHome() {
  const { r, src } = Route.useSearch();
  useEffect(() => rememberTouch(r, src), [r, src]);
  const homeQ = useQuery({ queryKey: ["mm-home"], queryFn: studentApi.home });

  return (
    <main className="overflow-x-clip">
      <section className="mm-rays pb-14">
        <div className="mx-auto max-w-md px-4">
          <Header eyebrow="Mad Monkey giveaways" />
          <div className="mt-12">
            <HeroPhoto />
          </div>
          <h1 className="mm-display mm-hero mt-12">
            Want to win a <span className="bg-mm-lime px-1.5 text-mm-ink [box-decoration-break:clone]">free trip</span> to SE Asia?
          </h1>
          <p className="mt-5 text-lg font-medium">Free to enter. Pick your uni to start.</p>
          <ul className="mt-7 space-y-4">
            {homeQ.data === undefined ? (
              homeQ.isError ? (
                <li className="border-3 border-mm-orange p-3 font-semibold text-mm-orange">
                  Couldn&apos;t load the unis.{" "}
                  <button type="button" className="underline underline-offset-2" onClick={() => homeQ.refetch()}>Try again</button>
                </li>
              ) : (
                [0, 1].map((i) => (
                  <li key={i} className="mm-btn w-full justify-between border-mm-ink bg-mm-lime/25 text-lg" aria-hidden>
                    <Skel w={i ? "7rem" : "9rem"} />
                  </li>
                ))
              )
            ) : homeQ.data.unis.length === 0 ? (
              <li className="border-3 border-dashed border-mm-bone p-4 font-semibold">No unis are live yet. Check back soon.</li>
            ) : (
              homeQ.data.unis.map((u) => (
                <li key={u.slug}>
                  <Link to="/win/$uni" params={{ uni: u.slug }} hash="enter" search={{}} className="mm-btn mm-btn-lime w-full justify-between text-lg">
                    <span>{u.short}</span>
                    <span aria-hidden>→</span>
                  </Link>
                </li>
              ))
            )}
          </ul>
        </div>
      </section>

      <Ticker items={["7 free nights every month", "A free trip every term", "Free to enter", "All in"]} />

      <section className="mm-on-bone mm-dots pt-16 pb-14">
        <div className="mx-auto max-w-md px-4">
          <PrizeDuo />
        </div>
      </section>
      <section className="py-14">
        <div className="mx-auto max-w-md px-4">
          <TripCarousel />
        </div>
      </section>
      <section className="mm-rays py-14">
        <div className="mx-auto max-w-md px-4">
          <StackEntries />
        </div>
      </section>
      <div className="mx-auto max-w-md px-4">
        <Footer />
      </div>
    </main>
  );
}
