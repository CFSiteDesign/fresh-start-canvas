import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";

import { Btn, Empty, Headline, Icon, Labelled, Panel, PanelHeader, Pending, Segmented, Skeleton, SkeletonRows, SkeletonStats, Stat, Tag, Toggle, cn, toast } from "@/components/desk/kit";
import { shortDate, timeAgo } from "@/lib/desk";
import { startTour } from "@/lib/tours";
import { tripDeskApi } from "@/lib/student/api";
import { DEPOSIT_PENCE, gbp, longDate, weeklyPrice, type DeskTrip, type RefundReason, type TripPatch } from "@/lib/student/shared";
import { ukNumber } from "@/components/giveaway/common";

type Tab = "sales" | "trips" | "bookings" | "ladders" | "commission";

const TABS: [Tab, string, string][] = [
  ["sales", "Sales", "How far each uni's sign-ups have got, and who's worth a WhatsApp today."],
  ["trips", "Trips", "Each uni's destination, dates, price, spots and ambassador."],
  ["bookings", "Bookings", "Who's paid, who's behind, refunds."],
  ["ladders", "Ladders", "Most mates booked at each uni. The top spot goes free."],
  ["commission", "Commission", "What each uni's ambassador has earned."],
];

function useTrips() {
  return useQuery({ queryKey: ["tr-trips"], queryFn: tripDeskApi.trips });
}

/** The desk's Uni trips page: Ewan's admin for the trip, in the desk's own look. */
export function TripsPage() {
  const [tab, setTab] = useState<Tab>("sales");
  const tripsQ = useTrips();
  const trips = tripsQ.data?.trips;
  const live = trips?.filter((t) => t.ready) ?? [];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Uni trips" sub="Each uni's end-of-year trip at /trip/<uni>. £50 holds a spot, the rest comes off their card weekly or monthly." />
        <div className="flex items-center gap-2 flex-wrap">
          <Segmented id="trips" tour="tr-tabs" value={tab} onChange={setTab} options={TABS.map(([value, label, tip]) => ({ value, label, tip }))} />
          <Btn size="sm" variant="ghost" data-tour="students-replay" onClick={() => startTour("students")} tip="A walk through the giveaway and the uni trip pages."><Icon name="help" className="w-3.5 h-3.5" />Tour</Btn>
        </div>
      </div>
      <Panel>
        {!trips ? (
          <Pending query={tripsQ}><SkeletonStats n={4} /></Pending>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-line">
            <Stat label="Trips open" value={live.length} suffix={`of ${trips.length}`} tip="Unis taking bookings." />
            <Stat label="Spots gone" value={live.reduce((s, t) => s + t.booked, 0)} tone="violet" tip="Deposits that have cleared, not refunded." />
            <Stat label="Spots left" value={live.reduce((s, t) => s + t.spots.remaining, 0)} tip="Across every open trip, at the current caps." />
            <Stat label="Deposits in" value={gbp(live.reduce((s, t) => s + t.booked, 0) * DEPOSIT_PENCE)} tone="success" tip="£50 for every spot gone." />
          </div>
        )}
      </Panel>
      {tab === "sales" && <Sales />}
      {tab === "trips" && <Trips />}
      {tab === "bookings" && <Bookings />}
      {tab === "ladders" && <Ladders />}
      {tab === "commission" && <Commission />}
    </div>
  );
}

/** The sales engine on the desk: its switch, each uni's funnel, and the people worth a WhatsApp from Ewan today. */
function Sales() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["tr-sales"], queryFn: tripDeskApi.sales });
  const toggle = useMutation({
    mutationFn: (on: boolean) => tripDeskApi.salesLive(on),
    onSuccess: (_r, on) => {
      toast.success(on ? "Trip emails are on. The first go out within the hour, in UK daytime." : "Trip emails are off. Nothing more goes.");
      void qc.invalidateQueries({ queryKey: ["tr-sales"] });
    },
    onError: () => toast.error("Couldn't change that. Try again."),
  });
  if (!q.data) return <Pending query={q} boxed><Panel><SkeletonRows rows={5} /></Panel></Pending>;
  const { live, unis, hot } = q.data;
  const steps: [keyof (typeof unis)[number], string][] = [
    ["signups", "Signed up"],
    ["emailed", "Had a trip email"],
    ["opened", "Opened the trip"],
    ["started", "Started booking"],
    ["booked", "Booked"],
  ];
  return (
    <div className="space-y-4">
      <Panel>
        <div className="p-4 flex items-center gap-4 flex-wrap">
          <div className="min-w-0 flex-1">
            <div className="text-[14px] font-semibold text-ink">Trip emails are {live ? "on" : "off"}</div>
            <div className="text-[13px] text-secondary">
              Five emails to every sign-up from your Gmail, 4 to 5 days apart: first look, the plan, their crew, keep going after, last call. Plus a
              nudge the day after a booking stops before the deposit, and &quot;now get your crew&quot; when one clears. At Christmas (18 to 22 Dec), one
              for their parents, and the five pause till the 28th. The welcome and info pack emails go with this switch too.{" "}
              {live ? "A few go each hour in UK daytime." : "No giveaway emails send until this is on."}
            </div>
          </div>
          <Toggle checked={live} onChange={(on) => toggle.mutate(on)} disabled={toggle.isPending} label="Trip emails" />
        </div>
      </Panel>

      {!unis.length ? (
        <Panel><Empty text="No trips on sale yet" /></Panel>
      ) : (
        <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-4 items-start">
          {unis.map((u) => (
            <Panel key={u.id}>
              <PanelHeader title={`${u.uni} · ${u.destination}`} tip={`${u.spotsLeft} spots still open.`} />
              <div className="p-4 space-y-2.5">
                {steps.map(([k, label]) => {
                  const n = u[k] as number;
                  return (
                    <div key={k} className="grid grid-cols-[130px_1fr_44px] items-center gap-3">
                      <span className="text-[13px] text-secondary">{label}</span>
                      <span className="h-2 rounded-full bg-surface-2 overflow-hidden">
                        <span className="block h-full bg-ink" style={{ width: `${u.signups ? Math.max(n ? 3 : 0, (n / u.signups) * 100) : 0}%` }} />
                      </span>
                      <span className="text-right text-[13px] font-semibold tabular-nums text-ink">{n}</span>
                    </div>
                  );
                })}
              </div>
            </Panel>
          ))}
        </div>
      )}

      <Panel>
        <PanelHeader
          title="Worth a WhatsApp today"
          tip="Started booking and stopped before the deposit, or opened their trip page in the last two weeks. Organisers (they brought mates into the giveaway) come first. Tap WhatsApp: your message is ready, check it and send."
        />
        {!hot.length ? (
          <Empty text="Nobody yet" hint="People show up here once they open their trip page from an email, or start booking." />
        ) : (
          hot.map((p) => (
            <div key={p.id} className="row">
              <span className="flex-1 min-w-0">
                <span className="block truncate text-[13.5px] font-medium text-ink">{p.name}</span>
                <span className="block text-[12px] text-muted">
                  {p.uni} · {p.stage === "started" ? "Started booking" : "Opened the trip"} {timeAgo(p.at)} · {p.emails} of 5 emails
                </span>
              </span>
              {p.brought > 0 && <Tag tone="gold" tip="Mates they brought into the giveaway. They count for them when they book.">Brought {p.brought}</Tag>}
              {p.whatsapp ? (
                <a href={p.whatsapp} target="_blank" rel="noreferrer" className="btn-base h-8 px-3 rounded-full bg-ink text-white text-[12.5px] hover:opacity-90">
                  WhatsApp
                </a>
              ) : (
                <span className="text-[12px] text-muted">No number</span>
              )}
            </div>
          ))
        )}
      </Panel>
    </div>
  );
}

function Trips() {
  const tripsQ = useTrips();
  if (!tripsQ.data) return <Pending query={tripsQ} boxed><TripSkeleton /></Pending>;
  if (!tripsQ.data.trips.length) return <Panel><Empty text="No universities yet" hint="Add them on the Universities page, give each a link name on Giveaway → Unis, then set its trip here." /></Panel>;
  return (
    <div className="space-y-4">
      {tripsQ.data.trips.map((t, i) => (
        <TripCard key={t.id} t={t} first={i === 0} advisors={tripsQ.data!.advisors} itineraries={tripsQ.data!.itineraries} />
      ))}
    </div>
  );
}

function TripCard({ t, first, advisors, itineraries }: { t: DeskTrip; first: boolean; advisors: { id: string; name: string; university_id: string | null }[]; itineraries: string[] }) {
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    destination: t.destination ?? "",
    itinerary_key: t.itinerary_key ?? "",
    route: (t.route ?? "").split(",").join(", "),
    trip_days: t.trip_days ? String(t.trip_days) : "",
    departure_date: t.departure_date ?? "",
    price_gbp: t.price_pence ? String(t.price_pence / 100) : "",
    soft_cap: String(t.soft_cap),
    hard_cap: String(t.hard_cap),
    flights_included: t.flights_included,
    trip_ambassador_id: t.trip_ambassador_id ?? "",
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ["tr-trips"] });
    void queryClient.invalidateQueries({ queryKey: ["tr-commissions"] });
  };
  const save = useMutation({
    mutationFn: (patch: TripPatch) => tripDeskApi.updateTrip(t.id, patch),
    onSuccess: (_, patch) => (toast.success(patch.trip_live === undefined ? `${t.short}'s trip saved.` : patch.trip_live ? `${t.short}'s trip is taking bookings.` : `${t.short}'s trip is closed.`), refresh()),
    onError: (e) => toast.error(e.message),
  });
  const cap = useMutation({
    mutationFn: () => tripDeskApi.hardCap(t.id),
    onSuccess: (r) => (toast.success(r.ok && r.result === "released" ? `${t.hard_cap - t.soft_cap} extra spots released. Tell the ambassador to announce it.` : "Extra spots taken back."), refresh()),
    onError: (e) => toast.error(e.message),
  });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    save.mutate({
      destination: form.destination,
      itinerary_key: form.itinerary_key || null,
      route: form.route,
      ...(form.trip_days ? { trip_days: Number(form.trip_days) } : {}),
      ...(form.departure_date ? { departure_date: form.departure_date } : {}),
      ...(form.price_gbp ? { price_gbp: Number(form.price_gbp) } : {}),
      soft_cap: Number(form.soft_cap),
      hard_cap: Number(form.hard_cap),
      flights_included: form.flights_included,
      trip_ambassador_id: form.trip_ambassador_id || null,
    });
  };
  const set = (k: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [k]: e.target.value });
  const softFull = t.booked + (t.reserved_spots ?? 0) >= t.soft_cap;
  const weekly = t.price_pence && t.departure_date ? weeklyPrice({ price_pence: t.price_pence, departure_date: t.departure_date }) : null;
  const atUni = advisors.filter((a) => a.university_id === t.id);
  const others = advisors.filter((a) => a.university_id !== t.id);

  return (
    <Panel>
      <PanelHeader
        title={t.name}
        right={
          <span className="flex items-center gap-2">
            <Tag tone={t.trip_live ? "success" : "neutral"}>{t.trip_live ? "Taking bookings" : "Closed"}</Tag>
            <Toggle checked={t.trip_live} disabled={save.isPending} onChange={(trip_live) => save.mutate({ trip_live })} label={`${t.name} trip open`} />
          </span>
        }
      />
      <div className="p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-[12.5px] text-secondary">
          {t.slug ? (
            <a href={`/trip/${t.slug}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-ink hover:underline">/trip/{t.slug}<Icon name="external" className="w-3.5 h-3.5" /></a>
          ) : (
            <span className="text-warning">No link name yet: set it on Giveaway → Unis.</span>
          )}
          {weekly && <span>From <b className="text-ink">{weekly.label}</b> a week today, {weekly.weeks} payments</span>}
          {t.finalDate && <span>Balance due {longDate(new Date(t.finalDate))}</span>}
          <span>{t.hasItinerary ? "Day-by-day showing" : "No itinerary yet: the page says details are coming"}</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,1fr)_auto] gap-4 items-center rounded-xl sq bg-surface-2 p-3">
          <div>
            <div className="flex items-baseline justify-between text-[12.5px]">
              <span className="text-ink font-medium">{t.booked} booked · {t.spots.remaining} left</span>
              <span className="text-muted">soft cap {t.soft_cap} · hard cap {t.hard_cap}</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-surface-3 overflow-hidden" role="meter" aria-valuemin={0} aria-valuemax={t.spots.tiles} aria-valuenow={t.booked} aria-label="Spots booked">
              <div className={cn("h-full rounded-full", t.spots.tone === "orange" ? "bg-danger" : t.spots.tone === "yellow" ? "bg-gold" : "bg-success")} style={{ width: `${t.spots.tiles ? Math.min(100, (t.booked / t.spots.tiles) * 100) : 0}%` }} />
            </div>
            {softFull && !t.hard_cap_released && <div className="mt-2 text-[12.5px] text-success">Soft cap hit. Release the extra spots and tell the ambassador to announce it.</div>}
          </div>
          <Btn size="sm" data-tour={first ? "release-spots" : undefined} variant={softFull && !t.hard_cap_released ? "primary" : "outline"} disabled={cap.isPending || t.hard_cap <= t.soft_cap} onClick={() => cap.mutate()}>
            {t.hard_cap_released ? "Take back the extra spots" : `Release ${t.hard_cap - t.soft_cap} extra spots`}
          </Btn>
        </div>

        <form onSubmit={submit} data-tour={first ? "trip-form" : undefined} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Labelled label="Trip ambassador" hint="Earns the commission on every booking here.">
            <select className="input" value={form.trip_ambassador_id} onChange={set("trip_ambassador_id")}>
              <option value="">Nobody yet</option>
              {atUni.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
              {others.length > 0 && atUni.length > 0 && <option disabled>──────</option>}
              {others.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </Labelled>
          <Labelled label="Destination"><input className="input" value={form.destination} onChange={set("destination")} placeholder="Cambodia" /></Labelled>
          <Labelled label="Itinerary">
            <select className="input" value={form.itinerary_key} onChange={set("itinerary_key")}>
              <option value="">Match the destination{form.destination ? ` (${form.destination})` : ""}</option>
              {itineraries.map((k) => <option key={k} value={k}>{k}</option>)}
            </select>
          </Labelled>
          <Labelled label="Route" hint="Stops, comma separated."><input className="input" value={form.route} onChange={set("route")} placeholder="Phnom Penh, Siem Reap, Koh Rong" /></Labelled>
          <Labelled label="Days"><input className="input" type="number" min={1} max={60} value={form.trip_days} onChange={set("trip_days")} /></Labelled>
          <Labelled label="Departs"><input className="input" type="date" value={form.departure_date} onChange={set("departure_date")} /></Labelled>
          <Labelled label="Price (£)"><input className="input" type="number" min={51} step={1} value={form.price_gbp} onChange={set("price_gbp")} /></Labelled>
          <div className="grid grid-cols-2 gap-3">
            <Labelled label="Soft cap"><input className="input" type="number" min={1} value={form.soft_cap} onChange={set("soft_cap")} /></Labelled>
            <Labelled label="Hard cap"><input className="input" type="number" min={1} value={form.hard_cap} onChange={set("hard_cap")} /></Labelled>
          </div>
          <div className="sm:col-span-2 lg:col-span-4 flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 text-[13px] text-ink">
              <Toggle checked={form.flights_included} onChange={(flights_included) => setForm({ ...form, flights_included })} label="Flights included" />
              Flights included
            </label>
            <Btn type="submit" variant="primary" size="sm" className="ml-auto" disabled={save.isPending}>Save {t.short}</Btn>
          </div>
        </form>
        <div className="text-[12px] text-muted">The ladder&apos;s cash rungs (£30 at 3 mates, £60 at 4, £100 at 6, and the trip free at 10) were sized for a £365 trip. If a price moves a lot, ask TheoroX to re-scale them.</div>
      </div>
    </Panel>
  );
}

function Bookings() {
  const queryClient = useQueryClient();
  const tripsQ = useTrips();
  const [uni, setUni] = useState("");
  const q = useQuery({ queryKey: ["tr-bookings", uni], queryFn: () => tripDeskApi.bookings(uni || undefined) });
  const [refunding, setRefunding] = useState<string | null>(null);
  const refund = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: RefundReason }) => tripDeskApi.refund(id, reason),
    onSuccess: (r) => {
      if (!r.ok) return toast.error(r.error ?? "The refund didn't go through.");
      toast.success(r.result === gbp(0, { exact: true }) ? "Refunded. Nothing goes back under the terms; the spot's free." : `Refunded ${r.result} to their card. The spot's free and any ladder rung it held drops.`);
      setRefunding(null);
      for (const k of ["tr-bookings", "tr-trips", "tr-ladders", "tr-commissions"]) void queryClient.invalidateQueries({ queryKey: [k] });
    },
    onError: (e) => toast.error(e.message),
  });
  const PLAN: Record<string, string> = { full: "Full", monthly: "Monthly", weekly: "Weekly" };
  const rows = q.data?.bookings;

  return (
    <div className="space-y-4">
      <select className="input w-auto" value={uni} onChange={(e) => setUni(e.target.value)} aria-label="Uni">
        <option value="">Every uni</option>
        {tripsQ.data?.trips.map((t) => <option key={t.id} value={t.id}>{t.short}</option>)}
      </select>
      <Panel>
        {!rows ? (
          <Pending query={q}><SkeletonRows rows={6} /></Pending>
        ) : !rows.length ? (
          <Empty text="No bookings yet" hint="A booking lands here the moment a deposit clears." />
        ) : (
          rows.map((b) => (
            <div key={b.id} className={cn("row flex-wrap py-2.5", b.status === "Refunded" && "opacity-55")}>
              <div className="min-w-0 flex-1">
                <div className="text-[13.5px] text-ink truncate"><span className="font-medium">{b.name}</span><span className="ml-2 text-secondary">{b.uni} · {PLAN[b.plan]}</span></div>
                <div className="text-[12px] text-muted tabular-nums truncate">
                  {gbp(b.total_pence)}{b.discounts_pence ? ` − ${gbp(b.discounts_pence)}` : ""} · paid {gbp(b.paid_pence, { exact: b.paid_pence % 100 !== 0 })}
                  {b.next ? ` · next ${gbp(b.next.amount_pence, { exact: true })} on ${shortDate(b.next.due_date)}` : ""}
                  {b.whatsapp ? ` · ${ukNumber(b.whatsapp)}` : ""}
                  {b.status === "Refunded" ? ` · ${gbp(b.refunded_pence, { exact: true })} refunded` : ""}
                </div>
                {b.status === "Behind" && b.lastError && <div className="text-[12px] text-danger truncate">{b.lastError}</div>}
              </div>
              <Tag tone={b.status === "Behind" ? "danger" : b.status === "Refunded" ? "neutral" : "success"}>{b.status}</Tag>
              {b.status !== "Refunded" && (
                <Btn size="sm" variant="ghost" disabled={refund.isPending} onClick={() => setRefunding(refunding === b.id ? null : b.id)}>Refund</Btn>
              )}
              {refunding === b.id && (
                <RefundChoice id={b.id} name={b.name} busy={refund.isPending} onPick={(reason) => refund.mutate({ id: b.id, reason })} onClose={() => setRefunding(null)} />
              )}
            </div>
          ))
        )}
      </Panel>
    </div>
  );
}

/** The two ways a booking ends, with exactly what goes back to the card for each. */
function RefundChoice({ id, name, busy, onPick, onClose }: { id: string; name: string; busy: boolean; onPick: (reason: RefundReason) => void; onClose: () => void }) {
  const q = useQuery({ queryKey: ["tr-refund-quote", id], queryFn: () => tripDeskApi.refundQuote(id) });
  const d = q.data;
  return (
    <div className="basis-full mt-2 rounded-lg border border-line p-3 space-y-2.5">
      {!d ? (
        <Pending query={q}><SkeletonRows rows={2} /></Pending>
      ) : !d.ok ? (
        <div className="text-[12.5px] text-danger">{d.error}</div>
      ) : (
        <>
          <div className="row flex-wrap gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-ink"><span className="font-medium">{name} cancelled</span>: {gbp(d.student.amount_pence, { exact: true })} back to their card</div>
              <div className="text-[12px] text-muted">
                {d.student.paid_pence <= DEPOSIT_PENCE ? "Deposit kept, and nothing's been paid towards the balance yet." : `Deposit kept. ${d.student.share === 1 ? "Their balance payments in full" : "No balance payments"}: they've paid ${gbp(d.student.paid_pence, { exact: true })}, ${d.student.daysToGo} days before departure (the terms: in full until they've paid 35% of the trip, never inside 30 days).`}
              </div>
            </div>
            <Btn size="sm" variant="danger" disabled={busy} onClick={() => onPick("student")}>{d.student.amount_pence ? `Refund ${gbp(d.student.amount_pence, { exact: true })}` : "Refund, nothing back"}</Btn>
          </div>
          <div className="row flex-wrap gap-2">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] text-ink"><span className="font-medium">Mad Monkey cancelled</span>: {gbp(d.mad_monkey.amount_pence, { exact: true })} back, everything they paid</div>
              <div className="text-[12px] text-muted">Use this only if we called the trip off.</div>
            </div>
            <Btn size="sm" variant="danger" disabled={busy} onClick={() => onPick("mad_monkey")}>Refund {gbp(d.mad_monkey.amount_pence, { exact: true })}</Btn>
          </div>
          <div className="text-[12px] text-muted">The money goes back through Mad Monkey's Stripe, the spot frees up and the ambassador's commission is voided. <button type="button" className="underline" onClick={onClose}>Keep the booking</button></div>
        </>
      )}
    </div>
  );
}

function Ladders() {
  const q = useQuery({ queryKey: ["tr-ladders"], queryFn: tripDeskApi.ladders });
  if (!q.data) return <Pending query={q} boxed><Panel><SkeletonRows rows={4} /></Panel></Pending>;
  if (!q.data.ladders.length) return <Panel><Empty text="No trips open yet" /></Panel>;
  return (
    <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-4 items-start">
      {q.data.ladders.map((l) => (
        <Panel key={l.uni}>
          <PanelHeader title={l.uni} tip="Mates whose deposit cleared and who haven't been refunded. Most mates goes free." />
          {!l.rows.length ? (
            <Empty text="Nobody's booked a mate yet" />
          ) : (
            l.rows.map((r, i) => (
              <div key={`${r.name}-${i}`} className="row">
                <span className="w-6 text-[13px] font-semibold tabular-nums text-muted">{i + 1}</span>
                <span className="flex-1 min-w-0 truncate text-[13.5px] text-ink">
                  {r.name}
                  {i === 0 && <span className="ml-2 text-[12px] text-success">going free if it holds</span>}
                  {r.free && <span className="ml-2 text-[12px] text-gold-ink">10 mates: refund their £50 deposit</span>}
                </span>
                <span className="text-[12px] text-muted truncate hidden sm:inline">{r.rung}</span>
                <span className="text-[13px] font-semibold tabular-nums text-ink">{r.mates}</span>
              </div>
            ))
          )}
        </Panel>
      ))}
    </div>
  );
}

const STATE_TAG = {
  pending: { tone: "gold", label: "Pending", tip: "Can still be refunded. Payable once the student's paid 35% of their trip, or 30 days before it leaves." },
  ready: { tone: "success", label: "Ready to pay", tip: "Past 35% paid (or inside 30 days), so it can't be refunded. Send the ambassador's share by bank transfer, then mark it paid." },
  paid: { tone: "violet", label: "Paid", tip: "Marked as paid. The ambassador sees it on their Earnings tab." },
  refunded: { tone: "muted", label: "Refunded", tip: "The booking was refunded, so there's no commission." },
} as const;

function Commission() {
  const queryClient = useQueryClient();
  const q = useQuery({ queryKey: ["tr-commissions"], queryFn: tripDeskApi.commissions });
  const pay = useMutation({
    mutationFn: (ids: string[]) => tripDeskApi.commissionPaid(ids),
    onSuccess: (_, ids) => {
      toast.success(ids.length === 1 ? "Marked as paid." : `${ids.length} marked as paid.`);
      void queryClient.invalidateQueries({ queryKey: ["tr-commissions"] });
    },
    onError: (e) => toast.error(e.message),
  });
  if (!q.data) return <Pending query={q} boxed><Panel><SkeletonRows rows={4} /></Panel></Pending>;
  if (!q.data.commissions.length) return <Panel><Empty text="No commission yet" hint="Set each trip's ambassador on the Trips tab. Every booking at their uni carries $50 of commission, shared with them." /></Panel>;
  return (
    <div className="space-y-4">
      {q.data.commissions.map((c) => {
        const ready = c.rows.filter((r) => r.state === "ready").map((r) => r.id);
        return (
          <Panel key={c.advisorId}>
            <PanelHeader
              title={`${c.name}${c.uni ? `, ${c.uni}` : ""}`}
              right={
                <div className="flex items-center gap-2">
                  <Tag tone="success" tip="Total commission on these bookings, before the ambassador's share.">${c.usd} from {c.earned} {c.earned === 1 ? "booking" : "bookings"}</Tag>
                  {ready.length > 0 && <Btn size="sm" variant="primary" disabled={pay.isPending} onClick={() => pay.mutate(ready)} tip="After you've sent their share by bank transfer.">Mark {ready.length} paid</Btn>}
                </div>
              }
            />
            {c.rows.map((r) => {
              const s = STATE_TAG[r.state];
              return (
                <div key={r.id} className={cn("row flex-wrap", r.state === "refunded" && "opacity-55")}>
                  <span className={cn("flex-1 min-w-0 text-[13.5px] text-ink", r.state === "refunded" && "line-through")}>{r.student}</span>
                  <span className="text-[12px] text-muted tabular-nums">{shortDate(r.at)}</span>
                  <Tag tone={s.tone} tip={s.tip}>{s.label}</Tag>
                  <span className="text-[12px] text-muted tabular-nums w-28 text-right">
                    {r.state === "paid" && r.paidAt ? `paid ${shortDate(r.paidAt)}` : r.state === "pending" && r.payableFrom ? `from ${longDate(new Date(r.payableFrom))}` : ""}
                  </span>
                  <span className="w-12 text-right text-[13px] font-semibold tabular-nums text-ink">${r.usd}</span>
                  {r.status === "earned" && r.state !== "ready" && (
                    <Btn size="sm" variant="ghost" disabled={pay.isPending} onClick={() => pay.mutate([r.id])} tip="Paid early? Mark just this one.">Mark paid</Btn>
                  )}
                </div>
              );
            })}
          </Panel>
        );
      })}
      <div className="text-[12.5px] text-muted">
        Each booking carries $50 of commission in total, shared with the uni&apos;s ambassador under their agreement (their share is set on the Ambassadors page). It&apos;s earned when the deposit clears, voided if the booking is refunded, and paid by bank transfer once the booking can&apos;t be refunded: as soon as the student has paid 35% of their trip, or 30 days before it leaves.
      </div>
    </div>
  );
}

function TripSkeleton() {
  return (
    <div className="space-y-4" aria-busy>
      {[0, 1].map((i) => (
        <Panel key={i}>
          <div className="flex items-center justify-between gap-4 border-b border-line px-4 h-11">
            <Skeleton className="h-3 w-52" />
            <Skeleton className="h-[22px] w-36 rounded-full" />
          </div>
          <div className="p-4 space-y-4">
            <Skeleton className="h-3 w-2/3" />
            <Skeleton className="h-16 w-full rounded-xl" />
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">{[0, 1, 2, 3, 4, 5, 6, 7].map((k) => <Skeleton key={k} className="h-9 rounded-md" />)}</div>
          </div>
        </Panel>
      ))}
    </div>
  );
}
