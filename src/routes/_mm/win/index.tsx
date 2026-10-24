import { Link, createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { Footer, Header, Skel } from "@/components/mm/Chrome";
import { HeroPhoto, PrizeDuo, StackEntries, Ticker, TripCarousel } from "@/components/mm/Giveaway";
import { studentApi } from "@/lib/student/api";
import { rememberTouch } from "@/lib/student/local";
import { EWAN } from "@/components/portal/AskEwan";

type Search = { r?: string | undefined; src?: string | undefined };

// The giveaway's front door. Story links and poster codes go straight to a uni; the stickers come here, so one
// sticker works at every uni, including ones that go live later. ?src= tags which sticker or post they scanned.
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
  const [q, setQ] = useState("");
  const all = homeQ.data?.unis ?? [];
  const term = q.trim().toLowerCase();
  const shown = term ? all.filter((u) => `${u.short} ${u.name}`.toLowerCase().includes(term)) : all;

  return (
    <main className="overflow-x-clip">
      <section className="mm-rays pb-14">
        <div className="mx-auto max-w-md px-4">
          <Header eyebrow="Mad Monkey giveaways" />
          <h1 className="mm-display mm-hero mt-10">
            Want to win a <span className="bg-mm-lime px-1.5 text-mm-ink [box-decoration-break:clone]">free trip</span> to SE Asia?
          </h1>
          <p className="mt-5 text-lg font-medium">Free to enter. Pick your uni to start.</p>
          {all.length > 6 && (
            <label className="mt-6 block">
              <span className="sr-only">Find your uni</span>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Find your uni"
                autoComplete="off"
                className="mm-field text-lg font-bold"
              />
            </label>
          )}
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
            ) : shown.length === 0 ? (
              <li className="border-3 border-dashed border-mm-bone p-4 font-semibold">No live uni matches &ldquo;{q.trim()}&rdquo;. Check the spelling, or see below.</li>
            ) : (
              shown.map((u) => (
                <li key={u.slug}>
                  <Link to="/win/$uni" params={{ uni: u.slug }} hash="enter" search={{}} className="mm-btn mm-btn-lime w-full justify-between text-lg">
                    <span>{u.short}</span>
                    <span aria-hidden>→</span>
                  </Link>
                </li>
              ))
            )}
          </ul>
          <NotListed />
          <div className="mt-12">
            <HeroPhoto />
          </div>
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

/** Scanned a sticker at a uni that isn't live yet: the best person to bring it there is them. */
function NotListed() {
  const hello = "Hi Ewan! I scanned a Mad Monkey sticker. My uni isn't on the giveaway yet: I study at ";
  const wa = `https://wa.me/${EWAN.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(hello)}`;
  return (
    <div className="mt-6 border-3 border-mm-bone p-4">
      <p className="font-black uppercase">Can&apos;t see your uni?</p>
      <p className="mt-1 font-medium">It&apos;s not live yet. Want to be the Mad Monkey ambassador who brings it there? Free travel, your own uni trip, and commission on every booking.</p>
      <a href={wa} target="_blank" rel="noreferrer" className="mm-btn mm-btn-lime mt-4 w-full text-lg">
        Message Ewan →
      </a>
    </div>
  );
}
