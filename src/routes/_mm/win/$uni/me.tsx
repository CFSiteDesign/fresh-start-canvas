import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";

import { Footer, Header, Skel } from "@/components/mm/Chrome";
import { UnlockMeter } from "@/components/mm/Giveaway";
import { ChristmasIn } from "@/components/mm/GoodTimes";
import { QrCode } from "@/components/mm/QrCode";
import { ShareTools } from "@/components/mm/ShareTools";
import { SpotsBoard } from "@/components/mm/SpotsBoard";
import { studentApi, type MeData } from "@/lib/student/api";
import { myToken, rememberMe } from "@/lib/student/local";
import { christmasTrip, entryValue, inLaunchWeek, monthlyPrize, referralValue, type Tally } from "@/lib/student/shared";

/** "launch week" or "double week" while every entry counts double, else null. */
const doubling = (opened: string | null) => (inLaunchWeek() ? "launch week" : entryValue("entered", undefined, opened) > 1 ? "double week" : null);

type Search = { t?: string | undefined };

/** Someone's own page: their entries, their share link, the top ten. Opened from this device or their private link (?t=). */
export const Route = createFileRoute("/_mm/win/$uni/me")({
  validateSearch: (s: Record<string, unknown>): Search => ({ t: typeof s["t"] === "string" ? s["t"] : undefined }),
  head: () => ({ meta: [{ title: "Mad Monkey · My entries" }, { name: "robots", content: "noindex" }] }),
  component: MyEntries,
});

function MyEntries() {
  const { uni: slug } = Route.useParams();
  const { t } = Route.useSearch();
  const navigate = useNavigate();
  const [token, setToken] = useState<string | null | undefined>(undefined);

  // A private link remembers who you are on this device, then drops out of the address bar.
  useEffect(() => {
    if (t) {
      rememberMe(t);
      setToken(t);
      void navigate({ to: "/win/$uni/me", params: { uni: slug }, search: {}, replace: true });
      return;
    }
    const mine = myToken();
    if (mine) setToken(mine);
    else void navigate({ to: "/win/$uni", params: { uni: slug }, search: {}, hash: "enter", replace: true });
  }, [t, slug, navigate]);

  const meQ = useQuery({ queryKey: ["mm-me", token], queryFn: () => studentApi.me(token!), enabled: !!token });
  const data = meQ.data;

  useEffect(() => {
    if (!data) return;
    if (!data.me) void navigate({ to: "/win/$uni", params: { uni: slug }, search: {}, hash: "enter", replace: true });
    else if (data.uniSlug && data.uniSlug !== slug) void navigate({ to: "/win/$uni/me", params: { uni: data.uniSlug }, search: {}, replace: true });
  }, [data, slug, navigate]);

  return (
    <main className="mx-auto max-w-md px-4">
      <Header eyebrow={data?.uni ? `${data.uni.creator ?? data.uni.short} × Mad Monkey` : <Skel w="9rem" />} />
      {data?.me && token ? (
        <Entered data={data} token={token} slug={slug} />
      ) : meQ.isError ? (
        <section className="pt-6">
          <p className="border-3 border-mm-orange p-3 font-semibold text-mm-orange">
            Couldn&apos;t load your entries.{" "}
            <button type="button" className="underline underline-offset-2" onClick={() => meQ.refetch()}>Try again</button>
          </p>
        </section>
      ) : (
        <EnteredSkeleton />
      )}
      <Footer creator={!!data?.uni?.creator} />
    </main>
  );
}

function Entered({ data, token, slug }: { data: MeData; token: string; slug: string }) {
  const me = data.me!;
  const t = data.tally!;
  const draws = data.draws!;
  const shareUrl = `${window.location.origin}/win/${slug}?r=${me.shareCode}`;
  // The giveaway's double week (its first week open), when it's on: everything counts double.
  const opened = data.uni?.opened ?? null;
  const dbl = doubling(opened);
  const xmas = christmasTrip();

  return (
    <>
      <p className="mm-eyebrow mt-6 text-mm-lime">You&apos;re in both draws</p>
      <h1 className="mm-display mm-hero mt-2">You&apos;re in{me.firstName ? `, ${me.firstName}` : ""}.</h1>
      {data.uni?.doubleWeek && !inLaunchWeek() && (
        <p className="mm-bubble mt-4 bg-mm-pink text-sm">Double week 🔥 Every entry counts double until {data.uni.doubleWeek.label}.</p>
      )}

      <section className="mt-8 grid grid-cols-2 gap-3">
        <Total label={`${draws.monthName} · ${monthlyPrize().includes("mate") ? "7 free nights for two" : "7 free nights"}`} n={t.month.total} sub={`Drawn ${draws.monthDate}`} />
        {/* A creator's crew (Amber's) aren't students: same draw, no "term". */}
        <Total
          label={xmas ? "Christmas · a whole holiday" : data.uni?.creator ? "Free trip draw" : `${draws.termLabel} · free trip`}
          n={t.term.total}
          sub={`Drawn ${xmas ? xmas.drawn : draws.termDate}`}
          lime
        />
      </section>
      {/* At Christmas, the film of what they could win (Ewan, 11 Dec 2026: "more footage ... of people having a good time"). */}
      {xmas && <ChristmasIn sleeps={xmas.sleeps} drawn={xmas.drawn} mates={referralValue(undefined, opened)} refund={xmas.refund} />}
      <Breakdown t={t} month={draws.monthName} creator={!!data.uni?.creator} />

      {me.instagram ? <StoryCard token={token} instagram={me.instagram} done={!!data.storyThisWeek} opened={opened} /> : <AddInstagram token={token} opened={opened} />}

      {data.unlock && (data.uni?.creator ?? data.uni?.short) && (
        <div className="mt-10">
          <UnlockMeter unlock={data.unlock} name={(data.uni?.creator ?? data.uni?.short)!} creator={!!data.uni?.creator} mine />
        </div>
      )}

      <section className="mm-card mt-10 p-5">
        <p className="mm-eyebrow">Every mate · +{referralValue(undefined, opened)}{dbl ? ` (${dbl}: double)` : ""}</p>
        <h2 className="mm-display mt-2 text-3xl">Get your mates in.</h2>
        <p className="mt-2 mb-5 font-medium">Every mate who enters on your link is {referralValue(undefined, opened)} more entries{dbl ? ` this week (${dbl}: double)` : ""}. It&apos;s got your name on it, so they all count for you. No limit.</p>
        <ShareTools url={shareUrl} message="Want to win a free trip to SE Asia? Just pop your name, WhatsApp and email in, do it on my link:" />
        <div className="mt-2 flex items-center gap-4 border-t-3 border-mm-ink pt-4">
          <QrCode value={shareUrl} size={120} label="QR code for your share link" />
          <p className="text-sm font-semibold">With them in person? Let them scan this.</p>
        </div>
      </section>

      <KeepLink token={token} slug={slug} />

      <section className="mt-12">
        <h2 className="mm-display text-3xl">{data.uni?.creator ? `${data.uni.creator}'s crew` : data.uni?.short} top ten</h2>
        <p className="mt-1 text-sm text-mm-bone/70">{data.uni?.creator ? "Most mates brought in before the next trip draw." : "Most mates brought in this term."}</p>
        {data.board!.length === 0 ? (
          <p className="mt-4 font-medium">Nobody on the board yet. First mate in takes the top spot.</p>
        ) : (
          <ol className="mt-4 border-t-3 border-mm-bone">
            {data.board!.map((r, i) => (
              <li key={`${r.name}-${i}`} className={`flex items-center gap-3 border-b-2 border-mm-bone/25 py-2.5 ${r.isMe ? "bg-mm-lime px-2 text-mm-ink" : ""}`}>
                <span className="mm-display w-7 text-xl">{i + 1}</span>
                <span className="flex-1 font-semibold">
                  {r.name}
                  {r.isMe && " (you)"}
                </span>
                <span className="font-black">{r.mates}</span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <p className="mt-6 text-xs text-mm-bone/70">Monthly prize: {monthlyPrize()}. We check the winner follows @madmonkeyhostels before announcing.</p>

      {/* Quiet cross-sell to the trip site. */}
      {data.teaser && (
        <section className="mt-14">
          <p className="mb-3 font-semibold">Don&apos;t want to leave it to luck? {data.teaser.creator ? `${data.teaser.creator}'s ${data.teaser.destination} trip is open.` : `${data.teaser.short}'s end-of-year trip is open.`}</p>
          <SpotsBoard spots={data.teaser.spots} eyebrow={`${data.teaser.creator ?? data.teaser.short} → ${data.teaser.destination}`} recent={data.teaser.recent} size="sm">
            <Link to="/trip/$uni" params={{ uni: data.teaser.slug }} search={{}} className="mt-3 inline-block font-bold underline underline-offset-4">
              See the trip →
            </Link>
          </SpotsBoard>
        </section>
      )}
    </>
  );
}

/** Optional, after entering: their Instagram for the follow entry and the weekly story entry. */
/** Their page is remembered on this phone only. This private link opens it anywhere: in Safari after entering inside Instagram, or on a new phone. */
function KeepLink({ token, slug }: { token: string; slug: string }) {
  const url = `${window.location.origin}/win/${slug}/me?t=${encodeURIComponent(token)}`;
  const [note, setNote] = useState<string | null>(null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setNote("Copied. Save it in your notes.");
    } catch {
      setNote("Couldn't copy. Press and hold the button, or send it to yourself.");
    }
  };
  return (
    <section className="mt-10 border-3 border-mm-bone/40 p-5">
      <p className="mm-eyebrow">Just for you</p>
      <h2 className="mm-display mt-2 text-2xl">Save your page.</h2>
      <p className="mt-2 text-sm font-medium">
        Your entries are remembered on this phone. This link opens them anywhere: another browser, or a new phone. Keep it to yourself: your mates get the link above.
      </p>
      <div className="mt-4 grid grid-cols-2 gap-3">
        <button type="button" onClick={copy} className="mm-btn mm-btn-sm mm-btn-outline">
          Copy my page
        </button>
        <a href={`https://wa.me/?text=${encodeURIComponent(`My Mad Monkey giveaway page (just for me): ${url}`)}`} target="_blank" rel="noreferrer" className="mm-btn mm-btn-sm mm-btn-outline">
          Send to myself
        </a>
      </div>
      <p aria-live="polite" className={`mt-3 h-5 text-sm font-bold ${note ? "" : "invisible"}`}>{note ?? "·"}</p>
    </section>
  );
}

function AddInstagram({ token, opened }: { token: string; opened: string | null }) {
  const queryClient = useQueryClient();
  const [handle, setHandle] = useState("");
  const [follows, setFollows] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setPending(true);
    setError(null);
    try {
      const r = await studentApi.instagram(token, handle, follows);
      if (r.ok) await queryClient.invalidateQueries({ queryKey: ["mm-me", token] });
      else setError(r.error);
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't go through. Try again.");
    }
    setPending(false);
  };

  return (
    <section className="mt-10 border-3 border-dashed border-mm-lime p-5">
      <p className="mm-eyebrow text-mm-lime">Optional · more entries</p>
      <h2 className="mm-display mt-2 text-3xl">Add your Instagram.</h2>
      <p className="mt-2 font-medium">
        +{entryValue("follow", undefined, opened)} if you follow @madmonkeyhostels, and +{entryValue("story", undefined, opened)} every week you share our post to your story.
      </p>
      <form onSubmit={submit} className="mt-4">
        <span className="flex">
          <span className="grid place-content-center border-3 border-r-0 border-mm-bone px-3 font-black">@</span>
          <input
            name="instagram"
            className="mm-field"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            placeholder="yourhandle"
            aria-label="Instagram handle"
            aria-invalid={!!error}
            value={handle}
            onChange={(e) => setHandle(e.target.value)}
          />
        </span>
        <label className="mt-3 flex cursor-pointer items-start gap-3 font-medium">
          <input type="checkbox" name="follow" className="mm-check mt-0.5" checked={follows} onChange={(e) => setFollows(e.target.checked)} />
          <span>
            I follow @madmonkeyhostels <span className="text-xs text-mm-bone/70">(we check the winner)</span>
          </span>
        </label>
        {error && <p role="alert" className="mt-3 inline-block bg-mm-orange px-2 py-1 text-sm font-bold text-mm-ink">{error}</p>}
        <button disabled={pending} className="mm-btn mm-btn-lime mm-btn-sm mt-4 w-full">{pending ? "Adding…" : "Add it →"}</button>
      </form>
    </section>
  );
}

/** Once a week. With no Instagram API they tell us; we check the winner's stories before announcing. */
function StoryCard({ token, instagram, done, opened }: { token: string; instagram: string; done: boolean; opened: string | null }) {
  const queryClient = useQueryClient();
  const [flash, setFlash] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const claim = async () => {
    setPending(true);
    try {
      const r = await studentApi.story(token);
      if (r.ok) {
        setFlash(r.result === "added" ? `Nice one. +${entryValue("story", undefined, opened)} entries.` : null);
        await queryClient.invalidateQueries({ queryKey: ["mm-me", token] });
      } else setFlash(r.error);
    } catch (err) {
      setFlash(err instanceof Error ? err.message : "That didn't go through. Try again.");
    }
    setPending(false);
  };

  return (
    <section className="mm-card mt-10 p-5">
      <p className="mm-eyebrow">Every week · +{entryValue("story", undefined, opened)}</p>
      <h2 className="mm-display mt-2 text-3xl">Share the post to your story.</h2>
      <p className="mt-2 font-medium">
        Share your ambassador&apos;s post of the week to your story and tag <b>@madmonkeyhostels</b>, then tap the button. We check the winner&apos;s stories before announcing.
      </p>
      {flash && <p className="mt-3 bg-mm-ink px-3 py-2 font-bold text-mm-lime">{flash}</p>}
      {done ? (
        <p className="mt-4 font-black uppercase">✓ Done this week. Next one from Monday.</p>
      ) : (
        <button type="button" onClick={claim} disabled={pending} className="mm-btn mm-btn-lime mm-btn-sm mt-4 w-full">
          {pending ? "One sec…" : "I've shared it →"}
        </button>
      )}
      <p className="mt-3 text-xs font-semibold opacity-70">Matched to @{instagram}.</p>
    </section>
  );
}

function Total({ label, n, sub, lime }: { label: string; n: number; sub: string; lime?: boolean }) {
  return (
    <div className={`border-3 p-3 ${lime ? "border-mm-lime" : "border-mm-bone"}`}>
      <p className="mm-eyebrow leading-snug">{label}</p>
      <p className={`mm-display mt-1 text-6xl ${lime ? "text-mm-lime" : ""}`}>{n}</p>
      <p className="mt-1 text-xs font-semibold text-mm-bone/70">{sub}</p>
    </div>
  );
}

function Breakdown({ t, month, creator }: { t: Tally; month: string; creator: boolean }) {
  const rows: [string, number, number][] = [
    ["Entered", t.entered, t.entered],
    ["Following @madmonkeyhostels", t.follow, t.follow],
    ["Mates on your link", t.month.referral, t.term.referral],
    ["Story shares", t.month.story, t.term.story],
  ];
  return (
    <table className="mt-5 w-full text-sm">
      <thead>
        <tr className="border-b-3 border-mm-bone">
          <th className="mm-eyebrow py-2 text-left"><span className="sr-only">Where from</span></th>
          <th className="mm-eyebrow py-2 pl-4 text-right">{month}</th>
          <th className="mm-eyebrow py-2 pl-4 text-right">{creator ? "Trip draw" : "Term"}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([label, m, term]) => (
          <tr key={label} className="border-b-2 border-mm-bone/25">
            <td className={`py-2.5 font-medium ${term ? "" : "text-mm-bone/50"}`}>{label}</td>
            <td className={`py-2.5 text-right font-black ${m ? "text-mm-lime" : "text-mm-bone/50"}`}>+{m}</td>
            <td className={`py-2.5 text-right font-black ${term ? "text-mm-lime" : "text-mm-bone/50"}`}>+{term}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The page's shape while it loads: headline, the two totals, the breakdown, a card. */
function EnteredSkeleton() {
  return (
    <div aria-busy className="pt-6">
      <Skel w="8rem" />
      <div className="mm-display mm-hero mt-3"><Skel w="80%" className="h-[0.9em]" /></div>
      <div className="mt-8 grid grid-cols-2 gap-3">
        {[0, 1].map((i) => (
          <div key={i} className="border-3 border-mm-bone/30 p-3">
            <Skel w="70%" />
            <div className="mt-3"><Skel w="3rem" className="h-[3.2rem]" /></div>
            <div className="mt-2"><Skel w="60%" /></div>
          </div>
        ))}
      </div>
      <div className="mt-5 space-y-3">
        {[0, 1, 2, 3].map((i) => <div key={i}><Skel w="100%" /></div>)}
      </div>
      <div className="mm-skeleton mt-10 h-64" />
    </div>
  );
}

