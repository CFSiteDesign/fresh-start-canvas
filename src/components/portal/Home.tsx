import { Link } from "@tanstack/react-router";
import {
  ArrowRight,
  Check,
  Copy,
  Flame,
  Link2,
  MessageCircle,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState, type ReactNode } from "react";

import { cn, toast } from "@/components/desk/kit";
import { Confetti } from "@/components/mm/Confetti";
import {
  Face,
  Figure,
  Heading,
  Pips,
  ago,
  copyText,
  whatsappShare,
  useSheet,
} from "@/components/portal/amb";
import { SayHiSheet } from "@/components/portal/Crew";
import { useDoubleWeek } from "@/components/portal/DoubleWeek";
import { InstallApp } from "@/components/portal/InstallApp";
import {
  isPrivateSale,
  localScope,
  parentPitch,
  placeName,
  useAmbassadorFirstName,
  signUpKey,
  tripPitch,
  useDoneToday,
  useGiveawayStats,
  useLeague,
  useMessaged,
  useRecentLeads,
  useLocal,
  useSeen,
  useTripPage,
  type SignUp,
} from "@/components/portal/data";
import { usePostLog } from "@/components/portal/Streak";
import { WinnerCards } from "@/components/portal/Winners";
import { uniShort, useMyUni } from "@/components/portal/useMyUni";
import { startTour } from "@/lib/tours";
import {
  AMBASSADOR_FREE_AT,
  BONUS_LADDER,
  DEPOSIT_PENCE,
  RACE,
  bonusProgress,
  creatorFor,
  daysUntil,
  gbp,
  longDate,
} from "@/lib/student/shared";

/** The photo behind the top of Today: the trip's own country, from the crews' own trips. */
function heroPhoto(destination: string | null | undefined) {
  const d = (destination ?? "").toLowerCase();
  if (d.includes("cambodia")) return "/stories/cambodia-kohrong.jpg";
  if (d.includes("indonesia") || d.includes("bali") || d.includes("gili"))
    return "/stories/indonesia-boat.jpg";
  if (d.includes("vietnam")) return "/stories/vietnam-hero.jpg";
  if (d.includes("laos")) return "/stories/laos-vangvieng.jpg";
  return "/stories/volleyball.jpg";
}

type Move = {
  id: string;
  title: string;
  why: string;
  icon: ReactNode;
  cta: ReactNode;
  /** Done: ticked, or done by itself (they posted today, they've messaged enough sign-ups). */
  done: boolean;
  /** For "Say hi": how many to message today. */
  target?: number;
  /** A line under the title, like "1 of 3 messaged today". */
  progress?: string;
};

type Pick = { id: string; title: string; target?: number };

/** The day's three moves, picked once a day from what's useful that morning and kept (on this phone) until
 *  midnight. Picked only once everything they're picked from has loaded, and never over a plan already saved today. */
function useDayPlan(scope: string | null, candidates: Move[], ready: boolean): Pick[] {
  const day = new Date().toLocaleDateString("en-CA");
  const plan = useLocal<Pick[] | null>(scope ? `amb-plan:${day}:${scope}` : null, null);
  useEffect(() => {
    if (!plan.loaded || !ready || plan.value?.length) return;
    plan.set(
      candidates
        .slice(0, 3)
        .map((c) => ({ id: c.id, title: c.title, ...(c.target ? { target: c.target } : {}) })),
    );
    // Picked from the candidates of the render where everything became ready; later renders don't re-pick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plan.loaded, plan.value, ready]);
  return plan.loaded && plan.value?.length ? plan.value : [];
}

/** Today: the one page an ambassador needs most days. Where they are, the three things worth doing today, and the
 *  people to message, each one a tap away. Built for "I've got five minutes between lectures". */
export function TodayTab({ demo }: { demo?: boolean | undefined }) {
  const base = demo ? "/demo" : "/portal";
  const { uni, advisorId, viewKind } = useMyUni(demo);
  const pageQ = useTripPage(uni, demo);
  const statsQ = useGiveawayStats(uni, demo);
  const scope = localScope(uni, demo);
  const leagueQ = useLeague(demo);
  const leadsQ = useRecentLeads(demo);
  const postLog = usePostLog(demo);
  const { has, mark, messaged, checkedIn, due, loaded: messagedLoaded } = useMessaged(scope);
  // Their giveaway link in their bio: asked for once, then never again on this phone.
  const bio = useLocal<boolean>(scope ? `amb-bio:${scope}` : null, false);
  const bioDone = bio.value;
  const markBioDone = () => bio.set(true);
  const { done, toggle, loaded: doneLoaded } = useDoneToday(scope);
  const [share, setShare] = useState(false);
  const [hi, setHi] = useState<SignUp | null>(null);
  const [party, setParty] = useState(false);

  const page = pageQ.data;
  // A booking since they last looked: worth a party.
  const newBookings = useSeen(scope ? `amb-seen-sold:${scope}` : null, pageQ.data?.spots?.sold);
  const [fresh, setFresh] = useState(false);
  useEffect(() => {
    try {
      setFresh(!localStorage.getItem("amb-new-look-1"));
    } catch {
      setFresh(false);
    }
  }, []);
  const closeFresh = () => {
    try {
      localStorage.setItem("amb-new-look-1", "1");
    } catch {
      // closed for this visit
    }
    setFresh(false);
  };
  useEffect(() => {
    if (!newBookings.isNew) return;
    setParty(true);
    const t = window.setTimeout(() => setParty(false), 3200);
    return () => window.clearTimeout(t);
  }, [newBookings.isNew]);
  const trip = page?.trip ?? null;
  const stats = statsQ.data;
  const creator = creatorFor(uni?.slug)?.name ?? null;
  const place = placeName(uni);
  const { first, loading: nameLoading } = useAmbassadorFirstName(demo);
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const pitch = tripPitch(page, origin);
  const privateSale = isPrivateSale(page);
  const parents = parentPitch(page, origin);

  const sold = page?.spots?.sold ?? 0;
  const runsTrip =
    !!demo || viewKind === "uni" || (!!advisorId && uni?.trip_ambassador_id === advisorId);
  const ladder = bonusProgress(sold);
  const departs = trip ? new Date(`${trip.departs}T00:00:00Z`) : null;
  const week = useDoubleWeek(demo);

  const toMessage = useMemo(
    () => (stats?.recent ?? []).filter((r) => !r.booked && !has(r)),
    [stats, has],
  );
  // Questions Ewan has answered this week: the ambassador passes the answer back to the student.
  const answered = (leadsQ.data ?? []).filter(
    (l) =>
      l.kind === "escalation" &&
      l.status === "answered" &&
      !!l.answer &&
      (!l.answered_at || Date.now() - new Date(l.answered_at).getTime() < 7 * 86_400_000),
  );
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  // First hellos and check-ins are counted apart: three check-ins don't say hi to anyone new.
  const messagedToday = Object.values(messaged).filter((t) => t >= startOfDay.getTime()).length;
  const checkedInToday = Object.values(checkedIn).filter((t) => t >= startOfDay.getTime()).length;
  const giveawayUrl = uni?.slug && uni.giveaway_live ? `${origin}/win/${uni.slug}` : null;

  // Every move worth making today, most useful first. The first three are fixed for the day (useDayPlan), so a
  // job doesn't vanish when it's done and another slide into its place.
  const candidates: Move[] = [];
  for (const l of answered.slice(0, 1)) {
    const id = `answer:${l.id}`;
    candidates.push({
      id,
      title: "Ewan answered your question",
      why: `${l.question ? `"${l.question.length > 90 ? `${l.question.slice(0, 88)}…` : l.question}" ` : ""}Pass his answer on to the student.`,
      icon: <MessageCircle className="h-5 w-5" />,
      done: done.includes(id),
      cta: (
        <Link
          to={`${base}/leads`}
          search={{ view: "all", lead: l.id } as never}
          className="amb-btn amb-btn-canopy amb-btn-sm"
          onClick={() => toggle(id, true)}
        >
          See his answer
        </Link>
      ),
    });
  }
  if (toMessage.length) {
    const p = toMessage.find((r) => r.instagram) ?? toMessage[0]!;
    const target = Math.min(3, toMessage.length);
    candidates.push({
      id: "hi",
      target,
      title:
        target === 1 ? `Say hi to ${p.name ?? "your new sign-up"}` : `Say hi to ${target} sign-ups`,
      why: "They entered your giveaway. A message from you, by name, is how a stranger becomes part of your crew.",
      icon: <Send className="h-5 w-5" />,
      done: done.includes("hi"),
      cta: (
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            className="amb-btn amb-btn-amber amb-btn-sm"
            onClick={() => {
              setHi(p);
            }}
          >
            Message {p.name ?? "them"}
          </button>
          {toMessage.length > 1 && (
            <Link to={`${base}/crew`} className="amb-btn amb-btn-line amb-btn-sm">
              All {toMessage.length}
            </Link>
          )}
        </div>
      ),
    });
  }
  candidates.push({
    id: "post",
    title: week
      ? "Post your giveaway: it's double week"
      : postLog.streak.current
        ? `Keep your ${postLog.streak.current}-day streak`
        : "Post one thing today",
    why: week
      ? `Every entry counts double until ${week.label}. A story with your link is the fastest way in.`
      : "Today's short is ready, and so are stories, carousels and reels. Pick one, post it, tick it off.",
    icon: <Flame className="h-5 w-5" />,
    done: postLog.streak.postedToday || done.includes("post"),
    cta: (
      <Link
        to={week ? `${base}/giveaway` : `${base}/marketing`}
        className="amb-btn amb-btn-canopy amb-btn-sm"
      >
        {week ? "Get the stories" : "Pick today's post"}
      </Link>
    ),
  });
  // People they said hi to 3 to 30 days ago who haven't booked: a second message gets replies the first didn't.
  const followUps = (stats?.recent ?? []).filter((r) => due(r));
  if (followUps.length) {
    const p = followUps[0]!;
    const target = Math.min(3, followUps.length);
    candidates.push({
      id: "follow",
      target,
      title: target === 1 ? `Check in with ${p.name ?? "them"}` : `Check in with ${target} people`,
      why: "You said hi a few days ago. A friendly second message often gets the reply the first one didn't.",
      icon: <MessageCircle className="h-5 w-5" />,
      done: done.includes("follow"),
      cta: (
        <div className="flex gap-2 flex-wrap">
          <button
            type="button"
            className="amb-btn amb-btn-amber amb-btn-sm"
            onClick={() => {
              setHi(p);
            }}
          >
            Message {p.name ?? "them"}
          </button>
          {followUps.length > 1 && (
            <Link
              to={`${base}/crew`}
              search={{ filter: "checkin" } as never}
              className="amb-btn amb-btn-line amb-btn-sm"
            >
              All {followUps.length}
            </Link>
          )}
        </div>
      ),
    });
  }
  if (pitch) {
    candidates.push({
      id: "share",
      title: "Drop the trip in a group chat",
      why: `${spotsLeft(page?.spots?.remaining)}${gbp(DEPOSIT_PENCE)} holds a spot, then it's ${page?.weekly?.hook ?? "a little a week"}.`,
      icon: <Link2 className="h-5 w-5" />,
      done: done.includes("share"),
      cta: (
        <div className="flex gap-2 flex-wrap">
          <a
            href={whatsappShare(pitch.text)}
            target="_blank"
            rel="noreferrer"
            className="amb-btn amb-btn-amber amb-btn-sm"
            onClick={() => toggle("share", true)}
          >
            <MessageCircle className="h-4 w-4" /> WhatsApp it
          </a>
          <button
            type="button"
            className="amb-btn amb-btn-line amb-btn-sm"
            onClick={async () => {
              if (await copyText(pitch.text)) {
                toast.success("Copied: paste it anywhere");
                toggle("share", true);
              }
            }}
          >
            <Copy className="h-4 w-4" /> Copy
          </button>
        </div>
      ),
    });
  }
  if (giveawayUrl && !bioDone) {
    candidates.push({
      id: "bio",
      title: "Giveaway link in your bio",
      why: "Every story you post points people there. Thirty seconds, and it works for you all term.",
      icon: <Link2 className="h-5 w-5" />,
      done: done.includes("bio"),
      cta: (
        <button
          type="button"
          className="amb-btn amb-btn-canopy amb-btn-sm"
          onClick={async () => {
            if (await copyText(giveawayUrl)) {
              toast.success("Link copied: paste it in your Instagram bio");
              toggle("bio", true);
              markBioDone();
            }
          }}
        >
          <Copy className="h-4 w-4" /> Copy my link
        </button>
      ),
    });
  }
  candidates.push({
    id: "ask",
    title: "Get a TikTok script",
    why: "The Concierge writes it with your trip's real details: hook, what to film, caption.",
    icon: <Sparkles className="h-5 w-5" />,
    done: done.includes("ask"),
    cta: (
      <Link
        to={`${base}/concierge`}
        search={{ ask: "write me a TikTok script for our trip" } as never}
        className="amb-btn amb-btn-canopy amb-btn-sm"
        onClick={() => toggle("ask", true)}
      >
        Ask the Concierge
      </Link>
    ),
  });
  candidates.push({
    id: "learn",
    title: "Learn one thing that sells",
    why: "Five minutes in Sell: how to start a chat without it feeling salesy, and what to say when someone's unsure.",
    icon: <Sparkles className="h-5 w-5" />,
    done: done.includes("learn"),
    cta: (
      <Link
        to={`${base}/sell`}
        className="amb-btn amb-btn-canopy amb-btn-sm"
        onClick={() => toggle("learn", true)}
      >
        Open Sell
      </Link>
    ),
  });

  // Ready once everything that picks the moves has loaded, so the day's three aren't picked from half the data.
  const ready =
    !!uni &&
    !pageQ.isLoading &&
    !statsQ.isLoading &&
    !leadsQ.isLoading &&
    postLog.loaded &&
    messagedLoaded &&
    doneLoaded &&
    bio.loaded;
  const plan = useDayPlan(scope, candidates, ready);
  const today = plan.map((pick) => {
    const live = candidates.find((c) => c.id === pick.id);
    // A move that's gone since the morning (everyone's messaged, the answer's passed on) was done.
    if (!live)
      return {
        ...pick,
        why: "Done.",
        icon: <Check className="h-5 w-5" />,
        cta: null,
        done: true,
      } as Move;
    if (live.id === "hi" || live.id === "follow") {
      const target = pick.target ?? live.target ?? 1;
      const sent = live.id === "hi" ? messagedToday : checkedInToday;
      return {
        ...live,
        title: pick.title,
        progress: `${Math.min(sent, target)} of ${target} ${live.id === "hi" ? "messaged" : "checked in"} today`,
        done: live.done || sent >= target,
      };
    }
    return live;
  });
  const doneCount = today.filter((m) => m.done).length;
  const allDone = today.length > 0 && doneCount === today.length;

  useEffect(() => {
    if (!allDone) return;
    const key = `amb-party:${new Date().toLocaleDateString("en-CA")}`;
    try {
      if (localStorage.getItem(key)) return;
      localStorage.setItem(key, "1");
    } catch {
      return;
    }
    setParty(true);
    toast.success("All three done. That's how a crew comes together 🔥");
    const t = window.setTimeout(() => setParty(false), 3200);
    return () => window.clearTimeout(t);
  }, [allDone]);

  const rows = leagueQ.data;
  const you = rows ? rows.findIndex((r) => r.mine) : -1;
  const ahead = rows && you > 0 ? rows[you - 1]! : null;
  const gap = ahead && rows ? ahead.score - rows[you]!.score : 0;

  // Not linked to a uni yet: nothing to show but how to get going.
  if (uni === null)
    return (
      <div className="amb-card-dark p-6 sm:p-8 max-w-[640px]">
        <div className="amb-eyebrow text-[#FFB238]">Almost there</div>
        <h1 className="amb-display mt-2 text-[36px]">You&apos;re not linked to a uni yet.</h1>
        <p className="mt-3 text-[15px] leading-[1.55] text-[#C9D9D1]">
          Ewan sets that up, and then your trip, your giveaway and your sign-ups all show up here.
          If it&apos;s taking a while, give him a nudge: tap your initial at the top right.
        </p>
      </div>
    );
  // The top waits for the trip and the name, so the headline doesn't change in front of them. It's quick: useTripPage
  // works the trip out the moment the uni and its bookings count are in, without waiting for the trip function, and
  // the name comes in alongside the uni.
  const heroLoading = uni === undefined || (!!uni.slug && pageQ.isLoading) || nameLoading;

  return (
    <div className="space-y-7">
      {party && <Confetti />}

      {/* The top: the picture, where they stand, and the two things they'll do most */}
      <section
        className="amb-photo -mx-4 -mt-5 sm:mx-0 sm:mt-0 sm:rounded-[28px] min-h-[480px] sm:min-h-[440px] flex flex-col justify-end"
        data-tour="today-hero"
      >
        {heroLoading ? (
          <div
            className="relative px-5 sm:px-8 pb-8 pt-24 space-y-4"
            aria-busy
            aria-label="Loading"
          >
            <div className="h-3 w-48 rounded-full bg-white/12" />
            <div className="h-11 w-[80%] rounded-2xl bg-white/12" />
            <div className="h-11 w-[60%] rounded-2xl bg-white/12" />
            <div className="h-4 w-[70%] rounded-full bg-white/10" />
            <div className="h-[74px] max-w-[560px] rounded-[20px] bg-white/8" />
          </div>
        ) : (
          <>
            <img src={heroPhoto(trip?.destination)} alt="" />
            <div className="relative px-5 sm:px-8 pb-6 sm:pb-8 pt-24">
              <div className="amb-eyebrow text-[#FFB238] amb-shadowed">
                {creator ? `${creator} × Mad Monkey` : `${place || "Your uni"} × Mad Monkey`}
                {trip ? ` · ${trip.destination}` : ""}
              </div>
              {week && (
                <Link
                  to={`${base}/giveaway`}
                  className="amb-chip amb-chip-amber mt-3 shadow-[0_8px_22px_-10px_rgba(0,0,0,.5)]"
                >
                  🔥 Double week · every entry ×2 ·{" "}
                  {week.daysLeft === 1 ? "last day" : `${week.daysLeft} days left`}
                </Link>
              )}
              <h1 className="amb-display amb-shadowed mt-3 text-[44px] sm:text-[64px] text-[#F3F7F2] max-w-[13ch]">
                {headline({
                  first,
                  trip: !!trip,
                  runsTrip,
                  sold,
                  toFree: AMBASSADOR_FREE_AT - sold,
                  remaining: page?.spots?.remaining ?? null,
                  next: ladder.next?.short ?? null,
                  destination: trip?.destination ?? null,
                })}
              </h1>
              {trip && departs && (
                <p className="amb-shadowed mt-3 text-[15px] sm:text-[17px] leading-[1.45] text-[#E8F0EA] max-w-[52ch]">
                  <b className="text-[#FFB238] font-extrabold">{daysUntil(departs)} days</b> until{" "}
                  {trip.destination}: {trip.route.join(" → ")}. {longDate(departs)}.
                </p>
              )}
              {privateSale && (
                <p className="amb-shadowed mt-2 text-[13.5px] leading-[1.5] text-[#E8F0EA] max-w-[52ch]">
                  <b className="text-[#FFB238]">
                    {trip?.destination} is sold in private chats only
                  </b>
                  , so there&apos;s nothing to post about it yet. When someone asks, the Concierge
                  gives you the details and the link.
                </p>
              )}

              {trip && runsTrip && (
                <div className="mt-5 rounded-[20px] bg-[#081A17]/55 backdrop-blur-md border border-white/12 p-4 max-w-[560px]">
                  <div className="flex items-baseline justify-between gap-3 mb-2.5">
                    <span className="text-[13px] font-bold text-[#F3F7F2]">
                      {ladder.next
                        ? ladder.next.spots === AMBASSADOR_FREE_AT
                          ? "Your free trip"
                          : `Next: ${ladder.next.reward}`
                        : "Top of the ladder 🏆"}
                    </span>
                    <span className="text-[13px] font-semibold text-[#C9D9D1] tabular-nums">
                      {sold} booked{ladder.next ? ` · ${ladder.toGo} to go` : ""}
                    </span>
                  </div>
                  <Pips
                    value={sold - (ladder.reached.at(-1)?.spots ?? 0)}
                    max={(ladder.next?.spots ?? sold) - (ladder.reached.at(-1)?.spots ?? 0) || 1}
                  />
                </div>
              )}

              <div className="mt-5 flex gap-2.5 flex-wrap">
                {pitch && (
                  <button
                    type="button"
                    className="amb-btn amb-btn-amber amb-btn-lg"
                    onClick={() => setShare(true)}
                    data-tour="share-trip"
                  >
                    <Send className="h-[18px] w-[18px]" /> Share the trip
                  </button>
                )}
                <Link to={`${base}/marketing`} className="amb-btn amb-btn-glass amb-btn-lg">
                  What to post
                </Link>
              </div>
            </div>
          </>
        )}
      </section>

      <div className="grid gap-7 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-start">
        <div className="space-y-4">
          {newBookings.isNew && (
            <div className="amb-card-dark p-5 flex items-center gap-4" role="status">
              <span className="text-[34px] leading-none" aria-hidden>
                🎉
              </span>
              <div className="min-w-0 flex-1">
                <div className="amb-title text-[20px]">
                  {newBookings.delta === 1
                    ? "Someone just booked!"
                    : `${newBookings.delta} new bookings!`}
                </div>
                <p className="mt-0.5 text-[13.5px] text-[#C9D9D1]">
                  {sold} booked on the trip now
                  {runsTrip && sold < AMBASSADOR_FREE_AT
                    ? `: ${AMBASSADOR_FREE_AT - sold} more and yours is free`
                    : ""}
                  . Keep going.
                </p>
              </div>
              <button
                type="button"
                className="amb-btn amb-btn-amber amb-btn-sm"
                onClick={newBookings.markSeen}
              >
                Nice
              </button>
            </div>
          )}
          {fresh && (
            <div className="amb-card-moon p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="amb-title text-[21px]">New look. Same you 👋</div>
                <button
                  type="button"
                  onClick={closeFresh}
                  className="text-[13px] font-bold text-[#3D554E] shrink-0"
                >
                  Got it
                </button>
              </div>
              <ul className="mt-3 space-y-1.5 text-[14px] leading-[1.5] text-[#3D554E]">
                <li>
                  <b className="text-[#0E2B26]">Today</b>: three things worth doing each day. Five
                  minutes.
                </li>
                <li>
                  <b className="text-[#0E2B26]">Crew</b>: everyone who signed up. Say hi by name in
                  two taps.
                </li>
                <li>
                  <b className="text-[#0E2B26]">Ask</b>: the Concierge, from any page.
                </li>
              </ul>
              <button
                type="button"
                className="amb-btn amb-btn-canopy amb-btn-sm mt-4"
                onClick={() => {
                  closeFresh();
                  startTour("ambassador-tour");
                }}
              >
                Show me around
              </button>
            </div>
          )}
          {/* Last month's giveaway winners on their page: who won, the DM, the claim and the story. */}
          <WinnerCards demo={demo} photo={heroPhoto(trip?.destination)} giveawayUrl={giveawayUrl} />
          {/* Today's three moves */}
          <section data-tour="today-moves">
            <Heading
              title="Today's three"
              sub={
                allDone
                  ? "All three done. Go enjoy your day. See you tomorrow."
                  : "Three moves, five minutes. Every crew starts with one message."
              }
              right={<DoneRing n={doneCount} of={today.length} />}
            />
            <ol className="mt-4 grid gap-3">
              {!today.length && (
                <li className="amb-card p-5" aria-busy>
                  <div className="skeleton h-5 w-2/3" />
                  <div className="skeleton h-4 w-full mt-3" />
                </li>
              )}
              {today.map((m, i) => {
                const d = m.done;
                return (
                  <li
                    key={m.id}
                    className={cn(
                      "amb-card p-4 sm:p-5 flex gap-3.5 transition-opacity",
                      d && "opacity-70",
                    )}
                  >
                    <button
                      type="button"
                      aria-label={d ? "Not done" : "Done"}
                      aria-pressed={d}
                      disabled={(m.id === "post" && postLog.streak.postedToday) || m.cta === null}
                      onClick={() => {
                        if (m.id === "post") {
                          if (postLog.canLog && !postLog.streak.postedToday)
                            void postLog.log("today");
                          toggle("post", true);
                        } else toggle(m.id);
                      }}
                      className={cn("amb-check mt-0.5", d && "on")}
                    >
                      {d ? (
                        <Check className="h-4 w-4" strokeWidth={3} />
                      ) : (
                        <span className="text-[12px] font-black text-muted">{i + 1}</span>
                      )}
                    </button>
                    <div className="min-w-0 flex-1">
                      <div
                        className={cn(
                          "text-[16.5px] font-extrabold leading-snug amb-wide",
                          d && "line-through decoration-2 decoration-[#1BC4AF]",
                        )}
                      >
                        {m.title}
                      </div>
                      {m.progress && (
                        <div className="mt-1 text-[12.5px] font-bold text-[#0B6B60]">
                          {m.progress}
                        </div>
                      )}
                      <p className="mt-1 text-[13.5px] leading-[1.5] text-secondary">{m.why}</p>
                      {!d && m.cta && <div className="mt-3">{m.cta}</div>}
                    </div>
                    <span
                      className="hidden sm:grid h-11 w-11 rounded-full bg-[#F3F7F2] place-items-center text-[#0E2B26] shrink-0"
                      aria-hidden
                    >
                      {m.icon}
                    </span>
                  </li>
                );
              })}
            </ol>
          </section>
          <InstallApp />
        </div>
        {/* The newest sign-ups, ready to message */}
        {stats && stats.recent.length > 0 && (
          <section>
            <Heading
              title="New sign-ups"
              sub="Say hi while you're fresh in their mind. First names and Instagram only."
              right={
                <Link
                  to={`${base}/crew`}
                  className="text-[13.5px] font-bold text-[#0B6B60] inline-flex items-center gap-1"
                >
                  All {stats.total} <ArrowRight className="h-4 w-4" />
                </Link>
              }
            />
            <div className="mt-4 amb-card overflow-hidden">
              {stats.recent.slice(0, 4).map((r) => {
                const messaged = has(r);
                return (
                  <div
                    key={signUpKey(r)}
                    className="flex items-center gap-3 px-4 py-3 border-b border-line last:border-b-0"
                  >
                    <Face name={r.name ?? "?"} size={40} />
                    <div className="min-w-0 flex-1">
                      <div className="text-[15px] font-bold truncate">{r.name ?? "Someone"}</div>
                      <div className="text-[12.5px] text-muted truncate">
                        {r.instagram ? `@${r.instagram} · ` : ""}
                        {ago(r.at)}
                      </div>
                    </div>
                    {r.booked ? (
                      <span className="amb-chip amb-chip-lagoon">Booked 🎉</span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setHi(r);
                        }}
                        className={cn(
                          "amb-btn amb-btn-sm",
                          messaged ? "amb-btn-line" : "amb-btn-amber",
                        )}
                      >
                        {messaged ? "Again" : "Say hi"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>

      {/* This week, in numbers */}
      <section className="amb-card-dark p-5 sm:p-7" data-tour="today-week">
        <div className="flex items-end justify-between gap-3 flex-wrap">
          <div>
            <div className="amb-eyebrow text-[#FFB238]">
              {creator ? "This week" : `This week at ${place || "your uni"}`}
            </div>
            <h2 className="amb-title mt-2 text-[24px] sm:text-[28px]">
              {stats
                ? stats.week
                  ? `${stats.week} new ${stats.week === 1 ? "sign-up" : "sign-ups"} 🔥`
                  : "A quiet week so far"
                : "…"}
            </h2>
          </div>
          {week && (
            <span className="amb-chip amb-chip-amber">
              Double week · {week.daysLeft === 1 ? "last day" : `${week.daysLeft} days left`}
            </span>
          )}
        </div>
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-5">
          <Figure value={stats?.total ?? "…"} label="sign-ups in all" tone="mist" />
          <Figure value={stats?.mates ?? "…"} label="brought by mates" tone="mist" />
          <Figure
            value={page?.spots ? page.spots.sold : (stats?.booked ?? "…")}
            label="booked the trip"
            tone="amber"
          />
          {page?.spots ? (
            <Figure
              value={page.spots.remaining}
              label="spots left"
              tone="mist"
              hint={`of ${page.spots.tiles}`}
            />
          ) : (
            <Figure value={stats?.week ?? "…"} label="this week" tone="mist" />
          )}
        </div>
      </section>

      {/* The ladder and the league */}
      <section className="grid gap-4 md:grid-cols-2">
        {runsTrip && (
          <Link
            to={`${base}/earnings`}
            className="amb-card p-5 block hover:-translate-y-0.5 transition-transform"
            data-tour="today-ladder"
          >
            <div className="amb-eyebrow text-[#0B6B60]">Your ladder</div>
            <div className="amb-title mt-2 text-[22px]">
              {ladder.next
                ? `${ladder.toGo} more for ${creator ? ladder.next.reward.replace("uni trip", "trip") : ladder.next.reward}`
                : "You've climbed it all 🏆"}
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2">
              {BONUS_LADDER.map((m) => {
                const got = sold >= m.spots;
                const next = ladder.next?.spots === m.spots;
                return (
                  <div
                    key={m.spots}
                    className={cn(
                      "rounded-2xl p-2.5 text-center",
                      got
                        ? "bg-[#0E2B26] text-[#F3F7F2]"
                        : next
                          ? "bg-[#FFF0D2] ring-2 ring-[#FFB238]"
                          : "bg-[#F3F7F2]",
                    )}
                  >
                    <div className="amb-num text-[17px]">{m.short}</div>
                    <div className="mt-1 text-[11px] font-semibold opacity-70">
                      {m.spots} booked
                    </div>
                  </div>
                );
              })}
            </div>
            <p className="mt-3 text-[12.5px] text-secondary">
              First ambassador to {RACE.spots} gets {RACE.reward}. Plus a free night at any Mad
              Monkey for every person you bring.
            </p>
          </Link>
        )}
        <Link
          to={`${base}/league`}
          className={cn(
            "amb-card p-5 block hover:-translate-y-0.5 transition-transform",
            !runsTrip && "md:col-span-2",
          )}
        >
          <div className="amb-eyebrow text-[#0B6B60]">The league · this month</div>
          <div className="amb-title mt-2 text-[22px]">
            {!rows
              ? "…"
              : you < 0
                ? "Not on the board yet"
                : you === 0
                  ? "You're top of the league 🏆"
                  : `You're #${you + 1} of ${rows.length}`}
          </div>
          <p className="mt-1.5 text-[13.5px] text-secondary">
            {!rows || you < 0
              ? `Every sign-up ${creator ? "on your giveaway" : "at your uni"} is a point, every trip deposit is 10.`
              : you === 0
                ? "Stay there: every sign-up is a point, every deposit 10."
                : `${gap} ${gap === 1 ? "point" : "points"} behind #${you}. One deposit is 10.`}
          </p>
          {rows && rows.length > 0 && (
            <div className="mt-4 flex items-end gap-1.5 h-[64px]" aria-hidden>
              {rows.slice(0, 12).map((r, i) => {
                const top = Math.max(1, rows[0]!.score);
                return (
                  <span
                    key={i}
                    className={cn(
                      "flex-1 rounded-t-[6px] min-h-[6px]",
                      r.mine ? "bg-[#FFB238]" : "bg-[#0E2B26]/12",
                    )}
                    style={{ height: `${Math.max(9, Math.round((r.score / top) * 100))}%` }}
                  />
                );
              })}
            </div>
          )}
        </Link>
      </section>

      {/* The Concierge */}
      <section className="amb-card-moon p-5 sm:p-7">
        <div className="flex items-start gap-4">
          <span className="h-12 w-12 rounded-full bg-[#0E2B26] text-[#FFB238] grid place-items-center shrink-0">
            <Sparkles className="h-6 w-6" />
          </span>
          <div className="min-w-0">
            <div className="amb-title text-[22px] sm:text-[26px]">Stuck on what to say?</div>
            <p className="mt-1 text-[14px] leading-[1.55] text-[#3D554E]">
              The Concierge knows your trip, the prices and the dates. Paste a student&apos;s
              message and get a reply, or ask for a caption.
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          {[
            "a student says it's too expensive, what do I say?",
            "write me a caption for my giveaway story",
            "how am I doing?",
          ].map((q) => (
            <Link
              key={q}
              to={`${base}/concierge`}
              search={{ ask: q } as never}
              className="amb-chip amb-chip-line h-auto py-2 whitespace-normal text-left"
            >
              {q}
            </Link>
          ))}
        </div>
      </section>

      {share && pitch && trip && (
        <ShareSheet
          versions={[
            { key: "chat", label: "Group chat", text: pitch.text },
            ...(parents ? [{ key: "parents", label: "For parents", text: parents.text }] : []),
          ]}
          url={pitch.url}
          destination={trip.destination}
          title={
            creator
              ? `${creator}'s ${trip.destination} trip`
              : `${uni ? uniShort(uni) : ""}'s ${trip.destination} trip`
          }
          onClose={() => setShare(false)}
          onShared={() => toggle("share", true)}
        />
      )}
      {hi && (
        <SayHiSheet
          person={hi}
          page={page}
          uniShortName={uni ? uniShort(uni) : ""}
          creator={creator}
          messaged={has(hi)}
          demo={demo}
          onSent={() => mark(hi)}
          onClose={() => setHi(null)}
        />
      )}
    </div>
  );
}

function headline(p: {
  first: string;
  trip: boolean;
  runsTrip: boolean;
  sold: number;
  toFree: number;
  remaining: number | null;
  next: string | null;
  destination: string | null;
}) {
  const hey = p.first ? `${p.first}, ` : "";
  if (!p.trip) return p.first ? `Hey ${p.first}. Let's build your crew.` : "Let's build your crew.";
  if (p.runsTrip && p.toFree > 0)
    return `${hey}${p.toFree} ${p.toFree === 1 ? "booking" : "bookings"} to a free trip.`;
  if (p.runsTrip && p.next) return `Your trip's free. Next up: ${p.next}.`;
  if (p.remaining)
    return `${hey}${p.remaining} ${p.remaining === 1 ? "spot" : "spots"} left for ${p.destination}.`;
  return `Hey ${p.first || "you"}.`;
}

/** "27 spots left. " or "1 spot left. ", nothing when it's full or unknown. */
function spotsLeft(n: number | undefined) {
  return n ? `${n} ${n === 1 ? "spot" : "spots"} left. ` : "";
}

function DoneRing({ n, of }: { n: number; of: number }) {
  const r = 17;
  const c = 2 * Math.PI * r;
  const f = of ? n / of : 0;
  return (
    <div className="relative h-11 w-11 shrink-0" aria-label={`${n} of ${of} done`}>
      <svg viewBox="0 0 44 44" className="h-11 w-11 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="rgba(14,43,38,.12)" strokeWidth="5" />
        <circle
          cx="22"
          cy="22"
          r={r}
          fill="none"
          stroke={f >= 1 ? "#1BC4AF" : "#FFB238"}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - f)}
          style={{ transition: "stroke-dashoffset .5s ease" }}
        />
      </svg>
      <span className="absolute inset-0 grid place-items-center text-[12px] font-black tabular-nums">
        {n}/{of}
      </span>
    </div>
  );
}

/** Share the trip: WhatsApp with the words ready, or copy the words or the link. */
function ShareSheet({
  versions,
  url,
  title,
  destination,
  onClose,
  onShared,
}: {
  versions: { key: string; label: string; text: string }[];
  url: string;
  title: string;
  destination: string;
  onClose: () => void;
  onShared: () => void;
}) {
  const [pick, setPick] = useState(versions[0]!.key);
  const text = (versions.find((v) => v.key === pick) ?? versions[0]!).text;
  const sheet = useSheet(onClose);
  const canShare = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <>
      <div className="amb-sheet-backdrop" onClick={onClose} aria-hidden />
      <div
        ref={sheet}
        tabIndex={-1}
        className="amb-sheet outline-none md:!top-auto md:!bottom-6 md:!right-6 md:!w-[440px]"
        role="dialog"
        aria-modal="true"
        aria-label="Share the trip"
      >
        <div className="amb-sheet-grip" />
        <div className="flex items-start justify-between gap-3 pb-3">
          <div>
            <div className="amb-eyebrow text-[#0B6B60]">Share</div>
            <div className="amb-title text-[24px] mt-1">{title}</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="h-9 w-9 rounded-full bg-white grid place-items-center shrink-0"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {versions.length > 1 && (
          <div className="flex gap-2 mb-3">
            {versions.map((v) => (
              <button
                key={v.key}
                type="button"
                onClick={() => setPick(v.key)}
                className={cn("amb-tab", pick === v.key && "active")}
              >
                {v.label}
              </button>
            ))}
          </div>
        )}
        <div className="rounded-2xl bg-white p-4 text-[14.5px] leading-[1.55] whitespace-pre-wrap">
          {text}
        </div>
        {pick === "parents" && (
          <p className="mt-2 text-[12.5px] text-muted">
            Parents often pay, or help. Send them this so they&apos;ve got the facts, not just
            &ldquo;can I go to {destination}?&rdquo;
          </p>
        )}
        <div className="mt-4 grid gap-2">
          <a
            href={whatsappShare(text)}
            target="_blank"
            rel="noreferrer"
            className="amb-btn amb-btn-amber amb-btn-lg w-full"
            onClick={() => {
              onShared();
              onClose();
            }}
          >
            <MessageCircle className="h-5 w-5" /> Send on WhatsApp
          </a>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              className="amb-btn amb-btn-line"
              onClick={async () => {
                if (await copyText(text)) {
                  toast.success("Copied");
                  onShared();
                  onClose();
                }
              }}
            >
              <Copy className="h-4 w-4" /> Copy the words
            </button>
            <button
              type="button"
              className="amb-btn amb-btn-line"
              onClick={async () => {
                if (canShare) {
                  try {
                    await navigator.share({ text, url });
                    onShared();
                    onClose();
                  } catch {
                    // they closed the share sheet
                  }
                } else if (await copyText(url)) {
                  toast.success("Link copied");
                  onShared();
                  onClose();
                }
              }}
            >
              <Link2 className="h-4 w-4" /> {canShare ? "More apps" : "Copy the link"}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
