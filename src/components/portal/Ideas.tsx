import { useEffect, useMemo, useState } from "react";

import { PageHead } from "@/components/portal/amb";
import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Panel, PanelHeader, Segmented, Tag, cn } from "@/components/desk/kit";
import { DownloadWeek } from "@/components/portal/DownloadWeek";
import { HookGenerator } from "@/components/portal/HookGenerator";
import { LaunchWeek } from "@/components/portal/LaunchWeek";
import { ReadyToPost } from "@/components/portal/ReadyToPost";
import { RegionSwitch } from "@/components/portal/RegionSwitch";
import { StoryStudio, useStudioData } from "@/components/portal/StoryStudio";
import { StreakBar, usePostLog } from "@/components/portal/Streak";
import { SwipeIdeas } from "@/components/portal/SwipeIdeas";
import { TrendsPanel } from "@/components/portal/Trends";
import { useRegion } from "@/components/portal/useMyUni";
import {
  CONTENT_IDEAS,
  STICKER_LABEL,
  STORY_IDEAS,
  planWeek,
  weekPlan,
  type ContentIdea,
  type IdeaFor,
  type Platform,
  type StoryIdea,
} from "@/lib/content-ideas";
import { LAUNCH_DAYS, launchDayLabel, launchState } from "@/lib/launch";
import { MM_EVENTS } from "@/lib/mm-events";
import { startTour } from "@/lib/tours";
import { forRegion } from "@/lib/region";
import type { StudioData } from "@/lib/story-templates";
import { daysUntil, drawDate, nextDraws } from "@/lib/student/shared";

// Saved, posted and this week's ticks live in this browser only, like a bookmark. Wrapped: storage can be blocked.
const KEY = "mm-ideas";
const PLAN_KEY = "mm-plan";
type Marks = { saved: string[]; posted: string[] };
function load(): Marks {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Marks | null;
    return v && Array.isArray(v.saved) && Array.isArray(v.posted) ? v : { saved: [], posted: [] };
  } catch {
    return { saved: [], posted: [] };
  }
}
function save(m: Marks) {
  try {
    localStorage.setItem(KEY, JSON.stringify(m));
  } catch {
    // keeps working for this visit
  }
}
/** The week we're in, counted from a Monday, so the plan changes every Monday (the Concierge counts the same way). */
const WEEK = () => planWeek();
function loadPlan(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(PLAN_KEY) ?? "null") as {
      week: number;
      done: string[];
    } | null;
    return v && v.week === WEEK() && Array.isArray(v.done) ? v.done : [];
  } catch {
    return [];
  }
}
function savePlan(done: string[]) {
  try {
    localStorage.setItem(PLAN_KEY, JSON.stringify({ week: WEEK(), done }));
  } catch {
    // keeps working for this visit
  }
}

type View = "launch" | "swipe" | "ideas" | "studio" | "plan";
type IgKind = "feed" | "stories";
type Filter = "all" | IdeaFor | "saved";
const KINDS: IdeaFor[] = ["Giveaway", "Uni trip", "Competition", "Any trip"];
const MEDIA_LABEL = { video: "Video", carousel: "Carousel", photo: "Photo post" } as const;
const igLabel = (i: ContentIdea) =>
  i.media === "video" ? "Reel" : i.media === "carousel" ? "Carousel" : "Photo post";

/** Content ideas: a posting streak, Swipe (one idea at a time), TikTok, Instagram posts and reels, Instagram stories,
 *  each ready to post with a video and a design, a studio that makes the graphics, and a weekly plan to download. */
export function IdeasTab({ demo }: { demo?: boolean | undefined }) {
  const { region, setRegion, canSwitch } = useRegion(demo);
  const { data } = useStudioData(demo);
  const posts = usePostLog(demo);
  const [marks, setMarks] = useState<Marks>({ saved: [], posted: [] });
  const [done, setDone] = useState<string[]>([]);
  useEffect(() => {
    setMarks(load());
    setDone(loadPlan());
  }, []);
  // Until the giveaway's launch week is over, its plan is the first thing they see.
  const launching = launchState().phase !== "over";
  const [view, setView] = useState<View>(launching ? "launch" : "swipe");
  const [platform, setPlatform] = useState<Platform>("instagram");
  const [igKind, setIgKind] = useState<IgKind>("feed");
  const [filter, setFilter] = useState<Filter>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [studioTemplate, setStudioTemplate] = useState("trip-live");

  function setMark(list: keyof Marks, id: string, on: boolean) {
    setMarks((m) => {
      const next = {
        ...m,
        [list]: on ? [...m[list].filter((x) => x !== id), id] : m[list].filter((x) => x !== id),
      };
      save(next);
      return next;
    });
    // Marking an idea posted counts towards today's streak.
    if (list === "posted") void (on ? posts.log(`idea:${id}`) : posts.unlog(`idea:${id}`));
  }
  function toggle(list: keyof Marks, id: string) {
    setMark(list, id, !marks[list].includes(id));
  }
  function tick(id: string) {
    const on = !done.includes(id);
    const next = on ? [...done, id] : done.filter((x) => x !== id);
    setDone(next);
    savePlan(next);
    void (on ? posts.log(`plan:${id}`) : posts.unlog(`plan:${id}`));
  }
  function makeGraphic(template: string) {
    setStudioTemplate(template);
    setOpen(null);
    setView("studio");
  }

  const feed = useMemo(() => forRegion(CONTENT_IDEAS, region), [region]);
  const stories = useMemo(() => forRegion(STORY_IDEAS, region), [region]);
  const week = WEEK();
  const plan = useMemo(() => weekPlan(week, region), [week, region]);
  const idea = feed.find((i) => i.id === open) ?? null;
  const story = stories.find((i) => i.id === open) ?? null;
  // Swipe's deck: posts and story sets taken in turn, starting somewhere new each week, the picks first.
  const deck = useMemo(() => {
    const turn = <T,>(list: T[]) => {
      const at = list.length ? (week * 5) % list.length : 0;
      return [...list.slice(at), ...list.slice(0, at)];
    };
    const a = turn(feed);
    const b = turn(stories);
    const mixed = Array.from({ length: Math.max(a.length, b.length) }, (_, i) => [a[i], b[i]])
      .flat()
      .filter((x) => !!x) as (ContentIdea | StoryIdea)[];
    return [...mixed.filter((i) => i.is_pick), ...mixed.filter((i) => !i.is_pick)];
  }, [feed, stories, week]);

  const showStories = platform === "instagram" && igKind === "stories";
  const list: (ContentIdea | StoryIdea)[] = showStories
    ? stories
    : feed.filter((i) => i.platforms.includes(platform));
  const kinds = KINDS.filter((k) => list.some((i) => i.for.includes(k)));
  const shown = list.filter((i) =>
    filter === "all"
      ? true
      : filter === "saved"
        ? marks.saved.includes(i.id)
        : i.for.includes(filter),
  );

  const header = (
    <div className="space-y-4">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <PageHead
          eyebrow="Content ideas"
          title="What to post."
          sub="What to post, how to make it, and the graphics to post it with. Always portrait: film vertical, and stories, Reels and TikToks are full screen (1080 × 1920). An active page is a good page."
        />
        <div className="flex items-center gap-2 flex-wrap">
          <Btn size="sm" variant="ghost" onClick={() => startTour("ideas-deep-dive")}>
            Deep dive
          </Btn>
          {canSwitch && (
            <RegionSwitch
              id="ideas"
              region={region}
              onChange={(r) => {
                setRegion(r);
                setFilter("all");
              }}
            />
          )}
          <Segmented
            id="ideas-view"
            tour="ideas-views"
            value={view}
            onChange={(v) => {
              setView(v);
              setOpen(null);
            }}
            options={[
              ...(launching
                ? [
                    {
                      value: "launch" as const,
                      label: "Launch week",
                      tip: `The giveaway's launch: one job a day from ${launchDayLabel(LAUNCH_DAYS[0]!.date)} to ${launchDayLabel(LAUNCH_DAYS.at(-1)!.date)}, with the words ready.`,
                    },
                  ]
                : []),
              { value: "swipe", label: "Swipe", tip: "One idea at a time: save it or skip it." },
              { value: "ideas", label: "Ideas" },
              {
                value: "studio",
                label: "Story studio",
                tip: "Make branded story and post graphics from your live trip, giveaway and code.",
              },
              {
                value: "plan",
                label: "This week",
                tip: "A posting plan that changes every Monday, ready to download.",
              },
            ]}
          />
        </div>
      </div>
      <StreakBar log={posts} />
    </div>
  );

  if (view === "launch") {
    return (
      <div className="space-y-5">
        {header}
        <LaunchWeek demo={demo} onGraphic={makeGraphic} />
      </div>
    );
  }

  if (view === "studio") {
    return (
      <div className="space-y-5">
        {header}
        <StoryStudio demo={demo} template={studioTemplate} onTemplate={setStudioTemplate} />
      </div>
    );
  }

  if (view === "plan") {
    const count = plan.filter((p) => done.includes(`${week}-${p.day}`)).length;
    return (
      <div className="space-y-5">
        {header}
        <Panel tour="plan-list">
          <PanelHeader
            title={`This week: ${count} of 7 posted`}
            tip="Seven posts a week: four story sets and three videos or carousels. The picks change every Monday."
          />
          <div className="px-4 pt-3 pb-1">
            <div className="h-2 rounded-full bg-surface-2 overflow-hidden">
              <div
                className="h-full bg-success transition-all"
                style={{ width: `${(count / 7) * 100}%` }}
              />
            </div>
          </div>
          <div className="divide-y divide-line">
            {plan.map((p) => {
              const id = `${week}-${p.day}`;
              const ok = done.includes(id);
              return (
                <div key={id} className="px-4 py-3 flex items-center gap-3">
                  <input
                    type="checkbox"
                    aria-label={`${p.day} posted`}
                    checked={ok}
                    onChange={() => tick(id)}
                    className="h-4 w-4"
                  />
                  <span className="w-10 text-[12.5px] font-semibold text-muted">{p.day}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setView("ideas");
                      setOpen(p.id);
                      if (p.story) {
                        setPlatform("instagram");
                        setIgKind("stories");
                      } else setPlatform("instagram");
                    }}
                    className="flex-1 min-w-0 text-left"
                  >
                    <div
                      className={cn(
                        "text-[14px] text-ink truncate",
                        ok && "line-through text-muted",
                      )}
                    >
                      {p.idea}
                    </div>
                    <div className="text-[12px] text-muted">{p.label}</div>
                  </button>
                  <Tag tone={p.story ? "violet" : "gold"} dot={false}>
                    {p.story ? "Stories" : p.kind === "carousel" ? "Carousel" : "Video"}
                  </Tag>
                </div>
              );
            })}
          </div>
        </Panel>
        <DownloadWeek plan={plan} data={data} week={week} />
        <HookGenerator data={data} />
        <TrendsPanel />
        <Hooks onMake={makeGraphic} region={region} />
        <p className="text-[12.5px] text-muted">
          Can&apos;t do seven? Do four: two story sets, one video, one carousel. Posting steadily
          beats posting perfectly.
        </p>
      </div>
    );
  }

  if (idea)
    return (
      <IdeaDetail
        t={idea}
        data={data}
        backLabel={view === "swipe" ? "← Back to swipe" : "← All ideas"}
        platform={platform}
        marks={marks}
        toggle={toggle}
        back={() => setOpen(null)}
        onMake={makeGraphic}
        header={header}
      />
    );
  if (story)
    return (
      <StoryDetail
        t={story}
        data={data}
        backLabel={view === "swipe" ? "← Back to swipe" : "← All ideas"}
        marks={marks}
        toggle={toggle}
        back={() => setOpen(null)}
        onMake={makeGraphic}
        header={header}
      />
    );

  if (view === "swipe")
    return (
      <div className="space-y-5">
        {header}
        <SwipeIdeas
          deck={deck}
          saved={marks.saved}
          onSave={(id) => setMark("saved", id, true)}
          onUnsave={(id) => setMark("saved", id, false)}
          onOpen={setOpen}
          onSeeSaved={() => {
            setView("ideas");
            setFilter("saved");
          }}
          data={data}
        />
        <HookGenerator data={data} />
      </div>
    );

  return (
    <div className="space-y-5">
      {header}
      <TrendsPanel />
      <HookGenerator data={data} />
      <div className="flex items-center gap-2 flex-wrap">
        <Segmented
          id="ideas-platform"
          tour="ideas-platform"
          value={platform}
          onChange={(v) => {
            setPlatform(v);
            setFilter("all");
          }}
          options={[
            { value: "instagram", label: "Instagram" },
            { value: "tiktok", label: "TikTok" },
          ]}
        />
        {platform === "instagram" && (
          <Segmented
            id="ideas-ig"
            tour="ideas-ig"
            value={igKind}
            onChange={(v) => {
              setIgKind(v);
              setFilter("all");
            }}
            options={[
              { value: "feed", label: "Posts & Reels", tip: "Feed posts, carousels and Reels." },
              {
                value: "stories",
                label: "Stories",
                tip: "Story sets, with the sticker for each frame.",
              },
            ]}
          />
        )}
        <Segmented
          id="ideas-filter"
          tour="ideas-filter"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All" },
            ...kinds.map((k) => ({ value: k as Filter, label: k })),
            { value: "saved", label: "Saved" },
          ]}
        />
      </div>
      <Hooks onMake={makeGraphic} region={region} compact />
      <p className="text-[13px] text-muted">
        {showStories
          ? "A story set is 2 to 5 frames in a row. Post one a day: stories are where people reply, and replies are where bookings start."
          : platform === "tiktok"
            ? "The first second decides everything, so each idea has three hooks to try. Post often: you don't need a big account."
            : "Reels reward a strong first frame. Carousels get saved, and saves tell Instagram to show it to more people."}
      </p>
      {!shown.length ? (
        <Panel>
          <div className="p-6 text-center text-[13.5px] text-muted">
            Nothing saved yet. Tap Save on an idea to keep it here.
          </div>
        </Panel>
      ) : (
        <div
          data-tour="ideas-grid"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          {shown.map((t) =>
            "frames" in t ? (
              <StoryCard
                key={t.id}
                t={t}
                marks={marks}
                toggle={toggle}
                onOpen={() => setOpen(t.id)}
              />
            ) : (
              <IdeaCard
                key={t.id}
                t={t}
                platform={platform}
                marks={marks}
                toggle={toggle}
                onOpen={() => setOpen(t.id)}
              />
            ),
          )}
        </div>
      )}
    </div>
  );
}

/** What's coming up that's worth posting about: real dates, not guesses. */
function Hooks({
  onMake,
  region,
  compact,
}: {
  onMake: (template: string) => void;
  region: "UK" | "US";
  compact?: boolean;
}) {
  const now = new Date();
  const hooks: { label: string; detail: string; template?: string }[] = [];
  if (region === "UK") {
    const d = nextDraws();
    const toMonth = daysUntil(drawDate());
    if (toMonth >= 0 && toMonth <= 21)
      hooks.push({
        label: `7 free nights draw in ${toMonth} day${toMonth === 1 ? "" : "s"}`,
        detail: `${d.monthDate}. Post the draw countdown.`,
        template: "draw",
      });
  } else {
    const m = now.getMonth();
    if (m >= 9 || m === 0)
      hooks.push({
        label: "Winter break is being decided right now",
        detail: "Post the A or B graphic and ask your followers.",
        template: "winter-break",
      });
  }
  for (const e of MM_EVENTS) {
    const days = daysUntil(new Date(`${e.date}T00:00:00`));
    if (days >= 0 && days <= 45)
      hooks.push({
        label: `${e.name}, ${days === 0 ? "today" : `in ${days} days`}`,
        detail: `At ${e.at.slice(0, 3).join(", ")}${e.at.length > 3 ? " and more" : ""} Mad Monkey hostels. A reason to post what the hostels get up to.`,
      });
  }
  if (!hooks.length) return null;
  return (
    <Panel tour="ideas-hooks">
      {!compact && <PanelHeader title="Coming up: worth posting about" />}
      <div className="p-3 flex flex-wrap gap-2">
        {hooks.map((h) => (
          <div key={h.label} className="rounded-xl sq bg-surface-2 px-3 py-2 max-w-[360px]">
            <div className="text-[13px] font-medium text-ink">{h.label}</div>
            <div className="text-[12px] text-muted">{h.detail}</div>
            {h.template && (
              <button
                type="button"
                onClick={() => onMake(h.template!)}
                className="mt-1 text-[12px] font-medium text-violet hover:underline"
              >
                Make the graphic →
              </button>
            )}
          </div>
        ))}
      </div>
    </Panel>
  );
}

type MarksProps = { marks: Marks; toggle: (l: keyof Marks, id: string) => void };

function Actions({ id, marks, toggle }: { id: string } & MarksProps) {
  const saved = marks.saved.includes(id);
  const posted = marks.posted.includes(id);
  return (
    <div className="flex gap-2" data-act data-tour="idea-actions">
      <Btn size="sm" variant={saved ? "primary" : "outline"} onClick={() => toggle("saved", id)}>
        {saved ? "Saved" : "Save"}
      </Btn>
      <Btn size="sm" variant="ghost" onClick={() => toggle("posted", id)}>
        {posted ? "Posted ✓" : "Mark posted"}
      </Btn>
    </div>
  );
}

function cardProps(onOpen: () => void, pick: boolean | undefined) {
  return {
    role: "button" as const,
    tabIndex: 0,
    onClick: (e: React.MouseEvent) => !(e.target as HTMLElement).closest("[data-act]") && onOpen(),
    onKeyDown: (e: React.KeyboardEvent) =>
      (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen()),
    className: cn(
      "rounded-xl sq border bg-surface p-4 flex flex-col gap-3 cursor-pointer hover:border-ink/30 transition-colors",
      pick ? "border-gold" : "border-line",
    ),
  };
}

function IdeaCard({
  t,
  platform,
  marks,
  toggle,
  onOpen,
}: { t: ContentIdea; platform: Platform; onOpen: () => void } & MarksProps) {
  return (
    <div {...cardProps(onOpen, t.is_pick)}>
      {t.is_pick && (
        <span className="self-start text-[11px] font-semibold uppercase tracking-wide text-gold-ink">
          ⚡ If you only make one today
        </span>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] uppercase tracking-wide text-muted">
          {platform === "instagram" ? igLabel(t) : MEDIA_LABEL[t.media]}
        </span>
        <div className="flex gap-1 flex-wrap justify-end">
          {t.for.map((f) => (
            <Tag key={f} tone="violet" dot={false}>
              {f}
            </Tag>
          ))}
        </div>
      </div>
      <p className="text-[16px] font-semibold leading-snug text-ink">{t.name}</p>
      <div className="flex flex-wrap gap-1.5">
        {t.effort_tags.map((e) => (
          <span
            key={e}
            className="text-[11.5px] rounded-full bg-surface-2 px-2 h-6 inline-flex items-center text-secondary"
          >
            {e}
          </span>
        ))}
      </div>
      <div className="mt-auto pt-1">
        <Actions id={t.id} marks={marks} toggle={toggle} />
      </div>
    </div>
  );
}

function StoryCard({
  t,
  marks,
  toggle,
  onOpen,
}: { t: StoryIdea; onOpen: () => void } & MarksProps) {
  const stickers = [
    ...new Set(t.frames.map((f) => f.sticker).filter(Boolean)),
  ] as (keyof typeof STICKER_LABEL)[];
  return (
    <div {...cardProps(onOpen, t.is_pick)}>
      {t.is_pick && (
        <span className="self-start text-[11px] font-semibold uppercase tracking-wide text-gold-ink">
          ⚡ Post this one first
        </span>
      )}
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11.5px] uppercase tracking-wide text-muted">
          Story set · {t.frames.length} frames
        </span>
        <div className="flex gap-1 flex-wrap justify-end">
          {t.for.map((f) => (
            <Tag key={f} tone="violet" dot={false}>
              {f}
            </Tag>
          ))}
        </div>
      </div>
      <p className="text-[16px] font-semibold leading-snug text-ink">{t.name}</p>
      <p className="text-[13px] text-secondary">{t.goal}</p>
      <div className="flex flex-wrap gap-1.5">
        {stickers.map((s) => (
          <span
            key={s}
            className="text-[11.5px] rounded-full bg-surface-2 px-2 h-6 inline-flex items-center text-secondary"
          >
            {STICKER_LABEL[s]}
          </span>
        ))}
      </div>
      <div className="mt-auto pt-1">
        <Actions id={t.id} marks={marks} toggle={toggle} />
      </div>
    </div>
  );
}

function Back({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      data-tour="idea-back"
      onClick={onClick}
      className="text-[13px] text-secondary hover:text-ink"
    >
      {label}
    </button>
  );
}

function IdeaDetail({
  t,
  data,
  backLabel,
  platform,
  marks,
  toggle,
  back,
  onMake,
  header,
}: {
  t: ContentIdea;
  data: StudioData | null;
  backLabel: string;
  platform: Platform;
  back: () => void;
  onMake: (template: string) => void;
  header: React.ReactNode;
} & MarksProps) {
  const note = platform === "instagram" ? t.ig : t.tt;
  const other = platform === "instagram" ? t.tt : t.ig;
  return (
    <div className="space-y-5">
      {header}
      <div className="space-y-5 max-w-[760px]">
        <Back onClick={back} label={backLabel} />
        <div data-tour="idea-head" className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11.5px] uppercase tracking-wide text-muted">
              {platform === "instagram" ? igLabel(t) : MEDIA_LABEL[t.media]}
            </span>
            {t.platforms.map((p) => (
              <Tag key={p} tone={p === platform ? "success" : "muted"} dot={false}>
                {p === "instagram" ? "Instagram" : "TikTok"}
              </Tag>
            ))}
            {t.for.map((f) => (
              <Tag key={f} tone="violet" dot={false}>
                {f}
              </Tag>
            ))}
            {t.effort_tags.map((e) => (
              <Tag key={e} tone="muted" dot={false}>
                {e}
              </Tag>
            ))}
          </div>
          <h2 className="text-[24px] font-semibold leading-tight text-ink">{t.name}</h2>
          <p className="text-[14px] leading-[1.6] text-secondary">{t.why_it_works}</p>
        </div>

        <ReadyToPost idea={t} data={data} />

        {note && (
          <Panel>
            <div className="p-4 text-[13.5px] leading-[1.6]">
              <span className="font-semibold text-ink">
                {platform === "instagram" ? "On Instagram: " : "On TikTok: "}
              </span>
              <span className="text-secondary">{note}</span>
            </div>
          </Panel>
        )}

        {t.template && (
          <Panel>
            <div className="p-4 flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[13.5px] text-ink">
                Make the picture for this in the Story studio.
              </span>
              <Btn variant="primary" size="sm" onClick={() => onMake(t.template!)}>
                Make the graphic
              </Btn>
            </div>
          </Panel>
        )}

        <Panel tour="idea-hooks">
          <PanelHeader title="Hooks to try" tip="Say or show one of these in the first second." />
          <div className="divide-y divide-line">
            {t.hooks.map((h) => (
              <div key={h} className="px-4 py-3 flex items-center justify-between gap-3">
                <span className="text-[14px] text-ink">{h}</span>
                <CopyBtn text={h} />
              </div>
            ))}
          </div>
        </Panel>

        <Panel tour="idea-steps">
          <PanelHeader title="How to make it" />
          <ol className="p-4 space-y-3">
            {t.steps.map((s, i) => (
              <li key={i} className="flex gap-3 text-[14px] leading-[1.55] text-ink">
                <span className="w-6 h-6 shrink-0 rounded-full bg-ink text-white text-[12px] font-semibold grid place-items-center">
                  {i + 1}
                </span>
                <span>{s}</span>
              </li>
            ))}
          </ol>
        </Panel>

        <div data-tour="idea-caption" className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Panel>
            <PanelHeader title="Caption" right={<CopyBtn text={t.caption} />} />
            <p className="p-4 text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap">
              {t.caption}
            </p>
          </Panel>
          <Panel>
            <PanelHeader title="Hashtags" right={<CopyBtn text={t.hashtags} />} />
            <p className="p-4 text-[13.5px] leading-[1.6] text-violet">{t.hashtags}</p>
          </Panel>
        </div>

        <Panel tour="idea-angles">
          <PanelHeader title="Angle it" />
          <div className="divide-y divide-line">
            {t.angles.map((a) => (
              <div key={a.niche} className="px-4 py-3">
                <div className="text-[12px] font-semibold text-secondary">{a.niche}</div>
                <div className="text-[14px] text-ink">{a.how}</div>
              </div>
            ))}
          </div>
        </Panel>

        {other && (
          <p className="text-[12.5px] text-muted">
            {platform === "instagram" ? "On TikTok: " : "On Instagram: "}
            {other}
          </p>
        )}
        <Actions id={t.id} marks={marks} toggle={toggle} />
      </div>
    </div>
  );
}

function StoryDetail({
  t,
  data,
  backLabel,
  marks,
  toggle,
  back,
  onMake,
  header,
}: {
  t: StoryIdea;
  data: StudioData | null;
  backLabel: string;
  back: () => void;
  onMake: (template: string) => void;
  header: React.ReactNode;
} & MarksProps) {
  return (
    <div className="space-y-5">
      {header}
      <div className="space-y-5 max-w-[760px]">
        <Back onClick={back} label={backLabel} />
        <div data-tour="story-head" className="space-y-2">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11.5px] uppercase tracking-wide text-muted">
              Instagram story set · {t.frames.length} frames
            </span>
            {t.for.map((f) => (
              <Tag key={f} tone="violet" dot={false}>
                {f}
              </Tag>
            ))}
          </div>
          <h2 className="text-[24px] font-semibold leading-tight text-ink">{t.name}</h2>
          <p className="text-[14px] leading-[1.6] text-secondary">{t.goal}</p>
          <p className="text-[13px] text-muted">Best time: {t.when}.</p>
        </div>

        <ReadyToPost idea={t} data={data} />

        {t.template && (
          <Panel tour="story-make">
            <div className="p-4 flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[13.5px] text-ink">
                Make the first frame in the Story studio.
              </span>
              <Btn variant="primary" size="sm" onClick={() => onMake(t.template!)}>
                Make the graphic
              </Btn>
            </div>
          </Panel>
        )}

        <Panel tour="story-frames">
          <PanelHeader title="The frames, in order" />
          <ol className="p-4 space-y-4">
            {t.frames.map((f, i) => (
              <li key={i} className="flex gap-3 items-start">
                <span className="w-6 h-6 shrink-0 rounded-full bg-ink text-white text-[12px] font-semibold grid place-items-center">
                  {i + 1}
                </span>
                <span className="flex-1 min-w-0">
                  <span className="block text-[14px] leading-[1.5] text-ink">{f.text}</span>
                  {f.note && <span className="block text-[12.5px] text-muted">{f.note}</span>}
                  {f.sticker && (
                    <Tag tone="gold" dot={false} className="mt-1">
                      {STICKER_LABEL[f.sticker]}
                    </Tag>
                  )}
                </span>
              </li>
            ))}
          </ol>
        </Panel>

        <Panel>
          <div className="p-4 text-[13.5px] leading-[1.6]">
            <span className="font-semibold text-ink">Tip: </span>
            <span className="text-secondary">{t.tip}</span>
          </div>
        </Panel>
        <p className="text-[12.5px] text-muted">
          Stories disappear after 24 hours: add the best ones to a Highlight called &quot;The
          trip&quot; so new followers see them.
        </p>
        <Actions id={t.id} marks={marks} toggle={toggle} />
      </div>
    </div>
  );
}
