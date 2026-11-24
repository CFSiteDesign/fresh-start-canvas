import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent, type InputHTMLAttributes } from "react";

import { Footer, Header, Skel } from "@/components/mm/Chrome";
import { Ticker } from "@/components/mm/Giveaway";
import { Ladder } from "@/components/mm/Ladder";
import { SpotsBoard } from "@/components/mm/SpotsBoard";
import { TripDetails, TripPhoto } from "@/components/mm/TripDetails";
import { includedLine } from "@/lib/parents";
import { tripApi, type TripPageData } from "@/lib/student/api";
import { firstTouch, myToken, rememberMe, rememberTouch } from "@/lib/student/local";
import { DEPOSIT_PENCE, FRIEND_DISCOUNT_PENCE, buildSchedule, creatorFor, daysUntil, gbp, gbpCeil, itineraryFor, longDate, type Plan } from "@/lib/student/shared";

type Search = { r?: string | undefined; t?: string | undefined };

export const Route = createFileRoute("/_mm/trip/$uni/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    r: typeof s["r"] === "string" ? s["r"] : undefined,
    t: typeof s["t"] === "string" ? s["t"] : undefined,
  }),
  // A creator's trip (Amber's) previews as theirs in WhatsApp and Instagram, never as a uni trip.
  head: ({ params }) => {
    const creator = creatorFor(params.uni);
    return {
      meta: creator
        ? [
            { title: `Mad Monkey · ${creator.name}'s trip` },
            { name: "description", content: `Come on ${creator.name}'s Mad Monkey trip to Asia. £50 holds your spot, pay the rest off weekly.` },
            { property: "og:title", content: `Come on ${creator.name}'s trip` },
            { property: "og:description", content: "Limited spots. £50 holds yours, the rest weekly." },
          ]
        : [
            { title: "Mad Monkey · Uni trip" },
            { name: "description", content: "Your uni's end-of-year trip to Asia. £50 holds your spot, pay the rest off weekly." },
            { property: "og:title", content: "The end-of-year uni trip" },
            { property: "og:description", content: "Limited spots. £50 holds yours, the rest weekly." },
          ],
    };
  },
  component: TripPage,
});

function TripPage() {
  const { uni: slug } = Route.useParams();
  const { r, t } = Route.useSearch();
  const navigate = useNavigate();
  // Who they are on this device, and the mate's link they first came in on. Read once in the browser.
  // A private link from one of our emails (?t=) remembers who they are, then drops out of the address bar.
  const [who, setWho] = useState<{ token: string | null; ref: string | null } | null>(null);
  useEffect(() => {
    if (t) {
      rememberMe(t);
      void navigate({ to: "/trip/$uni", params: { uni: slug }, search: r ? { r } : {}, replace: true });
    }
    rememberTouch(r, undefined);
    setWho({ token: t ?? myToken(), ref: r ?? firstTouch().ref });
  }, [r, t, slug, navigate]);

  const pageQ = useQuery({ queryKey: ["mm-trip", slug, who], queryFn: () => tripApi.page(slug, who!.token, who!.ref), enabled: who !== null });
  const data = pageQ.data;

  // Already booked on this device: straight to their booking.
  useEffect(() => {
    if (data?.booked) void navigate({ to: "/trip/$uni/booked", params: { uni: slug }, search: { b: data.booked }, replace: true });
  }, [data, slug, navigate]);

  if (data && !data.trip) return <NotLive />;
  if (!data || data.booked || !data.trip || !data.weekly || !data.spots) return <TripSkeleton failed={pageQ.isError} retry={() => pageQ.refetch()} />;

  const trip = data.trip;
  const weekly = data.weekly;
  const it = itineraryFor({ destination: trip.destination, itinerary_key: trip.itinerary_key });
  const activities = it ? it.days.reduce((n, d) => n + (d.included?.length ?? 0), 0) : 0;
  const departs = new Date(`${trip.departs}T00:00:00Z`);
  const toGo = daysUntil(departs);
  const perDay = gbpCeil(trip.price_pence / trip.days);
  // A creator's trip (Amber's) goes by their name, and nothing calls it a uni trip.
  const name = trip.creator ?? trip.short;

  return (
    <main className="overflow-x-clip">
      {/* Hero: the place, the price per week, and how many spots are left. */}
      <section className="mm-rays pb-16">
        <div className="mx-auto max-w-md px-4">
          <Header eyebrow={trip.creator ? `${trip.creator} × Mad Monkey` : `${name} uni trip`} />
          <p className="mm-eyebrow mt-4 text-mm-lime">
            {trip.days} days · departs {longDate(departs)} · {toGo} days to go
          </p>
          <h1 className="mm-display mm-hero mt-3">
            {trip.destination}, from <span className="mm-mark">{weekly.hook}</span>.
          </h1>
          <p className="mt-4 text-lg font-semibold">{trip.route.join(" → ")}</p>
          <p className="mt-3 font-medium text-mm-bone/80">
            {activities > 0 && <>{activities} parties and activities, </>}every bed and every transfer in. {gbp(DEPOSIT_PENCE)} holds your spot.
          </p>
          {it && (
            <div className="mt-14">
              <TripPhoto src={it.hero.src} alt={it.hero.alt} caption={`${name} does ${trip.destination}`} badge={it.badge} />
            </div>
          )}
          <div className="mt-12">
            <SpotsBoard spots={data.spots} eyebrow={`${name}'s ${trip.destination} trip`} recent={data.recent ?? 0} />
            <p className="mt-2 text-sm text-mm-bone/70">A spot&apos;s gone the moment a deposit clears.</p>
          </div>
          <a href="#book" className="mm-btn mm-btn-lime mt-8 w-full text-lg">
            Lock in my spot · {gbp(DEPOSIT_PENCE)} →
          </a>
        </div>
      </section>

      {/* Party first, then the price: both scroll past every few seconds. */}
      <Ticker items={[...(it ? it.highlights.map((h) => h.name) : [trip.destination]), `${trip.days} days`, `From ${weekly.hook}`, `${gbp(DEPOSIT_PENCE)} holds your spot`, "Zero planning"]} />

      <section className="mm-on-bone mm-dots pt-16 pb-14">
        <div className="mx-auto max-w-md px-4">
          {it ? (
            <TripDetails it={it} days={trip.days} places={trip.route.length} />
          ) : (
            <div>
              <h2 className="mm-display text-[2.6rem]">What you&apos;re paying for.</h2>
              <p className="mt-3 text-lg font-medium">The full day-by-day plan drops as soon as {name}&apos;s trip is locked in.</p>
            </div>
          )}
        </div>
      </section>

      {/* What travellers say, then the parents: the two things that turn a "maybe" into a booking. */}
      <section className="mm-rays py-14">
        <div className="mx-auto max-w-md px-4">
          <p className="mm-eyebrow text-mm-lime">4.9/5 from 53,000+ travellers</p>
          <h2 className="mm-display mt-2 text-[2.6rem]">Don&apos;t take our word for it.</h2>
          <div className="mt-6 space-y-4">
            {QUOTES.map((q) => (
              <figure key={q.who} className="mm-card p-5">
                <blockquote className="text-lg font-semibold leading-snug">&ldquo;{q.text}&rdquo;</blockquote>
                <figcaption className="mm-eyebrow mt-3">{q.who}</figcaption>
              </figure>
            ))}
          </div>
          <p className="mt-3 text-xs text-mm-bone/60">Travellers on Mad Monkey trips, in their own words.</p>

          <div className="mt-10 border-3 border-mm-bone p-5">
            <h3 className="mm-display text-3xl">Need to ask your parents?</h3>
            <p className="mt-2 font-medium">Send them the facts: what&apos;s included, who looks after you out there, and how it&apos;s paid.</p>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(parentText({ name, creator: trip.creator, days: trip.days, destination: trip.destination, departs, included: it?.included ?? [], weekly: weekly.hook, paidBy: new Date(trip.finalDate), url: typeof window === "undefined" ? "" : `${window.location.origin}/trip/${slug}` }))}`}
              target="_blank"
              rel="noreferrer"
              className="mm-btn mm-btn-lime mt-5 w-full"
            >
              Send it to my parents →
            </a>
          </div>
        </div>
      </section>

      {/* Booking: the price, then the plan picker. */}
      <section id="book" className="scroll-mt-4 py-14">
        <div className="mx-auto max-w-md px-4">
          <h2 className="mm-display text-[2.6rem]">Lock it in.</h2>
          <span className="mm-bubble mt-3 bg-mm-lime text-sm">{gbp(DEPOSIT_PENCE)} today, the rest whenever</span>
          {/* Lead with the two numbers they actually pay. The total sits underneath. */}
          <div className="mt-8">
            {!trip.flights_included && (
              <p className="border-3 border-b-0 border-mm-bone bg-mm-orange px-4 py-3 text-mm-ink">
                <span className="font-black uppercase">Flights not included.</span> <span className="font-semibold">Everything on the ground is.</span>
              </p>
            )}
            <div className="border-3 border-mm-bone">
              <div className="grid grid-cols-2">
                <div className="border-r-3 border-mm-bone p-4">
                  <p className="mm-eyebrow text-mm-lime">Today</p>
                  <p className="mm-display mt-1 text-5xl">{gbp(DEPOSIT_PENCE)}</p>
                  <p className="mt-1 text-sm font-medium">holds your spot</p>
                </div>
                <div className="p-4">
                  <p className="mm-eyebrow text-mm-lime">Then</p>
                  <p className="mm-display mt-1 text-5xl">{weekly.label}</p>
                  <p className="mt-1 text-sm font-medium">a week · {weekly.weeks} payments</p>
                </div>
              </div>
              <p className="border-t-3 border-mm-bone px-4 py-3 text-sm font-medium text-mm-bone/70">
                <b className="text-mm-bone">{gbp(trip.price_pence)} all in</b>: that&apos;s {perDay} a day for your bed, every transfer and every activity on the plan. Nothing extra to pay out there.
              </p>
            </div>
          </div>

          <section className="mm-card mt-10 p-5">
            {data.spots.remaining === 0 ? (
              <div>
                <p className="mm-display text-4xl">Full.</p>
                <p className="mt-2 font-semibold">Every spot&apos;s taken. Ask your ambassador if more are coming.</p>
              </div>
            ) : (
              <BookingForm slug={slug} data={data} token={who?.token ?? null} refCode={who?.ref ?? null} />
            )}
          </section>
        </div>
      </section>

      <section className="mm-rays py-14">
        <div className="mx-auto max-w-md px-4">
          <h2 className="mm-display text-[2.6rem]">Bring your mates.</h2>
          <p className="mt-2 mb-6 font-medium">Every mate who books on your link gets {gbp(FRIEND_DISCOUNT_PENCE)} off. You climb the ladder.</p>
          <Ladder mates={data.myMates ?? 0} showProgress={!!data.me} at={trip.creator ? `on ${trip.creator}'s trip` : `at ${name}`} leader={data.leader ?? null} />
          <p className="mt-10 text-xs leading-relaxed text-mm-bone/70">
            Discounts come off your balance, never the {gbp(DEPOSIT_PENCE)} deposit. They&apos;re provisional until {longDate(new Date(trip.finalDate))}, when we recount against bookings that are confirmed and not refunded. One discount scheme per booking.{" "}
            <Link to="/terms" className="underline underline-offset-2">Booking terms</Link>.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-md px-4">
        <Footer creator={!!trip.creator} />
      </div>
    </main>
  );
}

/** Mad Monkey travellers, word for word, with name and age only (the ALL IN trip data, trips.testimonials). */
const QUOTES = [
  { text: "I met 15 amazing girls who will be friends for life. There is no going back once you do a monkey trip — also every hostel had this crazy view!", who: "Mia, 24" },
  { text: "Booked the Vietnam tour solo and was so nervous, but I'd met half the group within an hour. If you're thinking of doing it solo — just book it. 10/10.", who: "Sofia, 23" },
  { text: "I had an amazing experience on the Ha Giang Loop group tour. My driver was incredibly kind and professional. I felt safe every second.", who: "Aston, 25" },
] as const;

/** The trip for a parent, as the student: what's organised and how it's paid, only what this page says. */
function parentText(p: { name: string; creator: string | null; days: number; destination: string; departs: Date; included: string[]; weekly: string; paidBy: Date; url: string }) {
  const whose = p.creator ? `a Mad Monkey trip with ${p.creator}` : `${p.name}'s end-of-year trip with Mad Monkey`;
  const included = includedLine(p.included);
  return `Hi! I'd love to go on ${whose}: ${p.days} days in ${p.destination} from ${longDate(p.departs)}.${included ? ` ${included}` : ""} ${gbp(DEPOSIT_PENCE)} holds my place and the rest is ${p.weekly}, all paid off by ${longDate(p.paidBy)}. Everything's here: ${p.url}`;
}

const fmt = (d: Date) => d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/London" });

/** The plan picker and the gaps we still need. Anything we already hold is never asked twice. */
function BookingForm({ slug, data, token, refCode }: { slug: string; data: TripPageData; token: string | null; refCode: string | null }) {
  const navigate = useNavigate();
  const trip = data.trip!;
  const [plan, setPlan] = useState<Plan>("weekly");
  const [values, setValues] = useState({ name: "", email: "", whatsapp: "" });
  const [state, setState] = useState<{ error?: string; fieldErrors?: Partial<Record<"name" | "email" | "whatsapp", string>> }>({});
  const [pending, setPending] = useState(false);

  const today = new Date(data.today ?? Date.now());
  const finalDate = new Date(trip.finalDate);
  const friendDiscount = data.friendDiscountPence ?? 0;
  const balance = trip.price_pence - DEPOSIT_PENCE - friendDiscount;
  const missing = data.me?.missing ?? { name: true, email: true, whatsapp: true };
  // WhatsApp alone never triggers the sub-form: we only stop for a name or an email.
  const needsDetails = missing.name || missing.email;

  const options = (["weekly", "monthly", "full"] as const).map((pl) => {
    const s = buildSchedule(balance, pl, today, finalDate);
    const each = Math.max(...s.map((x) => x.amountPence));
    if (pl === "full") return { plan: pl, label: "Pay in full", detail: gbp(trip.price_pence - friendDiscount), sub: "today, done" };
    return { plan: pl, label: pl === "weekly" ? "Weekly" : "Monthly", detail: gbp(each, { exact: true }), sub: `${pl === "weekly" ? "a week" : "a month"} · ${s.length} payments from ${fmt(s[0]!.dueDate)}` };
  });
  const todayCharge = plan === "full" ? trip.price_pence - friendDiscount : DEPOSIT_PENCE;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setPending(true);
    setState({});
    try {
      const r = await tripApi.book({ slug, token, plan, ...values, ref: refCode });
      if (r.ok) {
        rememberMe(r.token);
        if ("booked" in r) await navigate({ to: "/trip/$uni/booked", params: { uni: r.slug }, search: { b: r.booked } });
        else await navigate({ to: "/trip/$uni/checkout", params: { uni: r.slug }, search: { b: r.bookingId } });
        return;
      }
      setState({ ...(r.error ? { error: r.error } : {}), ...(r.fieldErrors ? { fieldErrors: r.fieldErrors } : {}) });
    } catch (err) {
      setState({ error: err instanceof Error ? err.message : "That didn't go through. Try again." });
    }
    setPending(false);
  };

  const set = (k: keyof typeof values) => (e: { target: { value: string } }) => setValues({ ...values, [k]: e.target.value });

  return (
    <div>
      {friendDiscount > 0 && (
        <p className="mb-4 bg-mm-ink px-3 py-2 font-bold text-mm-lime">
          {data.friend?.name ? `${data.friend.name}'s` : "Your mate's"} link saved you {gbp(friendDiscount)}.
        </p>
      )}

      <fieldset>
        <legend className="mm-eyebrow">How do you want to pay it off?</legend>
        <div className="mt-2 space-y-2.5">
          {options.map((o) => (
            <label key={o.plan} className={`flex cursor-pointer items-center gap-3 border-3 border-mm-ink p-3 has-focus-visible:outline-3 has-focus-visible:outline-mm-orange ${plan === o.plan ? "bg-mm-ink text-mm-bone" : "bg-mm-paper"}`}>
              <input type="radio" name="planPick" value={o.plan} checked={plan === o.plan} onChange={() => setPlan(o.plan)} className="sr-only" />
              <span className="flex-1">
                <span className="block font-black uppercase">{o.label}</span>
                <span className="text-sm font-medium opacity-80">{o.sub}</span>
              </span>
              <span className={`mm-display text-2xl ${plan === o.plan ? "text-mm-lime" : ""}`}>{o.detail}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <p className="mt-4 text-sm font-medium">
        Same finish line whichever you pick: balance cleared by <b>{longDate(finalDate)}</b>.
      </p>

      <form onSubmit={submit} noValidate>
        {needsDetails && (
          <div className="mt-6 space-y-4 border-t-3 border-mm-ink pt-5">
            {missing.name && <Field name="name" value={values.name} onChange={set("name")} label="Full name" autoComplete="name" placeholder="As on your passport" error={state.fieldErrors?.name} />}
            {missing.email && <Field name="email" value={values.email} onChange={set("email")} label="Email" hint="Your ticket goes here" type="email" inputMode="email" autoComplete="email" error={state.fieldErrors?.email} />}
            {missing.whatsapp && <Field name="whatsapp" value={values.whatsapp} onChange={set("whatsapp")} label="WhatsApp" hint="For the trip group chat. Not a UK number? Add your country code, like +34." type="tel" inputMode="tel" autoComplete="tel" placeholder="07700 900123" error={state.fieldErrors?.whatsapp} />}
          </div>
        )}
        {state.error && <p role="alert" className="mt-4 border-3 border-mm-orange bg-mm-paper p-3 font-semibold text-mm-ink">{state.error}</p>}
        <button type="submit" disabled={pending} className="mm-btn mm-btn-lime mt-5 w-full text-lg">
          {pending ? "One sec…" : `Pay ${gbp(todayCharge)} ${plan === "full" ? "now" : "deposit"} →`}
        </button>
        {needsDetails ? (
          <p className="mt-3 text-sm font-medium">
            By paying you confirm you&apos;re 18 or over and accept the{" "}
            <Link to="/terms" target="_blank" className="font-bold underline underline-offset-2">booking terms</Link>.
          </p>
        ) : (
          <p className="mt-3 text-center text-sm font-medium">Booking as {data.me?.bookerName}</p>
        )}
      </form>
    </div>
  );
}

function Field({ name, label, hint, error, ...rest }: { name: string; label: string; hint?: string; error?: string | undefined } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mm-eyebrow">{label}</span>
      {hint && <span className="ml-2 text-xs font-semibold opacity-60">{hint}</span>}
      <input name={name} className="mm-field mt-1.5" aria-invalid={!!error} {...rest} />
      {error && <span className="mt-1 block text-sm font-semibold text-mm-orange">{error}</span>}
    </label>
  );
}

function NotLive() {
  return (
    <main className="mm-rays min-h-dvh pb-16">
      <div className="mx-auto max-w-md px-4">
        <Header />
        <h1 className="mm-display mm-hero mt-10">Not open yet.</h1>
        <p className="mt-4 text-lg font-medium">This uni&apos;s trip isn&apos;t taking bookings yet. See the trips that are.</p>
        <Link to="/trip" search={{}} className="mm-btn mm-btn-lime mt-8 w-full text-lg">See the trips →</Link>
      </div>
    </main>
  );
}

/** The page's shape while it loads: eyebrow, headline, route, photo, board. */
function TripSkeleton({ failed, retry }: { failed: boolean; retry: () => void }) {
  return (
    <main className="mm-rays min-h-dvh pb-16">
      <div className="mx-auto max-w-md px-4" aria-busy>
        <Header eyebrow={<Skel w="8rem" />} />
        {failed ? (
          <p className="mt-6 border-3 border-mm-orange p-3 font-semibold text-mm-orange">
            Couldn&apos;t load the trip.{" "}
            <button type="button" className="underline underline-offset-2" onClick={retry}>Try again</button>
          </p>
        ) : (
          <>
            <div className="mt-4"><Skel w="70%" /></div>
            <div className="mm-display mm-hero mt-4 space-y-2">
              <Skel w="90%" className="h-[0.9em]" />
              <Skel w="60%" className="h-[0.9em]" />
            </div>
            <div className="mt-5"><Skel w="80%" /></div>
            <div className="mm-skeleton mx-auto mt-14 aspect-[4/3] w-[88%]" />
            <div className="mm-skeleton mt-12 h-64" />
          </>
        )}
      </div>
    </main>
  );
}
