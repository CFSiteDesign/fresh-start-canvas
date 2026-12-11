import { useEffect, useMemo, useRef, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Panel, PanelHeader, Segmented, Tag, cn, toast } from "@/components/desk/kit";
import {
  LIBRARY,
  dailyShorts,
  libraryFile,
  libraryPoster,
  weeklyPicks,
  type LibraryItem,
} from "@/lib/library";
import { MM_INSTAGRAM } from "@/lib/good-times";

const NOT_INSTAGRAM =
  "This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.";
type Filter = "all" | "edit" | "clip" | "film";
export type Purpose = "giveaway" | "trip" | "allin";
/** `creator`: a creator ambassador (Amber), not at a uni: `uni` is their first name and the captions are in their voice. */
export type CaptionCtx = { uni: string; creator?: boolean; win: string | null; trip: { url: string; destination: string; weekly: string } | null };

/** What a video can be posted for, given what's live at their uni: the giveaway, their trip, ALL IN. */
export function videoPurposes(c: CaptionCtx) {
  return (["giveaway", "trip", "allin"] as const).filter((p) => (p !== "giveaway" || c.win) && (p !== "trip" || c.trip));
}

/** The purpose a video suits best, out of the ones open to them. */
export function bestPurpose(item: LibraryItem, c: CaptionCtx): Purpose {
  const options = videoPurposes(c);
  return item.for.find((f): f is Purpose => f !== "any" && options.includes(f as Purpose)) ?? options[0] ?? "allin";
}

/** A caption for a video, with their uni, link and trip in. */
export function videoCaption(item: LibraryItem, purpose: Purpose, c: CaptionCtx) {
  return purpose === "giveaway" && c.win
    ? `${item.hook} ${c.creator ? "I've teamed up with Mad Monkey: they're giving away" : `Mad Monkey are giving ${c.uni} students`} a free trip every term, plus 7 free nights every month. Free to enter: ${c.win}\n#ad @madmonkeyhostels ambassador\n${NOT_INSTAGRAM}`
    : purpose === "trip" && c.trip
      ? `${item.hook} ${c.creator ? `Come to ${c.trip.destination} with me` : `${c.uni}'s trip to ${c.trip.destination}`}: £50 holds your spot, the rest is ${c.trip.weekly}. ${c.trip.url}\n#ad @madmonkeyhostels ambassador`
      : `${item.hook} ALL IN trips: a crew of about 20, everything in, zero planning. DM me for dates.\n#ad @madmonkeyhostels ambassador`;
}

const KIND_LABEL = { edit: "Our edit", clip: "Clip", film: "Full film" } as const;

/** Mad Monkey's brand films, cut for phones: this week's picks, every clip and film, and the words to post them with. */
export function VideoLibrary({
  uni,
  creator = false,
  win,
  trip,
  region,
}: {
  uni: string;
  /** A creator ambassador: captions in their own voice. */
  creator?: boolean;
  /** Their giveaway link, when it's live. */
  win: string | null;
  trip: { url: string; destination: string; weekly: string } | null;
  region: "UK" | "US";
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const [showDrinks, setShowDrinks] = useState(region === "UK");
  useEffect(() => setShowDrinks(region === "UK"), [region]);
  const avoid = !showDrinks;
  const picks = useMemo(() => weeklyPicks(undefined, avoid), [avoid]);
  const pool = LIBRARY.filter((i) => !(avoid && i.drinks));
  const list = pool.filter((i) => filter === "all" || i.kind === filter);
  // Today's short has its own panel at the top of Marketing (TodaysShort), so the library opens on this week's pick.
  const [open, setOpen] = useState<string>(picks[0]!.id);
  const item = pool.find((i) => i.id === open) ?? picks[0]!;
  const detail = useRef<HTMLDivElement>(null);

  function pick(id: string) {
    setOpen(id);
    if (typeof window !== "undefined" && window.innerWidth < 900)
      setTimeout(() => detail.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  }

  return (
    <Panel tour="video-library">
      <PanelHeader
        title="Video library"
        tip="Mad Monkey's own films, cut for phones. Mad Monkey made them, so they're yours to post."
        right={<Tag tone="muted" dot={false}>{`${pool.length} videos`}</Tag>}
      />
      <div className="p-4 space-y-5">
        <p className="text-[13.5px] leading-[1.55] text-secondary">
          Made from Mad Monkey&apos;s brand films. Clips and our edits have no sound: add a trending
          sound in Instagram or TikTok, it helps them get seen. Full films keep their own sound.
        </p>

        <div>
          <div className="pb-2 text-[11.5px] uppercase tracking-wide text-muted">This week&apos;s picks</div>
          <div className="grid grid-cols-3 items-start gap-3 max-w-[520px]">
            {picks.map((i) => (
              <Card key={i.id} item={i} on={i.id === item.id} onPick={pick} big />
            ))}
          </div>
        </div>

        <div ref={detail} className="scroll-mt-24">
          <Detail item={item} uni={uni} creator={creator} win={win} trip={trip} />
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <Segmented
            id="library-filter"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All", count: pool.length },
              { value: "edit", label: "Our edits", count: pool.filter((i) => i.kind === "edit").length },
              { value: "clip", label: "Clips", count: pool.filter((i) => i.kind === "clip").length },
              { value: "film", label: "Full films", count: pool.filter((i) => i.kind === "film").length },
            ]}
          />
          {region === "US" && (
            <label className="flex items-center gap-2 text-[13px] text-secondary">
              <input
                type="checkbox"
                checked={showDrinks}
                onChange={(e) => setShowDrinks(e.target.checked)}
              />
              Include videos with drinks in shot
            </label>
          )}
        </div>
        <div className="grid grid-cols-3 items-start min-[560px]:grid-cols-4 min-[900px]:grid-cols-6 gap-3">
          {list.map((i) => (
            <Card key={i.id} item={i} on={i.id === item.id} onPick={pick} />
          ))}
        </div>
      </div>
    </Panel>
  );
}

/** Today's short, near the top of Marketing: a new one every day, the same for every ambassador (none has drinks in
 *  shot), so there's always something to post. The next few are there to look ahead to. */
export function TodaysShort({
  uni,
  creator = false,
  win,
  trip,
}: {
  uni: string;
  creator?: boolean;
  win: string | null;
  trip: { url: string; destination: string; weekly: string } | null;
}) {
  const daily = useMemo(() => dailyShorts(), []);
  const [open, setOpen] = useState<string>(daily.today.id);
  const item = [daily.today, ...daily.next].find((i) => i.id === open) ?? daily.today;
  return (
    <Panel tour="todays-short">
      <PanelHeader
        title="Today's short"
        tip="A new video every day, the same for every ambassador. Save it, add a trending sound, post it."
        right={
          <Tag tone="muted" dot={false}>
            {item.id === daily.today.id ? "Today" : "Coming up"}
          </Tag>
        }
      />
      <div className="p-4 space-y-4">
        <Detail item={item} uni={uni} creator={creator} win={win} trip={trip} />
        <div>
          <div className="pb-2 text-[11.5px] uppercase tracking-wide text-muted">Coming up</div>
          <div className="grid grid-cols-4 items-start gap-3 max-w-[520px]">
            <Card
              item={daily.today}
              on={daily.today.id === item.id}
              onPick={setOpen}
              badge="Today"
            />
            {daily.next.map((i, j) => (
              <Card
                key={i.id}
                item={i}
                on={i.id === item.id}
                onPick={setOpen}
                badge={dayLabel(j + 1)}
              />
            ))}
          </div>
        </div>
      </div>
    </Panel>
  );
}

/** "Tomorrow", then the weekday: when a coming short is up. */
function dayLabel(ahead: number) {
  if (ahead === 1) return "Tomorrow";
  return new Date(Date.now() + ahead * 86_400_000).toLocaleDateString("en-GB", {
    weekday: "short",
    timeZone: "Europe/London",
  });
}

function Card({
  item,
  on,
  onPick,
  big,
  badge,
}: {
  item: LibraryItem;
  on: boolean;
  onPick: (id: string) => void;
  big?: boolean;
  /** Replaces the kind label, e.g. "Today". */
  badge?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => onPick(item.id)}
      aria-pressed={on}
      className="text-left min-w-0"
    >
      <span
        className={cn(
          "relative block w-full overflow-hidden rounded-lg bg-ink border-2",
          item.shape === "4:5" ? "aspect-[4/5]" : "aspect-[9/16]",
          on ? "border-ink ring-2 ring-gold" : "border-transparent",
        )}
      >
        <img
          src={libraryPoster(item)}
          alt=""
          loading="lazy"
          className="h-full w-full object-cover"
        />
        <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10.5px] font-medium text-white">
          {badge ?? KIND_LABEL[item.kind]}
        </span>
        <span className="absolute right-1.5 bottom-1.5 rounded bg-black/70 px-1.5 py-0.5 text-[10.5px] tabular-nums text-white">
          {item.seconds}s{item.sound ? " · sound" : ""}
        </span>
      </span>
      <span
        className={cn(
          "mt-1 block leading-tight",
          big ? "text-[12.5px]" : "text-[12px]",
          on ? "font-semibold text-ink" : "text-secondary",
        )}
      >
        {item.title}
      </span>
    </button>
  );
}

function Detail({
  item,
  uni,
  creator,
  win,
  trip,
}: {
  item: LibraryItem;
  uni: string;
  creator: boolean;
  win: string | null;
  trip: { url: string; destination: string; weekly: string } | null;
}) {
  const ctx = { uni, creator, win, trip };
  const options = videoPurposes(ctx);
  const preferred = bestPurpose(item, ctx);
  const [purpose, setPurpose] = useState<Purpose>(preferred);
  useEffect(() => setPurpose(preferred), [item.id, preferred]);
  const caption = videoCaption(item, purpose, ctx);

  // The file's fetched when they open it, so tapping Save opens the share sheet straight away (a phone needs that).
  const src = libraryFile(item);
  const name = `mad-monkey-${item.id}.mp4`;
  const [file, setFile] = useState<File | null>(null);
  useEffect(() => {
    let live = true;
    setFile(null);
    fetch(src)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => live && setFile(new File([b], name, { type: "video/mp4" })))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [src, name]);
  const canShare =
    !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });

  function save() {
    if (file && canShare) {
      navigator.share({ files: [file], title: "Mad Monkey" }).catch(() => undefined);
      return;
    }
    const a = Object.assign(document.createElement("a"), {
      href: file ? URL.createObjectURL(file) : src,
      download: name,
    });
    document.body.append(a);
    a.click();
    a.remove();
    if (file) setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    else toast("Downloading the video…");
  }

  const steps = [
    canShare ? "Tap Share or save, then Save Video." : "Save it to your phone.",
    "Open Instagram or TikTok and pick it from your camera roll.",
    item.sound ? "It has its own sound. If it's muted, add one from the app." : "Add a trending sound.",
    ...(item.words ? [] : item.onScreen ? ["Add the words below on screen."] : []),
    purpose === "allin"
      ? "Post it, and tell people to DM you."
      : "On a story, add the link sticker. On a post, say link in bio.",
    // Kyle Kenny (Mad Monkey), 11 Dec 2026: "make sure all the content is tagging our pages so I can view".
    `On a story, add a mention sticker for ${MM_INSTAGRAM} so Mad Monkey sees it. On a post, the caption tags them.`,
  ];

  return (
    <div className="grid grid-cols-1 min-[700px]:grid-cols-[minmax(0,260px)_1fr] gap-5 items-start rounded-xl sq bg-surface-2 p-4">
      <video
        key={src}
        src={src}
        poster={libraryPoster(item)}
        controls
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        className={cn(
          "w-full max-w-[260px] mx-auto rounded-xl sq bg-black",
          item.shape === "4:5" ? "aspect-[4/5]" : "aspect-[9/16]",
        )}
      />
      <div className="space-y-4 min-w-0">
        <div>
          <div className="text-[15px] font-semibold text-ink">{item.title}</div>
          <div className="text-[12.5px] text-muted">
            {KIND_LABEL[item.kind]} · {item.seconds} seconds · {item.shape}
            {item.dest !== "Any" ? ` · ${item.dest}` : ""}
            {item.sound ? " · has sound" : " · no sound"}
          </div>
        </div>
        <Btn variant="primary" onClick={save}>
          {canShare ? "Share or save" : "Save video"}
        </Btn>
        {!item.words && item.onScreen && (
          <div className="rounded-xl sq bg-surface p-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-secondary">Words to put on screen</span>
              <CopyBtn text={item.onScreen} />
            </div>
            <p className="text-[14px] font-semibold text-ink">{item.onScreen}</p>
          </div>
        )}
        <div className="rounded-xl sq bg-surface p-3 space-y-2">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[12px] font-medium text-secondary">Caption</span>
            <div className="flex items-center gap-2 flex-wrap min-w-0">
              {options.length > 1 && (
                <Segmented
                  id={`library-caption-${item.id}`}
                  value={purpose}
                  onChange={setPurpose}
                  options={options.map((o) => ({
                    value: o,
                    label: o === "giveaway" ? "Giveaway" : o === "trip" ? (creator ? "Your trip" : "Uni trip") : "ALL IN",
                  }))}
                />
              )}
              <CopyBtn text={caption} />
            </div>
          </div>
          <p className="text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap">{caption}</p>
        </div>
        <ol className="list-decimal pl-5 space-y-1 text-[13px] leading-[1.5] text-secondary">
          {steps.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ol>
      </div>
    </div>
  );
}
