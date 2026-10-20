import { useMutation, useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import {
  Btn,
  Empty,
  Labelled,
  Panel,
  PanelHeader,
  Pending,
  Skeleton,
  SkeletonText,
  Tag,
  toast,
} from "@/components/desk/kit";
import { LinkCard } from "@/components/concierge/Reply";
import { callConcierge, fmtDate, type LinkResult, type TripView } from "@/lib/concierge";

/** "Vietnam, 30 Dec, 2 people" -> a checked checkout link. Uses real departures only. */
export function LinkBuilder() {
  const [slug, setSlug] = useState("");
  const [date, setDate] = useState("");
  const [spots, setSpots] = useState(1);
  const [first, setFirst] = useState("");
  const [result, setResult] = useState<LinkResult | null>(null);

  const tripsQ = useQuery({
    queryKey: ["concierge-trips"],
    queryFn: () => callConcierge<{ trips: TripView[] }>({ action: "trips" }),
    staleTime: 5 * 60 * 1000,
  });
  const data = tripsQ.data;
  const trips = useMemo(
    () => (data?.trips ?? []).filter((t) => !t.tease_only && t.departures?.length),
    [data],
  );
  const trip = trips.find((t) => t.slug === slug);

  const build = useMutation({
    mutationFn: (d: string) =>
      callConcierge<LinkResult>({
        action: "link",
        slug,
        date: d,
        spots,
        first_name: first || undefined,
      }),
    onSuccess: (r) => setResult(r),
    onError: (e) => toast.error(e.message),
  });

  function go(d = date) {
    if (!slug || !d) return toast.error("Pick a trip and a date.");
    setDate(d);
    build.mutate(d);
  }

  return (
    <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-6 items-start">
      <Panel>
        <PanelHeader
          title="What do they want?"
          tip="Only live trips with open departures are listed."
        />
        {!data ? (
          <Pending query={tripsQ}>
            <div className="p-4 space-y-4" aria-busy>
              <div>
                <SkeletonText width="2.5rem" className="text-[12px]" />
                <Skeleton className="mt-1 h-9 w-full rounded-md" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                {["7rem", "3rem"].map((w) => (
                  <div key={w}>
                    <SkeletonText width={w} className="text-[12px]" />
                    <Skeleton className="mt-1 h-9 w-full rounded-md" />
                  </div>
                ))}
              </div>
              <div>
                <SkeletonText width="7rem" className="text-[12px]" />
                <Skeleton className="mt-1 h-9 w-full rounded-md" />
                <SkeletonText width="11rem" className="mt-1 text-[11.5px]" />
              </div>
              <Skeleton className="h-9 w-full rounded-md" />
            </div>
          </Pending>
        ) : (
          <div className="p-4 space-y-4">
            <Labelled label="Trip">
              <select
                className="input"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value);
                  setResult(null);
                }}
              >
                <option value="">Pick a trip</option>
                {trips.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.label}
                    {t.private_sale_only ? " (private chats only)" : ""}
                    {t.from_price != null ? ` · from $${t.from_price}` : ""}
                  </option>
                ))}
              </select>
            </Labelled>
            <div className="grid grid-cols-2 gap-3">
              <Labelled label="Date they want">
                <input
                  type="date"
                  className="input"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setResult(null);
                  }}
                />
              </Labelled>
              <Labelled label="People">
                <input
                  type="number"
                  min={1}
                  max={9}
                  className="input"
                  value={spots}
                  onChange={(e) => setSpots(Math.max(1, Math.min(9, Number(e.target.value) || 1)))}
                />
              </Labelled>
            </div>
            <Labelled label="Their first name" hint="Optional. Pre-fills the checkout.">
              <input className="input" value={first} onChange={(e) => setFirst(e.target.value)} />
            </Labelled>
            <Btn
              variant="primary"
              className="w-full h-9"
              onClick={() => go()}
              disabled={build.isPending || !slug || !date}
            >
              {build.isPending ? "Checking departures" : "Make the link"}
            </Btn>
            {trip?.departures && (
              <div className="space-y-1.5">
                <div className="text-[12px] text-muted">Next departures with space</div>
                <div className="flex flex-wrap gap-1.5">
                  {trip.departures.slice(0, 8).map((d) => (
                    <button
                      key={d.date}
                      type="button"
                      onClick={() => go(d.date)}
                      className="text-[12px] rounded-full bg-surface-2 hover:bg-surface-3 px-2.5 h-7 text-secondary tabular-nums"
                    >
                      {fmtDate(d.date).replace(/ \d{4}$/, "")} · ${d.price}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Panel>

      <div className="space-y-4">
        {!result ? (
          <Panel>
            <Empty
              text="The link appears here"
              hint="It pre-fills the trip, date and number of people at checkout and credits you for the booking. A link isn't a held spot: the $99 deposit holds it."
            />
          </Panel>
        ) : "error" in result ? (
          <Panel>
            <div className="p-4 text-[13.5px] text-danger">{result.error}</div>
          </Panel>
        ) : result.exact ? (
          <>
            <Panel>
              <div className="p-4 space-y-1">
                <div className="flex items-center gap-2">
                  <Tag tone="success">Departure found</Tag>
                  <span className="text-[12.5px] text-muted">
                    {result.departure.spots_remaining} spots left
                  </span>
                </div>
                <div className="text-[15px] font-medium text-ink mt-2">{trip?.label}</div>
                <div className="text-[13.5px] text-secondary">
                  {fmtDate(result.departure.date)} · from ${result.departure.price} per person ·{" "}
                  {spots} {spots === 1 ? "person" : "people"}
                </div>
              </div>
            </Panel>
            <LinkCard url={result.url} />
          </>
        ) : (
          <Panel>
            <div className="p-4 space-y-3">
              <div className="text-[13.5px] text-ink">
                No departure on {fmtDate(date)} with {spots} {spots === 1 ? "spot" : "spots"}. The
                nearest ones:
              </div>
              <div className="flex flex-wrap gap-2">
                {result.nearest.map((d) => (
                  <Btn key={d.date} size="sm" onClick={() => go(d.date)}>
                    {fmtDate(d.date)} · ${d.price}
                  </Btn>
                ))}
                {!result.nearest.length && (
                  <span className="text-[12.5px] text-muted">
                    Nothing within six weeks. Pick another month or ask Ewan.
                  </span>
                )}
              </div>
            </div>
          </Panel>
        )}
      </div>
    </div>
  );
}
