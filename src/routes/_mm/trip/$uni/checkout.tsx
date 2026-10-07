import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";

import { BoardingPass } from "@/components/mm/BoardingPass";
import { Header, Skel } from "@/components/mm/Chrome";
import { DEMO, tripApi } from "@/lib/student/api";
import { gbp, itineraryFor } from "@/lib/student/shared";

type Search = { b?: string | undefined };

const PLAN_LABEL: Record<string, string> = { full: "Paying in full", monthly: "Monthly instalments", weekly: "Weekly instalments" };

/** The moment before paying, dressed as getting your ticket. The pay button hands over to Stripe Checkout. */
export const Route = createFileRoute("/_mm/trip/$uni/checkout")({
  validateSearch: (s: Record<string, unknown>): Search => ({ b: typeof s["b"] === "string" ? s["b"] : undefined }),
  head: () => ({ meta: [{ title: "Mad Monkey · Your ticket" }, { name: "robots", content: "noindex" }] }),
  component: CheckoutPage,
});

function CheckoutPage() {
  const { uni: slug } = Route.useParams();
  const { b } = Route.useSearch();
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ["mm-checkout", b], queryFn: () => tripApi.checkoutPage(b!), enabled: !!b });
  const data = q.data;
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!b) void navigate({ to: "/trip/$uni", params: { uni: slug }, search: {}, replace: true });
    else if (data?.paid && data.slug) void navigate({ to: "/trip/$uni/booked", params: { uni: data.slug }, search: { b }, replace: true });
    else if (data && !data.booking && !data.paid) void navigate({ to: "/trip/$uni", params: { uni: slug }, search: {}, replace: true });
  }, [b, data, slug, navigate]);

  const pay = async () => {
    setPaying(true);
    setError(null);
    try {
      const r = await tripApi.pay(b!);
      if (r.url) {
        window.location.assign(r.url);
        return;
      }
      setError(r.error ?? "That didn't go through. Try again.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't go through. Try again.");
    }
    setPaying(false);
  };

  const booking = data?.booking;
  const trip = data?.trip;
  const it = trip ? itineraryFor({ destination: trip.destination, itinerary_key: trip.itinerary_key }) : null;

  return (
    <main className="mm-rays min-h-dvh pb-16">
      <div className="mx-auto max-w-md px-4">
        <Header eyebrow="Last step" />
        {!booking || !trip || !data ? (
          q.isError ? (
            <p className="mt-6 border-3 border-mm-orange p-3 font-semibold text-mm-orange">
              Couldn&apos;t load your booking.{" "}
              <button type="button" className="underline underline-offset-2" onClick={() => q.refetch()}>Try again</button>
            </p>
          ) : (
            <div aria-busy className="mt-4">
              <Skel w="9rem" />
              <div className="mm-display mm-hero mt-3"><Skel w="85%" className="h-[0.9em]" /></div>
              <div className="mm-skeleton mt-8 h-80" />
            </div>
          )
        ) : (
          <>
            <p className="mm-eyebrow mt-4 text-mm-lime">{data.daysToGo} days till {trip.destination}</p>
            <h1 className="mm-display mm-hero mt-2">Here&apos;s your ticket.</h1>
            <p className="mt-3 text-lg font-medium">{data.full ? "Every spot's just gone." : `One tap and spot #${data.spot} is yours.`}</p>

            <div className="mt-8">
              <BoardingPass
                passenger={data.passenger}
                from={trip.short}
                to={trip.destination}
                departs={new Date(`${trip.departs}T00:00:00Z`)}
                days={trip.days}
                spot={data.spot}
                of={data.of}
                code={it?.tripCode ?? trip.destination.slice(0, 3).toUpperCase()}
                daysToGo={data.daysToGo}
              />
            </div>

            {it && (
              <ul className="mt-8 flex flex-wrap gap-2">
                {it.highlights.slice(0, 4).map((h) => (
                  <li key={h.name} className="mm-bubble bg-mm-lime text-xs">{h.name}</li>
                ))}
              </ul>
            )}

            <section className="mm-card mt-10 p-5">
              <dl className="space-y-2 font-medium">
                <Row label="Trip">{gbp(booking.total_pence)}</Row>
                {booking.friend_discount_pence > 0 && <Row label="Mate's link">−{gbp(booking.friend_discount_pence)}</Row>}
                <Row label="Plan">{PLAN_LABEL[booking.plan]}</Row>
              </dl>
              <div className="mt-5 flex items-end justify-between border-t-3 border-mm-ink pt-4">
                <span className="font-black uppercase">Pay today</span>
                <span className="mm-display text-5xl">{gbp(booking.today_pence)}</span>
              </div>
              {error && <p role="alert" className="mt-4 border-3 border-mm-orange bg-mm-paper p-3 font-semibold text-mm-ink">{error}</p>}
              <button type="button" onClick={pay} disabled={paying || data.full} className="mm-btn mm-btn-lime mt-6 w-full text-lg">
                {paying ? "One sec…" : `Pay ${gbp(booking.today_pence)} · I'm going →`}
              </button>
              <p className="mt-4 text-xs font-semibold">
                {DEMO ? "Demo: paying here confirms straight away. The real site takes the card on Stripe." : "Secure card payment with Stripe. Your card's kept for the instalments on your plan."}
              </p>
            </section>
            <p className="mt-6 text-center">
              <Link to="/trip/$uni" params={{ uni: slug }} search={{}} className="font-semibold underline underline-offset-4">Back to the trip</Link>
            </p>
          </>
        )}
      </div>
    </main>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>{label}</dt>
      <dd className="font-bold">{children}</dd>
    </div>
  );
}
