import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Icon, Panel, PanelHeader, Tag, cn, toast } from "@/components/desk/kit";
import {
  build,
  shown,
  startingPhotos,
  templateFor,
  useStudioData,
} from "@/components/portal/StoryStudio";
import { bestPurpose, videoCaption, type CaptionCtx } from "@/components/portal/VideoLibrary";
import { db } from "@/lib/db";
import { LIBRARY, libraryFile, libraryPoster, type LibraryItem } from "@/lib/library";
import { autoPushes, livePushes, type Push } from "@/lib/pushes";
import {
  PHOTOS,
  canvasToBlob,
  posterThumb,
  renderPoster,
  type Poster,
} from "@/lib/story-art";
import { missing, type Opts } from "@/lib/story-templates";

const EVERY_MS = 7000;

type Slide =
  | { push: Push; kind: "design"; poster: Poster; caption: string }
  | { push: Push; kind: "video"; video: LibraryItem; caption: string };

/** What Ewan is pushing this week, as a carousel that moves on its own: each slide made for this ambassador. */
export function PushCarousel({ demo }: { demo?: boolean | undefined }) {
  const { data, region } = useStudioData(demo);
  const avoidDrinks = region === "US";
  const pushesQ = useQuery({
    queryKey: ["marketing-pushes"],
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data: rows, error } = await db.from("marketing_pushes").select("*");
      // Until the table is on the database, the carousel makes its own picks.
      return error ? [] : ((rows ?? []) as Push[]);
    },
  });

  const destination = data?.trip?.destination ?? null;
  const chosen = livePushes(pushesQ.data ?? [], destination);
  const fromEwan = chosen.length > 0;

  const slides = useMemo<Slide[]>(() => {
    if (!data) return [];
    const pushes = fromEwan ? chosen : autoPushes(destination, undefined, avoidDrinks);
    const pool = PHOTOS.filter((p) => !(avoidDrinks && p.drinks));
    const ctx: CaptionCtx = {
      uni: data.uniShort,
      creator: data.creator,
      win: data.giveaway?.url ?? null,
      trip: data.trip ? { url: data.trip.url, destination: data.trip.destination, weekly: data.trip.weeklyHook } : null,
    };
    const out: Slide[] = [];
    for (const push of pushes) {
      if (push.kind === "video") {
        const video = LIBRARY.find((i) => i.id === push.item);
        if (!video || (avoidDrinks && video.drinks)) continue;
        out.push({ push, kind: "video", video, caption: videoCaption(video, bestPurpose(video, ctx), ctx) });
        continue;
      }
      const t = templateFor(push.item);
      if (!t || missing(t, data) || !shown(t, data)) continue;
      const { photo, photoB } = startingPhotos(t, data, pool, avoidDrinks, "");
      const o: Opts = { photo, photoB, accent: t.accent, format: "story", qr: false, day: 1, allInSlug: "" };
      const b = build(t, data, o, { ad: true });
      if (b.poster) out.push({ push, kind: "design", poster: b.poster, caption: b.caption });
    }
    return out;
    // `chosen` is rebuilt every render; its contents are what matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, JSON.stringify(chosen), fromEwan, destination, avoidDrinks]);

  const [at, setAt] = useState(0);
  const [paused, setPaused] = useState(false);
  useEffect(() => setAt(0), [slides.length]);
  useEffect(() => {
    if (paused || slides.length < 2) return;
    const id = setInterval(() => setAt((i) => (i + 1) % slides.length), EVERY_MS);
    return () => clearInterval(id);
  }, [paused, slides.length]);

  if (!data || !slides.length) return null;
  const go = (i: number) => setAt((i + slides.length) % slides.length);

  return (
    <Panel tour="marketing-pushes">
      <PanelHeader
        title={fromEwan ? "Ewan's pushing this week" : "Post this week"}
        tip="Made for you: your uni, your link and your trip are already in. Save it, copy the caption, post."
        right={<Tag tone="muted" dot={false}>{`${at + 1} of ${slides.length}`}</Tag>}
      />
      <div
        className="relative overflow-hidden"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onTouchStart={() => setPaused(true)}
        onFocus={() => setPaused(true)}
      >
        <div
          className="flex transition-transform duration-500 ease-out"
          style={{ transform: `translateX(-${at * 100}%)` }}
        >
          {slides.map((s, i) => (
            <div key={s.push.id} className="w-full shrink-0" aria-hidden={i !== at}>
              <SlideView slide={s} on={i === at} file={`mad-monkey-${(data.uniShort || "story").toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${s.push.item}`} />
            </div>
          ))}
        </div>
        {slides.length > 1 && (
          <div className="flex items-center justify-between gap-3 px-4 pb-4">
            <div className="flex gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.push.id}
                  type="button"
                  aria-label={`Slide ${i + 1}`}
                  onClick={() => {
                    setPaused(true);
                    go(i);
                  }}
                  className={cn("h-2 rounded-full transition-all", i === at ? "w-6 bg-ink" : "w-2 bg-line-strong")}
                />
              ))}
            </div>
            <div className="flex gap-2">
              <Btn size="sm" variant="ghost" aria-label="Previous" onClick={() => { setPaused(true); go(at - 1); }}>
                ←
              </Btn>
              <Btn size="sm" variant="ghost" aria-label="Next" onClick={() => { setPaused(true); go(at + 1); }}>
                →
              </Btn>
            </div>
          </div>
        )}
      </div>
    </Panel>
  );
}

function SlideView({ slide, on, file }: { slide: Slide; on: boolean; file: string }) {
  const [thumb, setThumb] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const canvas = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (slide.kind !== "design") return;
    let live = true;
    posterThumb(slide.poster, 360)
      .then((u) => live && setThumb(u))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [slide]);

  async function saveDesign() {
    if (slide.kind !== "design") return;
    setBusy(true);
    try {
      canvas.current ??= document.createElement("canvas");
      await renderPoster(canvas.current, slide.poster);
      const blob = await canvasToBlob(canvas.current);
      const f = new File([blob], `${file}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [f] })) {
        await navigator.share({ files: [f], title: "Mad Monkey" }).catch(() => undefined);
      } else {
        const url = URL.createObjectURL(blob);
        const a = Object.assign(document.createElement("a"), { href: url, download: f.name });
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch {
      toast.error("Couldn't save that. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid grid-cols-[minmax(0,150px)_1fr] min-[700px]:grid-cols-[200px_1fr] gap-4 p-4 items-start">
      <div className="aspect-[9/16] w-full overflow-hidden rounded-xl sq bg-ink">
        {slide.kind === "video" ? (
          on ? (
            <video
              src={libraryFile(slide.video)}
              poster={libraryPoster(slide.video)}
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              className="h-full w-full object-cover"
            />
          ) : (
            <img src={libraryPoster(slide.video)} alt="" className="h-full w-full object-cover" loading="lazy" />
          )
        ) : thumb ? (
          <img src={thumb} alt="" className="h-full w-full object-cover" />
        ) : (
          <span className="block h-full w-full skeleton" />
        )}
      </div>
      <div className="min-w-0 space-y-3">
        <div>
          <div className="text-[11.5px] uppercase tracking-wide text-muted">
            {slide.kind === "video" ? (slide.video.sound ? "Video, with sound" : "Video: add a trending sound") : "Story, made for you"}
          </div>
          <div className="text-[16px] font-semibold leading-tight text-ink">{slide.push.title}</div>
          {slide.push.note && <p className="mt-1 text-[13.5px] leading-[1.5] text-secondary">{slide.push.note}</p>}
        </div>
        <div className="rounded-xl sq bg-surface-2 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-secondary">Caption</span>
            <CopyBtn text={slide.caption} />
          </div>
          <p className="text-[13px] leading-[1.55] text-ink whitespace-pre-wrap line-clamp-5">{slide.caption}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {slide.kind === "design" ? (
            <Btn variant="primary" size="sm" onClick={saveDesign} disabled={busy}>
              {busy ? "Saving…" : "Save the story"}
            </Btn>
          ) : (
            <a
              href={libraryFile(slide.video)}
              download={`${file}.mp4`}
              className="btn-base h-8 px-3 rounded-full bg-ink text-white text-[12.5px] hover:opacity-90"
            >
              Save the video <Icon name="external" className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
