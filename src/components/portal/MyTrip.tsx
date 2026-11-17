import { useQuery } from "@tanstack/react-query";

import { PageHead } from "@/components/portal/amb";
import { CopyBtn, LinkCard } from "@/components/concierge/Reply";
import {
  Empty,
  Field,
  Panel,
  PanelHeader,
  Pending,
  SkeletonLines,
  SkeletonStats,
  Stat,
  Tag,
} from "@/components/desk/kit";
import { useMyUni } from "@/components/portal/useMyUni";
import { db } from "@/lib/db";
import { factOfTheWeek, routeFacts } from "@/lib/fun-facts";
import { tripApi } from "@/lib/student/api";
import {
  AMBASSADOR_FREE_AT,
  DEPOSIT_PENCE,
  FRIEND_DISCOUNT_PENCE,
  buildSchedule,
  daysUntil,
  gbp,
  itineraryFor,
  longDate,
} from "@/lib/student/shared";

/** The ambassador's own uni trip: what it is, how full it is, and the link to sell it.
 *  `demo`: shown as the example ambassador's uni, with commission worked out as if she runs the trip. */
export function MyTripTab({ demo }: { demo?: boolean | undefined }) {
  const { q: uniQ, uni, advisorId, signedIn, viewKind } = useMyUni(demo);

  const pageQ = useQuery({
    queryKey: ["my-trip-page", uni?.slug],
    enabled: !!uni?.slug,
    queryFn: () => tripApi.page(uni!.slug!, null, null),
  });

  // Whose earnings to show: the ambassador's own if they run the trip, or the uni's trip ambassador when the team views the whole uni.
  const earner = demo
    ? null
    : viewKind === "uni"
      ? (uni?.trip_ambassador_id ?? null)
      : advisorId && uni?.trip_ambassador_id === advisorId
        ? advisorId
        : null;
  const isTripAmbassador = !!earner;
  const commissionQ = useQuery({
    queryKey: ["my-trip-commission", earner],
    enabled: isTripAmbassador,
    queryFn: async () => {
      const { data } = await db
        .from("trip_commissions")
        .select("amount_usd, status")
        .eq("advisor_id", earner!);
      const rows = ((data ?? []) as { amount_usd: number; status: string }[]).filter(
        (r) => r.status !== "voided",
      );
      return { usd: rows.reduce((s, r) => s + r.amount_usd, 0), count: rows.length };
    },
  });

  const header = (
    <PageHead
      eyebrow="My trip"
      title="The trip you're selling."
      sub="Your uni's end-of-year trip. Everything students ask about, how many spots are left, and the link that books them."
    />
  );

  if (!signedIn) {
    return (
      <div className="space-y-5">
        {header}
        <Panel>
          <Empty
            text="No ambassador signed in"
            hint="Sign in as an ambassador to see their uni's trip, or open the demo."
          />
        </Panel>
      </div>
    );
  }
  if (uni === undefined || (uni?.slug && !pageQ.data)) {
    return (
      <div className="space-y-5">
        {header}
        <Pending query={[uniQ, pageQ]}>
          <Panel>
            <SkeletonStats n={4} />
          </Panel>
          <Panel className="mt-5">
            <div className="p-4">
              <SkeletonLines rows={5} />
            </div>
          </Panel>
        </Pending>
      </div>
    );
  }

  const data = pageQ.data;
  if (!uni || !data?.trip || !data.spots || !data.weekly) {
    return (
      <div className="space-y-5">
        {header}
        <Panel>
          <Empty
            text={
              uni
                ? `${uni.short_name ?? uni.name}'s trip isn't on sale yet`
                : "You're not linked to a uni yet"
            }
            hint="Ewan will let you know the moment it's live. Until then, point anyone who asks to the Concierge."
          />
        </Panel>
      </div>
    );
  }

  const trip = data.trip;
  const spots = data.spots;
  const weekly = data.weekly;
  const it = itineraryFor({ destination: trip.destination, itinerary_key: trip.itinerary_key });
  const departs = new Date(`${trip.departs}T00:00:00Z`);
  const finalDate = new Date(trip.finalDate);
  const balance = trip.price_pence - DEPOSIT_PENCE;
  const monthly = buildSchedule(balance, "monthly", new Date(), finalDate);
  const url = `${typeof window === "undefined" ? "" : window.location.origin}/trip/${trip.slug}`;
  const pitch = `${trip.short}'s end-of-year trip is on sale: ${trip.days} days in ${trip.destination} (${trip.route.join(" → ")}), from ${longDate(departs)}. ${gbp(DEPOSIT_PENCE)} holds your spot and the rest is ${weekly.hook}. Only ${spots.remaining} spots left: ${url}`;

  // How many bookings are earning commission. Never a dollar figure here: $50 is the total per booking, shared
  // with Ewan, so the ambassador's own money is on the Earnings tab once their share is set.
  const commission = demo ? { count: spots.sold } : isTripAmbassador ? commissionQ.data : null;

  return (
    <div className="space-y-5">
      {header}

      <Panel>
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-line">
          <Stat
            label="Spots left"
            value={spots.remaining}
            suffix={`of ${spots.tiles}`}
            tone={spots.tone === "orange" ? "danger" : spots.tone === "yellow" ? "gold" : "success"}
            tip={
              spots.released
                ? "The extra spots are open. Tell everyone."
                : "A spot is gone the moment a £50 deposit clears."
            }
          />
          <Stat
            label="Booked"
            value={spots.sold}
            tone="violet"
            hint={
              spots.booked > spots.sold
                ? `+ ${spots.booked - spots.sold} reserved: ${viewKind === "uni" ? "the trip ambassador's place" : "your place"}`
                : undefined
            }
            tip={`Students whose £50 deposit has cleared. The reserved spot is the trip ambassador's own place, held for them for when they hit ${AMBASSADOR_FREE_AT} bookings.`}
          />
          <Stat
            label="Departs in"
            value={daysUntil(departs)}
            suffix="days"
            hint={longDate(departs)}
          />
          {commission !== null ? (
            <Stat
              label={viewKind === "uni" ? "Earning the trip ambassador" : "Earning you commission"}
              value={commission ? commission.count : "…"}
              suffix={commission && commission.count === 1 ? "booking" : "bookings"}
              tone="success"
              hint="See the Earnings tab"
              tip="Every booking at your uni earns you a share of the commission, set out in your agreement. The Earnings tab shows what's on its way and what's paid."
            />
          ) : (
            <Stat
              label="Commission"
              value="Every booking"
              tone="success"
              hint="Earns your uni's trip ambassador"
            />
          )}
        </div>
      </Panel>

      {(demo || isTripAmbassador) && (
        <Panel>
          <PanelHeader
            title="Your free trip"
            tip={`Sell ${AMBASSADOR_FREE_AT} spots to students (a £50 deposit each) and you go completely free.`}
          />
          <div className="p-4 space-y-2">
            <div className="h-2.5 rounded-full bg-surface-2 overflow-hidden">
              <div
                className="h-full rounded-full bg-success transition-all"
                style={{ width: `${Math.min(100, (spots.sold / AMBASSADOR_FREE_AT) * 100)}%` }}
              />
            </div>
            <div className="text-[14px] text-ink">
              {spots.sold >= AMBASSADOR_FREE_AT ? (
                <span className="font-semibold">You&apos;re going free 🎉 {spots.sold} spots sold.</span>
              ) : (
                <>
                  <span className="font-semibold tabular-nums">{spots.sold} of {AMBASSADOR_FREE_AT}</span> spots sold.{" "}
                  {AMBASSADOR_FREE_AT - spots.sold} more and you go free.
                </>
              )}
            </div>
          </div>
        </Panel>
      )}

      <FunFacts
        destination={trip.destination}
        route={it ? it.stops.map((x) => x.name) : trip.route}
        short={trip.short}
        daysToGo={daysUntil(departs)}
        url={url}
      />

      <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-5 items-start">
        <div className="space-y-5">
          <Panel>
            <PanelHeader
              title="The trip"
              right={
                spots.released ? (
                  <Tag tone="magenta">Extra spots open</Tag>
                ) : (
                  <Tag tone="success">On sale</Tag>
                )
              }
            />
            <div className="p-4 grid grid-cols-2 gap-x-4 gap-y-3">
              <Field label="Where" value={trip.destination} />
              <Field label="How long" value={`${trip.days} days`} />
              <Field label="Departs" value={longDate(departs)} />
              <Field label="Route" value={trip.route.join(" → ")} />
              <Field label="Price" value={gbp(trip.price_pence)} />
              <Field label="Flights" value={trip.flights_included ? "Included" : "Not included"} />
            </div>
            {it && (
              <p className="px-4 pb-4 text-[13.5px] leading-[1.6] text-secondary">{it.pitch}</p>
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="How students pay"
              tip="Same numbers as the trip page, worked out from today."
            />
            <div className="p-4 space-y-2.5 text-[13.5px]">
              <Row label={`${gbp(DEPOSIT_PENCE)} deposit`} value="Holds their spot today" />
              <Row label="Weekly" value={`${weekly.label} a week · ${weekly.weeks} payments`} />
              <Row
                label="Monthly"
                value={`${gbp(Math.max(...monthly.map((p) => p.amountPence)), { exact: true })} a month · ${monthly.length} payment${monthly.length === 1 ? "" : "s"}`}
              />
              <Row label="In full" value={gbp(trip.price_pence)} />
              <p className="pt-1 text-[12.5px] text-muted">
                Everything is paid off by {longDate(finalDate)}. Anyone who books on a mate's link
                gets {gbp(FRIEND_DISCOUNT_PENCE)} off.
              </p>
            </div>
          </Panel>
        </div>

        <div className="space-y-5">
          <LinkCard
            label="Trip link"
            url={url}
            caption={
              <span className="text-[12px] text-muted">
                Students pick a plan and pay the deposit here
              </span>
            }
          />

          <Panel>
            <PanelHeader title="Ready to send" right={<CopyBtn text={pitch} />} />
            <p className="p-4 text-[14px] leading-[1.6] text-ink">{pitch}</p>
          </Panel>

          {it && (
            <Panel>
              <PanelHeader title="What's in it" />
              <div className="p-4 space-y-4 text-[13.5px]">
                <div>
                  <div className="text-[12px] text-muted mb-1.5">Stops</div>
                  <div className="flex flex-wrap gap-1.5">
                    {it.stops.map((s) => (
                      <span
                        key={s.name}
                        className="rounded-full bg-surface-2 px-2.5 h-7 inline-flex items-center text-secondary"
                      >
                        {s.name} · {s.nights} night{s.nights === 1 ? "" : "s"}
                      </span>
                    ))}
                  </div>
                </div>
                <List title="Included" items={it.included} />
                <List title="Not included" items={it.notIncluded} />
              </div>
            </Panel>
          )}
        </div>
      </div>
    </div>
  );
}

/** A new fact every Monday about where the trip goes, ready to post, and one for each stop on the route. */
function FunFacts({
  destination,
  route,
  short,
  daysToGo,
  url,
}: {
  destination: string;
  route: string[];
  short: string;
  daysToGo: number;
  url: string;
}) {
  const week = factOfTheWeek(destination, route);
  const stops = routeFacts(route);
  if (!week) return null;
  const post = `Fun fact: ${week.fact} 🌴 ${short}'s trip to ${destination} leaves in ${daysToGo} days. Spots: ${url}`;
  return (
    <div className="grid grid-cols-1 min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-5 items-start">
      <Panel className="bg-gold-tint border-gold">
        <PanelHeader
          title="Fun fact of the week"
          tip="A new one every Monday. Post it on your story with your trip link: it's an easy way to keep the trip on people's minds."
          right={<CopyBtn text={post} />}
        />
        <div className="p-4 space-y-2">
          <div className="text-[11.5px] uppercase tracking-wide text-gold-ink">{week.place}</div>
          <p className="text-[16px] font-semibold leading-[1.45] text-ink">{week.fact}</p>
          <p className="text-[12.5px] text-muted">Copy gives you a ready-made story caption with your trip link.</p>
        </div>
      </Panel>
      {stops.length > 0 && (
        <Panel>
          <PanelHeader title="On your route" tip="One for every stop. Drop them into captions, stories and DMs." />
          <ul className="divide-y divide-line">
            {stops.map((x) => (
              <li key={x.place} className="px-4 py-2.5 flex items-start gap-3">
                <span className="w-28 shrink-0 text-[12.5px] font-semibold text-ink">{x.place}</span>
                <span className="flex-1 text-[13px] leading-[1.5] text-secondary">{x.fact}</span>
                <CopyBtn text={x.fact} />
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-secondary">{label}</span>
      <span className="text-ink tabular-nums text-right">{value}</span>
    </div>
  );
}

function List({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div>
      <div className="text-[12px] text-muted mb-1.5">{title}</div>
      <ul className="list-disc pl-5 space-y-1 text-secondary">
        {items.map((i) => (
          <li key={i}>{i}</li>
        ))}
      </ul>
    </div>
  );
}
