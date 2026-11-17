import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";

import { PageHead, Pips } from "@/components/portal/amb";
import { CopyBtn, LinkCard } from "@/components/concierge/Reply";
import {
  Empty,
  Field,
  Panel,
  PanelHeader,
  Pending,
  SkeletonLines,
  SkeletonStats,
  Tag,
} from "@/components/desk/kit";
import { tripPitch } from "@/components/portal/data";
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
  PRIVATE_SALE,
  creatorFor,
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
      sub={
        creatorFor(uni?.slug)
          ? "Your trip. Everything people ask about, how many spots are left, and the link that books them."
          : "Your uni's end-of-year trip. Everything students ask about, how many spots are left, and the link that books them."
      }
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
  // The same words as Today's Share the trip (a creator's trip in their own voice).
  const pitch =
    tripPitch(data, typeof window === "undefined" ? "" : window.location.origin)?.text ?? "";

  // How many bookings are earning commission. Never a dollar figure here: $50 is the total per booking, shared
  // with Ewan, so the ambassador's own money is on the Earnings tab once their share is set.
  const commission = demo ? { count: spots.sold } : isTripAmbassador ? commissionQ.data : null;

  return (
    <div className="space-y-5">
      {header}

      {/* The trip, the way the ALL IN site shows one: the picture, the name, the route, then the numbers. */}
      <section
        className="amb-photo rounded-[28px] min-h-[420px] flex flex-col justify-end"
        data-tour="trip-hero"
      >
        <img src={tripPhoto(trip.destination)} alt="" />
        <div className="p-5 sm:p-8">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="amb-chip amb-chip-amber">
              {spots.released ? "Extra spots open" : "On sale"}
            </span>
            <span className="amb-chip amb-chip-dark">{daysUntil(departs)} days to go</span>
          </div>
          <h2 className="amb-display amb-shadowed mt-3 text-[40px] sm:text-[60px] text-[#F3F7F2]">
            {trip.days} days in {trip.destination}
          </h2>
          <p className="amb-shadowed mt-2 text-[15px] sm:text-[17px] font-semibold text-[#FFB238]">
            {trip.route.join(" → ")}
          </p>
          <p className="amb-shadowed mt-1 text-[14px] text-[#E8F0EA]">
            Departs {longDate(departs)} · {gbp(trip.price_pence)} · flights{" "}
            {trip.flights_included ? "included" : "not included"}
          </p>
          <div className="mt-5 grid grid-cols-3 gap-2.5 max-w-[620px]">
            <HeroFig value={spots.remaining} label={`left of ${spots.tiles}`} />
            <HeroFig
              value={spots.sold}
              label={
                spots.booked > spots.sold
                  ? `booked, +${spots.booked - spots.sold} reserved`
                  : "booked"
              }
            />
            <HeroFig value={weekly.label} label="a week, after £50" small />
          </div>
        </div>
      </section>

      {(demo || isTripAmbassador || commission !== null) && (
        <div className="grid gap-4 md:grid-cols-2">
          {(demo || isTripAmbassador) && (
            <div className="amb-card-dark p-5">
              <div className="amb-eyebrow text-[#FFB238]">Your free trip</div>
              <div className="amb-title mt-2 text-[22px]">
                {spots.sold >= AMBASSADOR_FREE_AT
                  ? `You're going free 🎉`
                  : `${AMBASSADOR_FREE_AT - spots.sold} more and you go free`}
              </div>
              <Pips
                value={Math.min(spots.sold, AMBASSADOR_FREE_AT)}
                max={AMBASSADOR_FREE_AT}
                className="mt-4"
              />
              <p className="mt-3 text-[13px] text-[#C9D9D1]">
                {spots.sold} of {AMBASSADOR_FREE_AT} spots sold. A spot counts the moment a £50
                deposit clears.
              </p>
            </div>
          )}
          {commission !== null && (
            <div className="amb-card p-5">
              <div className="amb-eyebrow text-[#0B6B60]">
                {viewKind === "uni" ? "Earning the trip ambassador" : "Earning you commission"}
              </div>
              <div className="amb-title mt-2 text-[22px]">
                {commission
                  ? `${commission.count} ${commission.count === 1 ? "booking" : "bookings"}`
                  : "…"}
              </div>
              <p className="mt-2 text-[13.5px] text-secondary">
                Every booking {creatorFor(uni?.slug) ? "on your trip" : "at your uni"} earns you a share of the
                commission, set out in your agreement. Earnings shows what&apos;s on its way and what&apos;s paid.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Story captions are advertising: not for a private-sale trip. */}
      {!PRIVATE_SALE.has(trip.destination) && (
        <FunFacts
          destination={trip.destination}
          route={it ? it.stops.map((x) => x.name) : trip.route}
          short={trip.short}
          daysToGo={daysUntil(departs)}
          url={url}
        />
      )}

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

          {pitch ? (
            <Panel>
              <PanelHeader title="Ready to send" right={<CopyBtn text={pitch} />} />
              <p className="p-4 text-[14px] leading-[1.6] text-ink">{pitch}</p>
            </Panel>
          ) : (
            <Panel>
              <PanelHeader title="Private chats only" />
              <p className="p-4 text-[14px] leading-[1.6] text-ink">
                {trip.destination} is sold in private chats only for now: Mad Monkey can&apos;t
                advertise it yet. So no posts, stories or group chats. When someone asks you about
                it, talk to them about it one to one, and ask the Concierge for the details and the
                link.
              </p>
            </Panel>
          )}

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

function tripPhoto(destination: string) {
  const d = destination.toLowerCase();
  if (d.includes("cambodia")) return "/stories/cambodia-pubcrawl.jpg";
  if (d.includes("indonesia") || d.includes("bali")) return "/stories/indonesia-gili.jpg";
  if (d.includes("vietnam")) return "/stories/vietnam-hero.jpg";
  if (d.includes("laos")) return "/stories/laos-vangvieng.jpg";
  return "/stories/volleyball.jpg";
}

function HeroFig({ value, label, small }: { value: ReactNode; label: string; small?: boolean }) {
  return (
    <div className="rounded-[18px] bg-[#081A17]/55 backdrop-blur-md border border-white/12 px-3.5 py-3">
      <div
        className={
          small
            ? "amb-num text-[22px] sm:text-[26px] text-[#FFB238]"
            : "amb-num text-[30px] sm:text-[34px] text-[#F3F7F2]"
        }
      >
        {value}
      </div>
      <div className="mt-1 text-[11.5px] sm:text-[12.5px] font-semibold text-[#C9D9D1] leading-tight">
        {label}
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
          <p className="text-[12.5px] text-muted">
            Copy gives you a ready-made story caption with your trip link.
          </p>
        </div>
      </Panel>
      {stops.length > 0 && (
        <Panel>
          <PanelHeader
            title="On your route"
            tip="One for every stop. Drop them into captions, stories and DMs."
          />
          <ul className="divide-y divide-line">
            {stops.map((x) => (
              <li key={x.place} className="px-4 py-2.5 flex items-start gap-3">
                <span className="w-28 shrink-0 text-[12.5px] font-semibold text-ink">
                  {x.place}
                </span>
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
