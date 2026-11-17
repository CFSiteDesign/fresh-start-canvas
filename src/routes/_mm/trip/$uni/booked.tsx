import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type ReactNode } from "react";

import { BoardingPass } from "@/components/mm/BoardingPass";
import { Footer, Header, Skel } from "@/components/mm/Chrome";
import { Confetti } from "@/components/mm/Confetti";
import { Ticker } from "@/components/mm/Giveaway";
import { Ladder } from "@/components/mm/Ladder";
import { ShareTools } from "@/components/mm/ShareTools";
import { tripApi, type BookedData } from "@/lib/student/api";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, afterTripLine, crewLine, extraProblem, gbp, itineraryFor, longDate, planExtra, rungFor, shortDate, type ExtraMode } from "@/lib/student/shared";

type Search = { b?: string | undefined; paid?: string | undefined };

export const Route = createFileRoute("/_mm/trip/$uni/booked")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    b: typeof s["b"] === "string" ? s["b"] : undefined,
    paid: typeof s["paid"] === "string" ? s["paid"] : undefined,
  }),
  head: () => ({ meta: [{ title: "Mad Monkey · You're going" }, { name: "robots", content: "noindex" }] }),
  component: BookedPage,
});

function BookedPage() {
  const { uni: slug } = Route.useParams();
  const { b, paid } = Route.useSearch();
  const navigate = useNavigate();
  // Back from Stripe, the payment's confirmation may land a second or two after them: keep checking for half a minute.
  const [since] = useState(() => Date.now());
  const q = useQuery({
    queryKey: ["mm-booked", b],
    queryFn: () => tripApi.booked(b!),
    enabled: !!b,
    refetchInterval: (query) => (query.state.data?.booking || !paid || Date.now() - since > 30_000 ? false : 2000),
  });
  const data = q.data;

  useEffect(() => {
    if (!b) void navigate({ to: "/trip/$uni", params: { uni: slug }, search: {}, replace: true });
  }, [b, slug, navigate]);

  if (!data?.booking) {
    const waiting = !!paid && Date.now() - since <= 30_000 && !q.isError;
    return (
      <main className="mm-rays min-h-dvh pb-16">
        <div className="mx-auto max-w-md px-4">
          <Header eyebrow="Your trip" />
          {data && !waiting ? (
            <>
              <h1 className="mm-display mm-hero mt-8">{data.pending ? "Not paid yet." : "Can't find that."}</h1>
              <p className="mt-4 text-lg font-medium">{data.pending ? "We haven't had your payment. If you've just paid, give it a minute and refresh." : "That booking link doesn't look right."}</p>
            </>
          ) : q.isError ? (
            <p className="mt-6 border-3 border-mm-orange p-3 font-semibold text-mm-orange">
              Couldn&apos;t load your booking.{" "}
              <button type="button" className="underline underline-offset-2" onClick={() => q.refetch()}>Try again</button>
            </p>
          ) : (
            <div aria-busy className="mt-6">
              <p className="mm-eyebrow text-mm-lime">{paid ? "Confirming your payment" : <Skel w="8rem" />}</p>
              <div className="mm-display mm-hero mt-3"><Skel w="85%" className="h-[0.9em]" /></div>
              <div className="mm-skeleton mt-8 h-80" />
            </div>
          )}
        </div>
      </main>
    );
  }
  return <Booked data={data} slug={slug} />;
}

function Booked({ data, slug }: { data: BookedData; slug: string }) {
  const booking = data.booking!;
  const trip = data.trip!;
  const me = data.me!;
  const mates = data.mates ?? 0;
  const spot = data.spot ?? 1;
  const of = data.of ?? 0;
  const daysToGo = data.daysToGo ?? 0;
  const it = itineraryFor({ destination: trip.destination, itinerary_key: trip.itinerary_key });
  const departs = new Date(`${trip.departs}T00:00:00Z`);
  const finalDate = new Date(trip.finalDate);
  const preNight = new Date(departs.getTime() - 86_400_000);
  const rung = rungFor(mates);
  const upcoming = booking.upcoming;
  const late = upcoming.filter((p) => p.late);
  const shareUrl = `${window.location.origin}/trip/${slug}?r=${me.shareCode}`;
  const [paying, setPaying] = useState(false);

  const next = [
    { title: "Group chat", body: me.hasWhatsapp ? "We'll add you to the trip WhatsApp group. Meet your crew before you land." : "We'll email you the link to the trip group chat." },
    {
      title: "Pay as you go",
      body: upcoming[0] ? `Next payment ${gbp(upcoming[0].amount_pence, { exact: true })} on ${shortDate(new Date(upcoming[0].due_date))}. Done by ${longDate(finalDate)}.` : "All paid. Nothing more to do but pack.",
    },
    { title: "Bring your mates", body: `Every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off, and you climb the ladder: ${crewLine()}.` },
    { title: "Keep going", body: `${afterTripLine().replace(/^./, (c) => c.toUpperCase())}, to see the rest of Southeast Asia. We send your code before you fly.` },
    { title: "Fly in", body: `Land in time for a free pre-night on ${shortDate(preNight)}. Day 1 is ${longDate(departs)}.` },
  ];

  const payDue = async () => {
    setPaying(true);
    try {
      const r = await tripApi.payDue(booking.id);
      if (r.url) window.location.assign(r.url);
      else setPaying(false);
    } catch {
      setPaying(false);
    }
  };

  return (
    <main className="overflow-x-clip">
      <Confetti />
      <section className="mm-rays pb-14">
        <div className="mx-auto max-w-md px-4">
          <Header eyebrow={trip.creator ? `${trip.creator} × Mad Monkey` : `${trip.short} uni trip`} />
          <p className="mm-eyebrow mt-6 text-mm-lime">Spot #{spot} is yours</p>
          <h1 className="mm-display mm-hero mt-2">You&apos;re going to {trip.destination}.</h1>
          <p className="mt-4 text-lg font-medium">{daysToGo} days to go. Start telling people.</p>
          <div className="mt-8">
            <BoardingPass
              passenger={`${me.firstName} ${me.lastName}`.trim()}
              from={trip.creator ?? trip.short}
              to={trip.destination}
              departs={departs}
              days={trip.days}
              spot={spot}
              of={of}
              code={it?.tripCode ?? trip.destination.slice(0, 3).toUpperCase()}
              daysToGo={daysToGo}
              booked
            />
          </div>
        </div>
      </section>

      <Ticker items={[`${me.firstName} is going to ${trip.destination}`, `${daysToGo} days to go`, "All in"]} />

      <section className="mm-on-bone mm-dots pt-16 pb-14">
        <div className="mx-auto max-w-md px-4">
          <h2 className="mm-display text-[2.6rem]">What happens next.</h2>
          <ol className="mt-6 space-y-3">
            {next.map((n, i) => (
              <li key={n.title} className="mm-tile flex gap-4 bg-mm-paper p-4">
                <span className={`mm-display grid size-11 shrink-0 place-content-center rounded-full border-3 border-mm-ink text-xl ${["bg-mm-lime", "bg-mm-pink", "bg-mm-cyan", "bg-mm-yellow"][i]}`}>{i + 1}</span>
                <span>
                  <span className="block font-black uppercase">{n.title}</span>
                  <span className="block font-medium">{n.body}</span>
                </span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <div className="mx-auto max-w-md px-4">
        <section className="mm-card mt-14 p-5">
          <h2 className="mm-display text-2xl">Your plan</h2>
          <Progress paid={booking.paid_pence} total={booking.due_total_pence} covered={booking.covered_count} />
          {late.length > 0 && (
            <div className="mt-4 border-3 border-mm-ink bg-mm-orange p-3">
              <p className="font-black uppercase">A payment didn&apos;t go through.</p>
              <p className="mt-1 text-sm font-semibold">{gbp(late.reduce((s, p) => s + p.amount_pence, 0), { exact: true })} is due. Pay it now to keep your spot.</p>
              <button type="button" onClick={payDue} disabled={paying} className="mm-btn mm-btn-sm mt-3 w-full bg-mm-ink text-mm-bone">{paying ? "One sec…" : "Pay now →"}</button>
            </div>
          )}
          <dl className="mt-4 space-y-2 font-medium">
            <Row label="Trip">{gbp(booking.total_pence)}</Row>
            <Row label="Deposit (paid)">{gbp(DEPOSIT_PENCE)}</Row>
            {booking.friend_discount_pence > 0 && <Row label="Mate's link">−{gbp(booking.friend_discount_pence)}</Row>}
            {booking.referrer_discount_pence > 0 && <Row label={`Ladder: ${rung?.mates} mates`}>−{gbp(booking.referrer_discount_pence)}</Row>}
            <Row label="Paid so far">{gbp(booking.paid_pence, { exact: booking.paid_pence % 100 !== 0 })}</Row>
          </dl>
          <div className="mt-4 flex items-end justify-between border-t-3 border-mm-ink pt-4">
            <span className="font-black uppercase">Left to pay</span>
            <span className="mm-display text-4xl">{gbp(booking.owed_pence, { exact: booking.owed_pence % 100 !== 0 })}</span>
          </div>
          {upcoming.length > 0 ? (
            <>
              <ul className="mt-5 space-y-1.5 text-sm font-medium">
                {upcoming.slice(0, 4).map((p) => (
                  <li key={p.id} className="flex justify-between">
                    <span>{shortDate(new Date(p.due_date))}{p.late ? " · due" : ""}</span>
                    <span className="font-bold">{gbp(p.amount_pence, { exact: true })}</span>
                  </li>
                ))}
              </ul>
              {upcoming.length > 4 && <p className="mt-2 text-sm font-medium">…and {upcoming.length - 4} more, last one by {longDate(finalDate)}.</p>}
            </>
          ) : (
            <p className="mt-4 font-bold">All paid. Nothing more to do but pack.</p>
          )}
          {booking.can_pay_extra && <PayExtra bookingId={booking.id} upcoming={upcoming} owed={booking.owed_pence} plan={booking.plan} />}
        </section>

        <section className="mt-14">
          <h2 className="mm-display text-4xl">Bring your mates.</h2>
          <p className="mt-2 mb-6 font-medium">They get {gbp(FRIEND_DISCOUNT_PENCE)} off. You climb the ladder. Bring the most and you go free.</p>
          <div className="mm-card mb-8 p-5">
            <ShareTools url={shareUrl} message={`I'm going to ${trip.destination} with Mad Monkey. Book on my link and you get ${gbp(FRIEND_DISCOUNT_PENCE)} off:`} />
          </div>
          <Ladder mates={mates} showProgress at={trip.creator ? `on ${trip.creator}'s trip` : `at ${trip.short}`} leader={data.leader ?? null} />
        </section>

        <p className="mt-10 text-xs leading-relaxed text-mm-bone/70">
          Ladder discounts are provisional until {longDate(finalDate)}, when we recount against bookings that are confirmed and not refunded. If a mate drops out and is refunded, the rung drops with them.
        </p>
        <Footer creator={!!trip.creator} />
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

/** How far through paying they are: a bar from the deposit to the last payment. */
function Progress({ paid, total, covered }: { paid: number; total: number; covered: number }) {
  const pct = total > 0 ? Math.min(100, Math.round((paid / total) * 100)) : 100;
  return (
    <div className="mt-4">
      <div className="flex items-end justify-between font-bold">
        <span>{gbp(paid, { exact: paid % 100 !== 0 })} paid of {gbp(total, { exact: total % 100 !== 0 })}</span>
        <span className="mm-display text-2xl">{pct}%</span>
      </div>
      <div className="mt-2 h-5 border-3 border-mm-ink bg-mm-paper" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="How much of your trip is paid">
        <div className="h-full bg-mm-lime transition-[width] duration-700" style={{ width: `${pct}%` }} />
      </div>
      {covered > 0 && <p className="mt-2 text-sm font-bold">You&apos;re {covered} payment{covered === 1 ? "" : "s"} ahead 🙌</p>}
    </div>
  );
}

/** Pay more than is due, whenever they've got extra: get ahead (payments off) or lower every payment left. */
function PayExtra({ bookingId, upcoming, owed, plan }: { bookingId: string; upcoming: { id: string; amount_pence: number; due_date: string; late: boolean }[]; owed: number; plan: string }) {
  const [open, setOpen] = useState(false);
  const [pounds, setPounds] = useState("");
  const [mode, setMode] = useState<ExtraMode>("ahead");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const unit = plan === "monthly" ? "month" : "week";
  const next = upcoming[0]?.amount_pence ?? 0;
  const amount = Math.round((Number(pounds) || 0) * 100);
  const problem = amount > 0 ? extraProblem(owed, amount) : null;
  const valid = amount > 0 && !problem;
  const preview = valid ? planExtra(upcoming, amount, mode) : null;
  const chips = [next * 2, next * 4, owed].filter((v, i, a) => v > 0 && !extraProblem(owed, v) && a.indexOf(v) === i);

  async function pay() {
    setBusy(true);
    setError(null);
    try {
      const r = await tripApi.payExtra(bookingId, amount, mode);
      if (r.url) window.location.assign(r.url);
      else {
        setError(r.error ?? (r.nothing ? "There's nothing left to pay." : "That didn't work. Try again."));
        setBusy(false);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn't work. Try again.");
      setBusy(false);
    }
  }

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className="mm-btn mm-btn-sm mt-5 w-full bg-mm-lime text-mm-ink">
        Got extra? Pay more →
      </button>
    );
  }
  return (
    <div className="mt-5 border-3 border-mm-ink bg-mm-paper p-4">
      <p className="font-black uppercase">Pay extra</p>
      <p className="mt-1 text-sm font-medium">Put in whatever you like, whenever you like. Your card's saved, so it takes a second.</p>
      <label className="mt-3 flex items-center border-3 border-mm-ink bg-white px-3">
        <span className="mm-display text-2xl">£</span>
        <input inputMode="decimal" className="w-full bg-transparent px-2 py-2 text-xl font-bold outline-none" placeholder={(next * 2 / 100).toFixed(2)} value={pounds} onChange={(e) => setPounds(e.target.value.replace(/[^0-9.]/g, ""))} aria-label="Extra amount in pounds" />
      </label>
      <div className="mt-2 flex flex-wrap gap-2">
        {chips.map((c) => (
          <button key={c} type="button" onClick={() => setPounds((c / 100).toFixed(2))} className="border-3 border-mm-ink bg-mm-bone px-3 py-1 text-sm font-bold">
            {c === owed ? `Pay it all off · ${gbp(c, { exact: true })}` : gbp(c, { exact: true })}
          </button>
        ))}
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        {([["ahead", "Get ahead", `Take ${unit}s off paying`], ["lower", "Lower my payments", `Pay less each ${unit}`]] as const).map(([k, t, sub]) => (
          <button key={k} type="button" onClick={() => setMode(k)} aria-pressed={mode === k} className={`border-3 border-mm-ink p-3 text-left ${mode === k ? "bg-mm-lime" : "bg-white"}`}>
            <span className="block font-black uppercase leading-tight">{t}</span>
            <span className="block text-sm font-medium">{sub}</span>
          </button>
        ))}
      </div>
      {problem && <p className="mt-3 text-sm font-bold text-mm-orange">{problem}</p>}
      {preview && (
        <p className="mt-3 border-3 border-mm-ink bg-mm-bone p-3 font-semibold">
          {preview.owedAfter === 0
            ? "That pays off your whole trip. Nothing more to pay, ever."
            : mode === "ahead"
              ? preview.covered > 0
                ? `Covers your next ${preview.covered} payment${preview.covered === 1 ? "" : "s"}. Your next one is ${gbp(preview.nextDue!.amount_pence, { exact: true })} on ${shortDate(new Date(preview.nextDue!.due_date))}.`
                : `Your next payment drops to ${gbp(preview.nextDue!.amount_pence, { exact: true })}.`
              : `Every payment left drops from ${gbp(preview.usualBefore, { exact: true })} to ${gbp(preview.usualAfter, { exact: true })} a ${unit}.`}
        </p>
      )}
      {error && <p className="mt-3 text-sm font-bold text-mm-orange">{error}</p>}
      <div className="mt-4 flex gap-2">
        <button type="button" onClick={pay} disabled={!valid || busy} className="mm-btn mm-btn-sm flex-1 bg-mm-ink text-mm-bone disabled:opacity-50">
          {busy ? "One sec…" : valid ? `Pay ${gbp(amount, { exact: true })} →` : "Pay →"}
        </button>
        <button type="button" onClick={() => setOpen(false)} className="mm-btn mm-btn-sm bg-white text-mm-ink">Cancel</button>
      </div>
    </div>
  );
}
