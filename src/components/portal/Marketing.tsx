import { useEffect, useState, type ReactNode } from "react";

import { PageHead } from "@/components/portal/amb";
import { CopyBtn } from "@/components/concierge/Reply";
import {
  Empty,
  Icon,
  Panel,
  PanelHeader,
  Pending,
  SkeletonLines,
  Tag,
} from "@/components/desk/kit";
import { AnnounceVideo } from "@/components/portal/AnnounceVideo";
import { BringEveryone } from "@/components/portal/BringEveryone";
import { CampusPoster } from "@/components/portal/CampusPoster";
import { HowTripWorks } from "@/components/portal/HowTripWorks";
import { InfoPack } from "@/components/portal/InfoPack";
import { PushCarousel } from "@/components/portal/PushCarousel";
import { GiveawayClips } from "@/components/portal/GiveawayClips";
import {
  ChatStories,
  ChristmasGiveawayStories,
  ChristmasStories,
  LiveStories,
  PostToday,
  ReelRecipes,
  RevealSeries,
  SelfieStories,
} from "@/components/portal/StoryKit";
import { TripCarousel } from "@/components/portal/TripCarousel";
import { TripReels } from "@/components/portal/TripReels";
import { TodaysShort, VideoLibrary } from "@/components/portal/VideoLibrary";
import { useAmbassadorFirstName, useTripPage } from "@/components/portal/data";
import { uniShort, useMyUni, useRegion } from "@/components/portal/useMyUni";
import {
  DEPOSIT_PENCE,
  FRIEND_DISCOUNT_PENCE,
  LADDER,
  PRIVATE_SALE,
  creatorFor,
  doubleWeek,
  entryValue,
  gbp,
  inLaunchWeek,
  itineraryFor,
  longDate,
  nextDraws,
  christmasTrip,
  referralValue,
} from "@/lib/student/shared";

import { christmasSeason, selfieStories, storyKit, storyOfTheDay, type KitTrip } from "@/lib/story-kit";

export const GUIDE_PDF = "/ambassador/Mad-Monkey-Ambassador-Guide.pdf";
const NOT_INSTAGRAM =
  "This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.";

type Post = { title: string; where: string; text: string };

/** Ready-to-post copy for the giveaway and the uni trip, filled in with their uni's links and numbers, plus the guide.
 *  A creator (Amber, not at a uni) gets their own set, in their voice: their trip, their crew, anyone 18+. */
export function MarketingTab({ demo }: { demo?: boolean | undefined }) {
  const { q: uniQ, uni, signedIn } = useMyUni(demo);
  const { region } = useRegion(demo);
  const tripQ = useTripPage(uni, demo);
  const { first } = useAmbassadorFirstName(demo);

  const header = (
    <PageHead
      eyebrow="Ready to post"
      title="Made for you. Just post it."
      sub="Videos, posts, stories and messages ready to go, with your links already in. Save, copy, post."
    />
  );
  if (!signedIn)
    return (
      <div className="space-y-5">
        {header}
        <Panel>
          <Empty
            text="No ambassador signed in"
            hint="Sign in as an ambassador, or open the demo."
          />
        </Panel>
      </div>
    );
  if (uni === undefined || (uni?.slug && tripQ.isPending))
    return (
      <div className="space-y-5">
        {header}
        <Pending query={[uniQ, tripQ]}>
          <Panel>
            <div className="p-4">
              <SkeletonLines rows={6} />
            </div>
          </Panel>
        </Pending>
      </div>
    );

  const origin = window.location.origin;
  const creator = creatorFor(uni?.slug)?.name ?? null;
  const short = creator ?? (uni ? uniShort(uni) : "your uni");
  const win = uni?.slug && uni.giveaway_live ? `${origin}/win/${uni.slug}` : null;
  const data = tripQ.data;
  const trip =
    data?.trip && data.spots && data.weekly
      ? {
          ...data.trip,
          spots: data.spots,
          weekly: data.weekly,
          url: `${origin}/trip/${data.trip.slug}`,
        }
      : null;
  const draws = nextDraws();
  // The Christmas Trip Giveaway, 3 to 24 December, drawn on Christmas Day (giveaway.ts christmasTrip).
  const xmas = christmasTrip();
  // Launch week, or the giveaway's own double week (its first week open): every entry counts double.
  const opened = uni?.giveaway_opened_at ?? null;
  const doubled = inLaunchWeek() || !!doubleWeek(opened);

  const ladder = LADDER.map(
    (r) => `${r.mates} mate${r.mates === 1 ? "" : "s"} = ${r.you.toLowerCase()}`,
  ).join(", ");

  // A creator's own posts: they're bringing their mates and followers, so it's "my trip" and "come with me".
  const creatorGiveaway: Post[] = win
    ? [
        {
          title: "Bio link",
          where: "Instagram and TikTok bio",
          text: xmas
            ? `${xmas.hook} 🎄 Any Mad Monkey trip you like, drawn ${xmas.drawnShort}. Free to enter ↓\n${win}`
            : `Win a free trip to Southeast Asia 🌴 Free to enter ↓\n${win}`,
        },
        {
          title: "Story with a link sticker",
          where: "Instagram story",
          text: `I've teamed up with Mad Monkey 🐒 They're giving away a free trip every term and 7 free nights every month. Free to enter, takes 10 seconds. Link below 👇\n#ad @madmonkeyhostels ambassador\n${NOT_INSTAGRAM}`,
        },
        {
          title: "Post of the week",
          where: "Instagram post or TikTok caption",
          text: `Want to win a free trip to Southeast Asia?? 🤯 I've teamed up with Mad Monkey: they give one away every term, plus 7 free nights every month. Free to enter: link in bio. Share this to your story for +${entryValue("story", undefined, opened)} entries 🔁\n#ad #madmonkey\n${NOT_INSTAGRAM}`,
        },
        {
          title: "Draw reminder",
          where: "Story, the week of a draw",
          text: xmas
            ? `${xmas.hook} 🎄 ${xmas.name} is drawn ${xmas.drawn}: any Mad Monkey trip you like. ${xmas.refund} Free to enter: ${win}\n#ad @madmonkeyhostels ambassador\n${NOT_INSTAGRAM}`
            : `Next free trip draw is ${draws.termDate}, and 7 free nights go on ${draws.monthDate} 👀 Not in yet? It's free: ${win}\n#ad @madmonkeyhostels ambassador\n${NOT_INSTAGRAM}`,
        },
        {
          title: "Group chat",
          where: "WhatsApp and group chats",
          text: `Not a scam I promise 😂 I've teamed up with Mad Monkey and they're giving away a free trip to SE Asia every term + 7 free nights every month. Takes 10 seconds: your first name, your WhatsApp and your email: ${win}\nEvery mate who gets in on your link gets you +${referralValue(undefined, opened)} entries${doubled ? " this week" : ""}.`,
        },
      ]
    : [];

  const creatorTrip: Post[] = trip
    ? [
        {
          title: "Trip announcement",
          where: "Instagram post or TikTok caption",
          text: `I'm going to ${trip.destination} and I'm taking a crew 🔥 ${trip.days} days: ${trip.route.join(" → ")}. From ${longDate(new Date(`${trip.departs}T00:00:00Z`))}. ${gbp(DEPOSIT_PENCE)} holds your spot, the rest is ${trip.weekly.hook}. Only ${trip.spots.tiles} spots. Come with me: link in bio.\n#ad @madmonkeyhostels ambassador`,
        },
        {
          title: "Who's in?",
          where: "Instagram post, TikTok or story",
          text: `Building my crew for ${trip.destination} 🌴 ${trip.days} days, ${trip.route.join(" → ")}. Comment "IN" if you're coming and I'll send you the link 👀\n#ad @madmonkeyhostels ambassador`,
        },
        ...(trip.spots.remaining > 0
          ? [
              {
                title: "Spots going",
                where: "Story with a link sticker",
                text: `${spotsWord(trip.spots.remaining)} left on my ${trip.destination} trip 👀 A spot's gone the moment a deposit clears. ${gbp(DEPOSIT_PENCE)} holds yours: ${trip.url}\n#ad @madmonkeyhostels ambassador`,
              },
            ]
          : []),
        {
          title: "Bring your mates",
          where: "Story or post",
          text: `Coming to ${trip.destination} with me? Bring your mates: every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off, and you climb the ladder: ${ladder}. Whoever brings the most goes free 🏆\n#ad @madmonkeyhostels ambassador`,
        },
        {
          title: "Group chat",
          where: "WhatsApp and group chats",
          text: `Who's coming to ${trip.destination} with me 🌴 ${trip.days} days, ${trip.route.join(" → ")}. Beds, transfers, parties and activities all in, flights not. ${gbp(DEPOSIT_PENCE)} to hold a spot then ${trip.weekly.hook}. ${trip.url}`,
        },
      ]
    : [];

  const giveaway: Post[] = creator
    ? creatorGiveaway
    : win
      ? [
          {
            title: "Bio link",
            where: "Instagram and TikTok bio",
            text: xmas
            ? `${xmas.hook} 🎄 Any Mad Monkey trip you like, drawn ${xmas.drawnShort}. Free to enter ↓\n${win}`
            : `Win a free trip to Southeast Asia 🌴 Free to enter ↓\n${win}`,
          },
          {
            title: "Story with a link sticker",
            where: "Instagram story",
            text: `${short} students: Mad Monkey are giving away a free trip every term and 7 free nights every month 🌴 Free to enter, takes 10 seconds. Link below 👇\n#ad @madmonkeyhostels ambassador\n${NOT_INSTAGRAM}`,
          },
          {
            title: "Post of the week",
            where: "Instagram post or TikTok caption",
            text: `Free trip to Southeast Asia for ${short} students?? 🤯 Mad Monkey are giving one away every term, plus 7 free nights every month. Free to enter: link in bio. Share this to your story for +${entryValue("story", undefined, opened)} entries 🔁\n#ad #madmonkey #${short.toLowerCase().replace(/\s+/g, "")}\n${NOT_INSTAGRAM}`,
          },
          {
            title: "Draw reminder",
            where: "Story, the week of a draw",
            text: xmas
            ? `${xmas.hook} 🎄 ${xmas.name} is drawn ${xmas.drawn}: any Mad Monkey trip you like. ${xmas.refund} Free to enter: ${win}\n#ad @madmonkeyhostels ambassador\n${NOT_INSTAGRAM}`
            : `Next free trip draw is ${draws.termDate}, and 7 free nights go on ${draws.monthDate} 👀 Not in yet? It's free: ${win}\n#ad @madmonkeyhostels ambassador\n${NOT_INSTAGRAM}`,
          },
          {
            title: "Group chat",
            where: "WhatsApp, society and flat chats",
            text: `Not a scam I promise 😂 Mad Monkey are giving ${short} students a free trip to SE Asia every term + 7 free nights every month. Takes 10 seconds: your first name, your WhatsApp and your email: ${win}\nEvery mate who gets in on your link gets you +${referralValue(undefined, opened)} entries${doubled ? " this week" : ""}.`,
          },
        ]
      : [];

  // A private-sale trip (Thailand) is sold in private chats only: Mad Monkey can't advertise it, so no captions.
  const privateSale = !!trip && PRIVATE_SALE.has(trip.destination);
  const tripPosts: Post[] = privateSale
    ? []
    : creator
      ? creatorTrip
      : trip
        ? [
            {
              title: "Trip launch",
              where: "Instagram post or TikTok caption",
              text: `${short}'s end-of-year trip is HERE 🔥 ${trip.days} days in ${trip.destination}: ${trip.route.join(" → ")}. From ${longDate(new Date(`${trip.departs}T00:00:00Z`))}. ${gbp(DEPOSIT_PENCE)} holds your spot, the rest is ${trip.weekly.hook}. Only ${trip.spots.tiles} spots. Link in bio.\n#ad @madmonkeyhostels ambassador`,
            },
            ...(trip.spots.remaining > 0
              ? [
                  {
                    title: "Spots going",
                    where: "Story with a link sticker",
                    text: `${spotsWord(trip.spots.remaining)} left on the ${short} ${trip.destination} trip 👀 A spot's gone the moment a deposit clears. ${gbp(DEPOSIT_PENCE)} holds yours: ${trip.url}\n#ad @madmonkeyhostels ambassador`,
                  },
                ]
              : []),
            {
              title: "Bring your mates",
              where: "Story or post",
              text: `Booking ${short}'s ${trip.destination} trip with mates? Every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off, and you climb the ladder: ${ladder}. Whoever brings the most goes free 🏆\n#ad @madmonkeyhostels ambassador`,
            },
            {
              title: "Group chat",
              where: "WhatsApp, society and flat chats",
              text: `Who's coming to ${trip.destination} 🌴 ${short}'s end-of-year trip: ${trip.days} days, ${trip.route.join(" → ")}. Beds, transfers, parties and activities all in, flights not. ${gbp(DEPOSIT_PENCE)} to hold a spot then ${trip.weekly.hook}. ${trip.url}`,
            },
          ]
        : [];

  // The story kit at the top (StoryKit.tsx): made for their own trip, never for a private-sale one.
  const kitTrip: KitTrip | null =
    trip && !privateSale
      ? {
          uni: short,
          creator: !!creator,
          destination: trip.destination,
          days: trip.days,
          route: trip.route,
          departs: trip.departs,
          price: gbp(trip.price_pence),
          weeklyLabel: trip.weekly.label,
          weekly: trip.weekly.hook,
          underTen: trip.weekly.underATenner,
          spotsLeft: trip.spots.remaining,
          spotsTotal: trip.spots.tiles,
          sold: trip.spots.sold,
          url: trip.url,
          first,
          itinerary: itineraryFor({ destination: trip.destination, itinerary_key: trip.itinerary_key }),
          avoidDrinks: region === "US",
          giveawayUrl: win,
        }
      : null;
  const kit = kitTrip ? storyKit(kitTrip, null) : null;
  // Their trip, as the video captions need it.
  const libraryTrip = trip
    ? { url: trip.url, destination: trip.destination, weekly: trip.weekly.hook }
    : null;

  return (
    <div className="space-y-5">
      {header}

      <JumpRow />

      {kit && kitTrip && (
        <Jump id="rtp-today" label="Post today">
          <PostToday story={storyOfTheDay(kit)} link={kitTrip.url} demo={demo} />
        </Jump>
      )}

      {/* The Christmas Trip Giveaway push, 12 to 25 December, while their giveaway is live (story-kit.ts giveawayPush). */}
      {kit && kitTrip && win && kit.push.length > 0 && (
        <Jump id="rtp-win" label="Christmas giveaway">
          <ChristmasGiveawayStories
            stories={kit.push}
            link={kitTrip.url}
            drawn={christmasTrip()?.drawn ?? "Christmas Day"}
            demo={demo}
          >
            <GiveawayClips win={win} />
          </ChristmasGiveawayStories>
        </Jump>
      )}

      <Jump id="rtp-short" label="Today's short">
        <TodaysShort uni={short} creator={!!creator} win={win} trip={libraryTrip} />
      </Jump>

      {kit && kitTrip && (
        <>
          {christmasSeason() && (
            <Jump id="rtp-xmas" label="Christmas">
              <ChristmasStories twelve={kit.twelve} more={kit.christmas} link={kitTrip.url} demo={demo} />
            </Jump>
          )}
          <Jump id="rtp-chats" label="Start chats">
            <ChatStories stories={kit.chat} link={kitTrip.url} demo={demo} />
          </Jump>
          <Jump id="rtp-reveal" label="The Reveal">
            <RevealSeries stories={kit.reveal} link={kitTrip.url} demo={demo} />
          </Jump>
          <Jump id="rtp-selfie" label="Your face">
            <SelfieStories build={(photo) => selfieStories(kitTrip, photo)} link={kitTrip.url} demo={demo} />
          </Jump>
          <Jump id="rtp-live" label="Numbers">
            <LiveStories stories={kit.live} link={kitTrip.url} demo={demo} />
          </Jump>
          <Jump id="rtp-recipes" label="Reel recipes">
            <ReelRecipes recipes={kit.reels} />
          </Jump>
          <h2 className="amb-title pt-4 text-[22px] sm:text-[26px] text-ink">More to post</h2>
        </>
      )}

      <Jump id="rtp-week" label="This week">
        <PushCarousel demo={demo} />
      </Jump>

      <Jump id="rtp-carousels" label="Carousels">
        <TripCarousel trip={trip} uni={short} />
      </Jump>

      <Jump id="rtp-reels" label="Reels">
        <TripReels trip={trip} uni={short} />
      </Jump>

      <Jump id="rtp-how" label="Trip video">
        <HowTripWorks trip={trip} uni={short} />
      </Jump>

      <Jump id="rtp-pack" label="Info pack">
        <InfoPack trip={trip} uni={short} />
      </Jump>

      <Jump id="rtp-stories" label="Trip stories">
        <BringEveryone trip={trip} uni={short} />
      </Jump>

      {/* Posters go up around campus: not for a creator. */}
      {!creator && (
        <Jump id="rtp-poster" label="Poster">
          <CampusPoster trip={trip} uni={short} />
        </Jump>
      )}

      <Jump id="rtp-guide" label="Guide">
        <Panel tour="guide-pdf">
          <div className="p-4 flex items-center gap-4 flex-wrap">
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold text-ink">The ambassador guide</div>
              <div className="text-[13px] text-secondary">
                The giveaway, the trip, the mates ladder and your four things every week, on one
                page.
              </div>
            </div>
            <a
              href={GUIDE_PDF}
              target="_blank"
              rel="noreferrer"
              className="btn-base h-9 px-4 rounded-full bg-ink text-white text-[13px] hover:opacity-90"
            >
              Open the PDF <Icon name="external" className="w-3.5 h-3.5" />
            </a>
          </div>
        </Panel>
      </Jump>

      <Jump id="rtp-announce" label="Announce it">
        <AnnounceVideo uni={short} />
      </Jump>

      <Jump id="rtp-videos" label="Videos">
        <VideoLibrary
          uni={short}
          creator={!!creator}
          win={win}
          trip={libraryTrip}
          region={region}
        />
      </Jump>

      <p className="text-[12.5px] text-muted">
        Keep the &quot;#ad&quot; on anything you post: it&apos;s the law for paid promotion.
        Giveaway posts also need the Instagram line.
      </p>

      <div
        id="rtp-captions"
        data-jump="Captions"
        className="scroll-mt-36 grid grid-cols-1 min-[900px]:grid-cols-2 gap-5 items-start"
      >
        <Section
          title="Giveaway"
          posts={giveaway}
          empty={`${creator ? "Your" : `${short}'s`} giveaway isn't live yet. Posts appear here when it is.`}
        />
        <Section
          title={creator ? "Your trip" : "Uni trip"}
          posts={tripPosts}
          empty={
            privateSale && trip
              ? `${trip.destination} is sold in private chats only for now, so there's nothing to post about it. When someone asks, the Concierge gives you the details and the link.`
              : `${creator ? "Your" : `${short}'s`} trip isn't on sale yet. Posts appear here when it is.`
          }
        />
      </div>
    </div>
  );
}

function Section({ title, posts, empty }: { title: string; posts: Post[]; empty: string }) {
  return (
    <div className="space-y-3">
      <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
      {!posts.length ? (
        <Panel>
          <Empty text="Nothing yet" hint={empty} />
        </Panel>
      ) : (
        posts.map((p) => (
          <Panel key={p.title}>
            <PanelHeader title={p.title} right={<CopyBtn text={p.text} />} />
            <div className="p-4 space-y-2">
              <Tag tone="muted" dot={false}>
                {p.where}
              </Tag>
              <p className="text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap">{p.text}</p>
            </div>
          </Panel>
        ))
      )}
    </div>
  );
}

/** One part of the page, with an anchor the jump row can scroll to. Empty parts (nothing made yet) get no chip. */
function Jump({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div id={id} data-jump={label} className="scroll-mt-36">
      {children}
    </div>
  );
}

/** "Jump to": a chip for each part of the page that has something in it, so nobody scrolls past twelve sections. */
function JumpRow() {
  const [items, setItems] = useState<{ id: string; label: string }[]>([]);
  useEffect(() => {
    let last = "";
    const scan = () => {
      const found = [...document.querySelectorAll<HTMLElement>("[data-jump]")]
        .filter((e) => e.offsetHeight > 0)
        .map((e) => ({ id: e.id, label: e.dataset["jump"] ?? "" }));
      const key = found.map((f) => f.id).join(",");
      if (key !== last) {
        last = key;
        setItems(found);
      }
    };
    scan();
    const main = document.querySelector("main");
    const mo = main ? new MutationObserver(scan) : null;
    if (main && mo) mo.observe(main, { childList: true, subtree: true });
    return () => mo?.disconnect();
  }, []);
  if (items.length < 3) return null;
  return (
    <nav aria-label="Jump to" className="amb-tabs -mx-4 px-4 sm:mx-0 sm:px-0">
      {items.map((i) => (
        <a
          key={i.id}
          href={`#${i.id}`}
          className="amb-tab"
          onClick={(e) => {
            e.preventDefault();
            document.getElementById(i.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
        >
          {i.label}
        </a>
      ))}
    </nav>
  );
}

/** "27 spots" or "1 spot". */
function spotsWord(n: number) {
  return `${n} ${n === 1 ? "spot" : "spots"}`;
}
