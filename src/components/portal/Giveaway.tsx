import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { PageHead } from "@/components/portal/amb";
import { useState } from "react";

import { LinkCard } from "@/components/concierge/Reply";
import {
  Btn,
  Empty,
  Icon,
  Panel,
  PanelHeader,
  Pending,
  SkeletonRows,
  SkeletonStats,
  Stat,
  Tag,
  Tip,
} from "@/components/desk/kit";
import { download } from "@/components/giveaway/common";
import { QrCode, qrSvg } from "@/components/mm/QrCode";
import { LaunchGraphics } from "@/components/portal/LaunchGraphics";
import { StoryStudio } from "@/components/portal/StoryStudio";
import { giveawayStatsQuery, type GiveawayStats } from "@/components/portal/data";
import { uniShort, useMyUni } from "@/components/portal/useMyUni";
import { studentApi } from "@/lib/student/api";
import {
  cleanSource,
  creatorFor,
  doubleWeek,
  entryValue,
  inLaunchWeek,
  nextDraws,
  shortDate,
} from "@/lib/student/shared";

type Stats = GiveawayStats;

const SPOTS = [
  ["library", "Library"],
  ["su", "SU"],
  ["halls", "Halls"],
  ["gym", "Gym"],
  ["story", "Your story"],
  ["bio", "Your bio"],
] as const;

/** The ambassador's uni giveaway: their link, poster codes, and who's signed up (first names and Instagram). */
export function GiveawayTab({ demo }: { demo?: boolean | undefined }) {
  const { q: uniQ, uni, signedIn } = useMyUni(demo);
  const live = !!uni?.slug && !!uni.giveaway_live;

  // The demo shows the uni's real numbers with example people, never real students (data.ts).
  const statsQ = useQuery({ ...giveawayStatsQuery(uni, demo), enabled: live });

  const standingsQ = useQuery({
    queryKey: ["uni-standings"],
    enabled: live,
    queryFn: () => studentApi.standings(),
    refetchInterval: 120_000,
  });

  const header = (
    <PageHead
      eyebrow="Giveaway"
      title={!uni || creatorFor(uni.slug) ? "Your giveaway." : "Your uni's giveaway."}
      sub={
        creatorFor(uni?.slug)
          ? "Your giveaway link, over 40 ready-made stories, and who's signed up through it."
          : "Your uni's giveaway link, over 40 ready-made stories, a QR code for every poster spot, and who's signed up through it."
      }
    />
  );

  if (!signedIn)
    return (
      <div className="space-y-5">
        {header}
        <Panel>
          <Empty
            text="No ambassador signed in"
            hint="Sign in as an ambassador to see their uni's giveaway, or open the demo."
          />
        </Panel>
      </div>
    );
  if (uni === undefined)
    return (
      <div className="space-y-5">
        {header}
        <Pending query={uniQ}>
          <Panel>
            <SkeletonStats n={4} />
          </Panel>
        </Pending>
      </div>
    );
  if (!uni || !live) {
    return (
      <div className="space-y-5">
        {header}
        <Panel>
          <Empty
            text={
              uni
                ? `${creatorFor(uni.slug) ? "Your" : `${uniShort(uni)}'s`} giveaway isn't live yet`
                : "You're not linked to a uni yet"
            }
            hint="Ewan will send you the link the moment it's open. Its first week is your double week: every entry counts double, so plan to post a lot that week."
          />
        </Panel>
      </div>
    );
  }

  const base = `${window.location.origin}/win/${uni.slug}`;
  // A creator (Amber): no campus posters and no uni vs uni, and their giveaway is open to anyone 18+.
  const creator = !!creatorFor(uni.slug);
  const draws = nextDraws();
  const s = statsQ.data;

  return (
    <div className="space-y-5">
      {header}

      <Panel>
        {!s ? (
          <Pending query={statsQ}>
            <SkeletonStats n={4} />
          </Pending>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-line">
            <Stat
              label="Signed up"
              value={s.total}
              tone="violet"
              tip={
                creator
                  ? "People in the draws through your link."
                  : "Students at your uni in the draws."
              }
            />
            <Stat
              label="This week"
              value={s.week}
              tone="success"
              tip="Signed up in the last 7 days."
            />
            <Stat
              label="Mates brought in"
              value={s.mates}
              tip="Signed up on someone else's link."
            />
            <Stat
              label="Booked the trip"
              value={s.booked}
              tone="gold"
              tip="Signed up and paid a trip deposit."
            />
          </div>
        )}
      </Panel>

      {inLaunchWeek() && <LaunchGraphics link={base} />}

      <GiveawayStories demo={demo} />

      <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-5 items-start">
        <div className="space-y-5">
          <LinkCard
            label="Giveaway link"
            url={base}
            caption={<span className="text-[12px] text-muted">Put this in your bio</span>}
          />
          <Panel>
            <PanelHeader title="Next draws" />
            <div className="p-4 space-y-2 text-[13.5px]">
              <div className="flex justify-between gap-3">
                <span className="text-secondary">7 free nights</span>
                <span className="text-ink">{draws.monthDate}</span>
              </div>
              <div className="flex justify-between gap-3">
                <span className="text-secondary">A free trip ({draws.termLabel})</span>
                <span className="text-ink">{draws.termDate}</span>
              </div>
              <p className="pt-1 text-[12.5px] text-muted">
                Story your link again in the days before each draw.{" "}
                {creator ? "Everyone gets" : "Students get"} +
                {entryValue("entered", undefined, uni.giveaway_opened_at)} for getting in, +
                {entryValue("referral", undefined, uni.giveaway_opened_at)} for every mate, +
                {entryValue("follow", undefined, uni.giveaway_opened_at)} for following us and +
                {entryValue("story", undefined, uni.giveaway_opened_at)} for sharing the post of the
                week
                {inLaunchWeek()
                  ? " (launch week: all doubled)"
                  : doubleWeek(uni.giveaway_opened_at)
                    ? ` (your double week: all doubled until ${doubleWeek(uni.giveaway_opened_at)!.label})`
                    : ""}
                .
              </p>
            </div>
          </Panel>
          {!creator && <Posters base={base} slug={uni.slug!} sources={s?.sources} />}
        </div>

        <div className="space-y-5">
          {!creator && (
            <Panel>
              <PanelHeader
                title={`Uni vs uni: ${standingsQ.data?.monthName ?? "this month"}`}
                tip="New sign-ups at each uni this month. The uni on top at the end of the month wins bragging rights."
              />
              {!standingsQ.data ? (
                <Pending query={standingsQ}>
                  <SkeletonRows rows={4} />
                </Pending>
              ) : (
                standingsQ.data.rows.slice(0, 8).map((r, i) => (
                  <div key={r.slug} className={`row ${r.slug === uni?.slug ? "bg-surface-2" : ""}`}>
                    <span className="w-6 text-[12px] text-muted tabular-nums">{i + 1}</span>
                    <span className="flex-1 text-[13.5px] text-ink">
                      {r.short}
                      {r.slug === uni?.slug ? " (you)" : ""}
                    </span>
                    <span className="text-[13px] font-semibold tabular-nums text-ink">
                      {r.signups}
                    </span>
                  </div>
                ))
              )}
            </Panel>
          )}

          <Panel>
            <PanelHeader
              title="Most mates brought in"
              tip="Confirmed mates on their link. Give the top few a shout-out."
            />
            {!s ? (
              <Pending query={statsQ}>
                <SkeletonRows rows={4} />
              </Pending>
            ) : !s.leaders.length ? (
              <Empty text="No mates yet" hint="The first person to bring a mate tops this." />
            ) : (
              s.leaders.map((l, i) => (
                <div key={i} className="row">
                  <span className="w-6 text-[12px] text-muted tabular-nums">{i + 1}</span>
                  <span className="flex-1 text-[13.5px] text-ink">{l.name ?? "Someone"}</span>
                  <span className="text-[13px] font-semibold tabular-nums text-ink">{l.mates}</span>
                </div>
              ))
            )}
          </Panel>

          <Panel>
            <PanelHeader
              title="Recent sign-ups"
              tip="First names and Instagram. Students signed up to Mad Monkey, so their numbers and emails stay with Ewan."
              right={
                <Link
                  to={demo ? "/demo/crew" : "/portal/crew"}
                  className="text-[12.5px] font-bold text-[#0B6B60]"
                >
                  Say hi in Crew →
                </Link>
              }
            />
            {!s ? (
              <Pending query={statsQ}>
                <SkeletonRows rows={6} />
              </Pending>
            ) : !s.recent.length ? (
              <Empty text="Nobody yet" hint="Put the link in your bio and story it." />
            ) : (
              <div className="max-h-[480px] overflow-y-auto">
                {s.recent.map((r, i) => (
                  <div key={i} className="row">
                    <span className="flex-1 min-w-0 truncate text-[13.5px] text-ink">
                      {r.name ?? "Someone"}
                      {r.instagram && (
                        <span className="ml-1.5 text-[12px] text-muted">@{r.instagram}</span>
                      )}
                    </span>
                    {r.booked && <Tag tone="success">Booked trip</Tag>}
                    {r.source && <span className="text-[12px] text-muted">{r.source}</span>}
                    <span className="text-[12px] text-muted tabular-nums w-14 text-right">
                      {shortDate(new Date(r.at))}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
}

/** The giveaway's ready-made stories: a gallery in rows by kind, each filled in with their uni, link and draw dates. */
function GiveawayStories({ demo }: { demo?: boolean | undefined }) {
  const [story, setStory] = useState("gw-its-live");
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-[15px] font-semibold text-ink">Stories for your giveaway</h2>
        <p className="text-[13px] text-secondary">
          Ready to post, with your link and the draw dates already in. Tap one, change the photo if
          you like, save it and post it with the sticker it says. Swipe each row for more.
        </p>
      </div>
      <StoryStudio demo={demo} template={story} onTemplate={setStory} set="giveaway" />
    </section>
  );
}

/** One QR code per spot, so everyone who scans it is tagged with where they saw it. */
function Posters({
  base,
  slug,
  sources,
}: {
  base: string;
  slug: string;
  sources: Stats["sources"] | undefined;
}) {
  const [spot, setSpot] = useState<string>("library");
  const src = cleanSource(spot);
  const url = `${base}${src ? `?src=${src}` : ""}`;
  const count = (k: string) => sources?.find((x) => x.source === k)?.n ?? 0;

  return (
    <Panel>
      <PanelHeader
        title="Poster QR codes"
        tip="Print one per spot. Every scan is tagged, so you can see which spots work."
      />
      <div className="p-4 space-y-4">
        <div className="flex flex-wrap gap-1.5">
          {SPOTS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setSpot(k)}
              className={`text-[12.5px] rounded-full px-3 h-7 ${spot === k ? "bg-ink text-white" : "bg-surface-2 text-secondary hover:bg-surface-3"}`}
            >
              {label}
              {sources ? ` · ${count(k)}` : ""}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <div className="rounded-xl sq bg-white p-2 border border-line">
            <QrCode value={url} size={132} label={`QR code for ${url}`} light="#ffffff" />
          </div>
          <div className="min-w-0 space-y-2">
            <div className="mono text-ink break-all text-[12.5px]">
              {url.replace(/^https?:\/\//, "")}
            </div>
            <Tip text="An SVG prints sharp at any size." align="left">
              <Btn
                size="sm"
                variant="primary"
                onClick={async () =>
                  download(
                    `poster-${slug}-${src ?? "general"}.svg`,
                    await qrSvg(url),
                    "image/svg+xml",
                  )
                }
              >
                <Icon name="qr" className="w-3.5 h-3.5" />
                Download
              </Btn>
            </Tip>
            <a
              href={`/win/${slug}/poster${src ? `?src=${src}` : ""}`}
              target="_blank"
              rel="noreferrer"
              className="btn-base border-line-strong bg-surface text-ink hover:bg-surface-2 h-7 px-2.5 text-[12.5px]"
            >
              Print poster <Icon name="external" className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </Panel>
  );
}
