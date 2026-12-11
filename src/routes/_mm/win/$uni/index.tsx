import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { Footer, Header, Skel } from "@/components/mm/Chrome";
import { HeroPhoto, PrizeDuo, StackEntries, Ticker, TripCarousel, UnlockMeter } from "@/components/mm/Giveaway";
import { CameraRoll, ChristmasHero } from "@/components/mm/GoodTimes";
import { studentApi } from "@/lib/student/api";
import { firstTouch, myToken, rememberMe, rememberTouch } from "@/lib/student/local";
import { christmasTrip, creatorFor, entryValue, referralValue } from "@/lib/student/shared";

type Search = { r?: string | undefined; src?: string | undefined };

/** The giveaway sign-up. Ambassador story links and campus QR codes land here, uni pre-filled. */
export const Route = createFileRoute("/_mm/win/$uni/")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    r: typeof s["r"] === "string" ? s["r"] : undefined,
    src: typeof s["src"] === "string" ? s["src"] : undefined,
  }),
  // A creator's link (Amber's) shouldn't preview as a uni giveaway in WhatsApp or Instagram. At Christmas, every link
  // previews as the Christmas Trip Giveaway.
  head: ({ params }) => {
    const creator = creatorFor(params.uni);
    const xmas = christmasTrip();
    if (xmas)
      return {
        meta: [
          { property: "og:title", content: creator ? `${creator.name} × Mad Monkey: win a whole holiday for Christmas 🎁` : "Win a whole holiday for Christmas 🎁" },
          { property: "og:description", content: `Free to enter. Any Mad Monkey trip you like, drawn on ${xmas.drawn}.` },
        ],
      };
    if (!creator) return {};
    return {
      meta: [
        { name: "description", content: `Enter ${creator.name}'s Mad Monkey giveaway. Bring your mates, get more entries.` },
        { property: "og:title", content: `${creator.name} × Mad Monkey: win a free trip to SE Asia` },
        { property: "og:description", content: "Free to enter. 7 free nights every month, a free trip 3 times a year." },
      ],
    };
  },
  component: GiveawaySignup,
});

function GiveawaySignup() {
  const { uni: slug } = Route.useParams();
  const { r, src } = Route.useSearch();
  // The mate's link and the poster are remembered for 30 days, first touch wins. Read once in the browser.
  const [touch, setTouch] = useState<{ ref: string | null; src: string | null; me: string | null } | null>(null);
  useEffect(() => {
    rememberTouch(r, src);
    setTouch({ ...firstTouch(), me: myToken() });
  }, [r, src]);
  const ref = r ?? touch?.ref ?? null;

  const uniQ = useQuery({ queryKey: ["mm-uni", slug, ref, touch?.me], queryFn: () => studentApi.uni(slug, ref, touch?.me ?? null), enabled: touch !== null });
  const data = uniQ.data;

  if (data && !data.uni) return <NotLive />;
  // A creator's own giveaway (Amber's) goes by their name, is open to anyone 18+, and nothing calls it a uni.
  const creator = data?.uni?.creator ?? null;
  const name = creator ?? data?.uni?.short;
  // Its first week open, every entry counts double (dates.ts doubleWeek).
  const opened = data?.uni?.opened ?? null;
  const week = data?.uni?.doubleWeek ?? null;
  // From Drop Day (3 Dec) to the end of Christmas Eve, the free-trip draw is the Christmas Trip Giveaway, drawn on Christmas Day.
  const xmas = christmasTrip();

  const notes = (
    <>
      {data?.referrer && !data.alreadyIn && <p className="mm-bubble mt-2 bg-mm-lime text-sm">{data.referrer.name} sent you. Get in and they get +{referralValue(undefined, opened)}.</p>}
      {data?.alreadyIn && (
        <p className="mt-2">
          <Link to="/win/$uni/me" params={{ uni: slug }} search={{}} className="mm-bubble bg-mm-cyan text-sm">You&apos;re already in. See my entries →</Link>
        </p>
      )}
    </>
  );

  return (
    <main className="overflow-x-clip">
      {/* At Christmas (Ewan, 11 Dec 2026: "more footage and photographical evidence of people having a good time"): real
          people on Mad Monkey trips, full screen, then the hook. */}
      {xmas ? (
        <>
          <ChristmasHero
            header={<Header eyebrow={name ? `${name} × Mad Monkey` : <Skel w="9rem" />} />}
            notes={notes}
            sleeps={xmas.sleeps}
            drawn={xmas.drawn}
            line={
              <>
                {creator ? `${creator}'s crew:` : name ? `${name}:` : <Skel w="6rem" />} any Mad Monkey trip you like. Free to enter, and 7 free nights every month too.
              </>
            }
          />
          <section className="mm-rays py-8">
            <div className="mx-auto max-w-md space-y-3 px-4">
              {!data?.alreadyIn && <p className="mm-bubble bg-mm-cyan text-sm">Entered before? You&apos;re already in. Nothing to do.</p>}
              {week && <p className="mm-bubble bg-mm-pink text-sm">Double week 🔥 Every entry counts double until {week.label}.</p>}
              <p className="mm-bubble bg-mm-bone text-sm">{xmas.refund}</p>
            </div>
          </section>
        </>
      ) : (
      <section className="mm-rays pb-14">
        <div className="mx-auto max-w-md px-4">
          <Header eyebrow={name ? `${name} × Mad Monkey` : <Skel w="9rem" />} />
          {notes}
          <div className="mt-12">
            <HeroPhoto creator={!!creator} />
          </div>
          {week && (
            <p className="mm-bubble mt-10 bg-mm-pink text-sm">Double week 🔥 Every entry counts double until {week.label}.</p>
          )}
          <h1 className="mm-display mm-hero mt-12">
            Want to win a <span className="mm-mark">free trip</span> to SE Asia?
          </h1>
          <p className="mt-5 text-lg font-medium leading-snug">
            {creator ? `${creator}'s crew, swap the sofa for a beach.` : name ? `${name}, swap the library for a beach.` : <Skel w="14rem" />} {creator ? "A free trip 3 times a year" : "A free trip every term"}, 7 free nights every month.
          </p>
          {data?.unlock && name && (
            <div className="mt-8">
              <UnlockMeter unlock={data.unlock} name={name} creator={!!creator} />
            </div>
          )}
        </div>
      </section>
      )}

      {/* The form comes straight after the hook: no extra button to tap. */}
      <section id="enter" className="mm-on-bone scroll-mt-4 py-14">
        <div className="mx-auto max-w-md px-4">
          <div className="flex items-end justify-between gap-3">
            <h2 className="mm-display text-[2.6rem]">Get in.</h2>
            <span className="mm-bubble mb-2 shrink-0 bg-mm-pink text-sm">free, no catch</span>
          </div>
          <p className="mt-2 font-medium">Your first name, your WhatsApp and your email. {creator ? "18+, one entry per person." : name ? `For ${name} students, one entry per person.` : "One entry per person."}</p>
          {name && !creator && (
            <p className="mt-1 text-sm font-semibold">
              Not at {name}?{" "}
              <Link to="/win" search={{}} className="underline underline-offset-2">Pick your uni</Link>
            </p>
          )}
          <SignupForm slug={slug} refCode={ref} src={src ?? touch?.src ?? null} ready={!!data?.uni} opened={opened} creator={creator} />
        </div>
      </section>

      <Ticker
        items={
          xmas
            ? [xmas.hook, `Drawn ${xmas.drawnShort}`, ...(name ? [`${name} × Mad Monkey`] : []), "Any trip you like", "Free to enter", "Entered before? You're in"]
            : [...(name ? [`${name} × Mad Monkey`] : []), "7 free nights every month", creator ? "A free trip 3 times a year" : "A free trip every term", "Free to enter", "All in"]
        }
      />

      <section className="mm-on-bone mm-dots pt-16 pb-14">
        <div className="mx-auto max-w-md px-4">
          <PrizeDuo creator={!!creator} />
        </div>
      </section>
      <section className="py-14">
        <div className="mx-auto max-w-md px-4">
          {xmas ? <CameraRoll title="This could be you." sub="Real Mad Monkey trips. Real crews. Win any trip you like." /> : <TripCarousel />}
        </div>
      </section>
      <section className="mm-rays py-14">
        <div className="mx-auto max-w-md px-4">
          <StackEntries opened={opened} />
          {xmas && data?.unlock && name && (
            <div className="mt-10">
              <UnlockMeter unlock={data.unlock} name={name} creator={!!creator} />
            </div>
          )}
        </div>
      </section>
      <div className="mx-auto max-w-md px-4">
        <Footer creator={!!creator} />
      </div>
    </main>
  );
}

/** First name, WhatsApp and email, plus an optional Instagram and a follow tick that's +1 straight away. */
function SignupForm({ slug, refCode, src, ready, opened, creator }: { slug: string; refCode: string | null; src: string | null; ready: boolean; opened: string | null; creator: string | null }) {
  const navigate = useNavigate();
  const [firstName, setFirstName] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  const [instagram, setInstagram] = useState("");
  const [follows, setFollows] = useState(false);
  const [state, setState] = useState<{ error?: string; field?: "first_name" | "contact" | "whatsapp" | "email" | "instagram"; notice?: string }>({});
  const [pending, setPending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setPending(true);
    setState({});
    try {
      const result = await studentApi.enter({ slug, first_name: firstName, whatsapp, email, instagram, ref: refCode, src, token: myToken(), follows });
      if (result.ok && result.token) {
        rememberMe(result.token);
        await navigate({ to: "/win/$uni/me", params: { uni: result.slug }, search: {} });
        return;
      }
      // On the list already from a trip booking made on another phone: they're in, the link stays private.
      if (result.ok) setState({ notice: "You're in! Your link is on the phone you booked the trip on, and we'll send it to you too." });
      else if ("already" in result)
        setState({
          notice: christmasTrip()
            ? "You're already in the Christmas Trip Giveaway, nothing more to do! Your link is on the phone you entered on, and we'll send it to you too."
            : "You're already in! Your link is on the phone you entered on, and we'll send it to you too.",
        });
      else setState({ error: result.error, ...(result.field ? { field: result.field } : {}) });
    } catch (err) {
      setState({ error: err instanceof Error ? err.message : "That didn't go through. Try again." });
    }
    setPending(false);
  };

  return (
    <form onSubmit={submit} noValidate className="mt-6 space-y-4">
      <label className="block">
        <span className="mm-eyebrow">Your first name</span>
        <input
          name="first_name"
          autoComplete="given-name"
          autoCapitalize="words"
          placeholder="Jack"
          value={firstName}
          onChange={(e) => setFirstName(e.target.value)}
          aria-invalid={state.field === "first_name"}
          className="mm-field mt-1.5 text-xl font-bold"
        />
      </label>
      <label className="block">
        <span className="mm-eyebrow">Your WhatsApp</span>
        <input
          name="whatsapp"
          type="tel"
          autoComplete="tel"
          placeholder="07700 900123"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          aria-invalid={state.field === "whatsapp"}
          className="mm-field mt-1.5 text-xl font-bold"
        />
        <span className="mt-1 block text-xs text-mm-ink/70">Not from the UK? Add your country code, like +34.</span>
      </label>
      <label className="block">
        <span className="mm-eyebrow">Your email</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="you@uni.ac.uk"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          aria-invalid={state.field === "email"}
          className="mm-field mt-1.5 text-xl font-bold"
        />
        <span className="mt-1 block text-xs text-mm-ink/70">So we can tell you if you win.</span>
      </label>
      <label className="block">
        <span className="mm-eyebrow">Your Instagram (optional)</span>
        <span className="mt-1.5 flex">
          <span className="grid place-content-center border-3 border-r-0 border-mm-ink bg-mm-paper px-3 font-black">@</span>
          <input
            name="instagram"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="yourhandle"
            value={instagram}
            onChange={(e) => setInstagram(e.target.value)}
            aria-invalid={state.field === "instagram"}
            className="mm-field text-lg font-bold"
          />
        </span>
        <span className="mt-1 block text-xs text-mm-ink/70">You'll need it for the follow and story entries. {creator ? `${creator} can see it.` : "Your uni's ambassador can see it."}</span>
      </label>
      <label className="flex cursor-pointer items-start gap-3 font-medium">
        <input type="checkbox" name="follow" className="mm-check mt-0.5" checked={follows} onChange={(e) => setFollows(e.target.checked)} />
        <span>
          I follow @madmonkeyhostels <span className="font-black">+{entryValue("follow", undefined, opened)} {entryValue("follow", undefined, opened) === 1 ? "entry" : "entries"}</span>
          <span className="block text-xs text-mm-ink/70">We check the winner.</span>
        </span>
      </label>
      {state.error && <p role="alert" className="inline-block bg-mm-orange px-2 py-1 text-sm font-bold text-mm-ink">{state.error}</p>}
      {state.notice && <p role="status" className="border-3 border-mm-ink bg-mm-lime p-3 font-bold text-mm-ink">{state.notice}</p>}

      <button type="submit" disabled={pending || !ready} className="mm-btn mm-btn-lime mt-1 w-full text-lg">
        {pending ? "Entering…" : "Enter →"}
      </button>
      <p className="text-xs font-medium text-mm-ink/70">
        By entering you confirm you&apos;re 18+ and agree to the{" "}
        <Link to="/terms" target="_blank" className="font-bold underline underline-offset-2">T&amp;Cs</Link>, including messages from Mad Monkey on WhatsApp or by email. Opt out any time.
      </p>
    </form>
  );
}

function NotLive() {
  return (
    <main className="mm-rays min-h-dvh pb-16">
      <div className="mx-auto max-w-md px-4">
        <Header />
        <h1 className="mm-display mm-hero mt-10">Not live yet.</h1>
        <p className="mt-4 text-lg font-medium">This uni&apos;s giveaway hasn&apos;t opened. Check the unis that are in.</p>
        <Link to="/win" search={{}} className="mm-btn mm-btn-lime mt-8 w-full text-lg">See the giveaway →</Link>
      </div>
    </main>
  );
}
