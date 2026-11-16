import { useEffect, useMemo, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Panel, PanelHeader, cn, toast } from "@/components/desk/kit";
import { build, shown, startingPhotos, templateFor } from "@/components/portal/StoryStudio";
import {
  bestPurpose,
  videoCaption,
  videoPurposes,
  type CaptionCtx,
  type Purpose,
} from "@/components/portal/VideoLibrary";
import type { ContentIdea, StoryIdea } from "@/lib/content-ideas";
import { libraryFile, libraryPoster, type LibraryItem } from "@/lib/library";
import { kitFor } from "@/lib/post-kit";
import { canSaveToPhone, fileSlug, saveFiles } from "@/lib/save-files";
import {
  PHOTOS,
  canvasToBlob,
  posterThumb,
  renderPoster,
  type Format,
  type Poster,
} from "@/lib/story-art";
import { missing, type Opts, type StudioData, type Template } from "@/lib/story-templates";

export type IdeaLike = ContentIdea | StoryIdea;

export type Ready = {
  video: LibraryItem;
  caption: string;
  design: { template: Template; poster: Poster; caption: string } | null;
};

export const captionCtx = (d: StudioData): CaptionCtx => ({
  uni: d.uniShort,
  creator: d.creator,
  win: d.giveaway?.url ?? null,
  trip: d.trip
    ? { url: d.trip.url, destination: d.trip.destination, weekly: d.trip.weeklyHook }
    : null,
});

/** What the idea's for decides the video's caption: the giveaway, their trip, or ALL IN, when it's live for them. */
function purposeFor(idea: IdeaLike, video: LibraryItem, ctx: CaptionCtx): Purpose {
  const open = videoPurposes(ctx);
  if (idea.for.includes("Giveaway") && open.includes("giveaway")) return "giveaway";
  if (idea.for.includes("Uni trip") && open.includes("trip")) return "trip";
  return bestPurpose(video, ctx);
}

/** The video and the design for an idea, made for this ambassador: the first design that works with what's live.
 *  Designs in `used` are passed over while there's another one (so a week's posts don't repeat). */
export function readyFor(
  idea: IdeaLike,
  d: StudioData,
  format: Format = "story",
  used: ReadonlySet<string> = new Set(),
): Ready {
  const avoidDrinks = d.region === "US";
  const kit = kitFor(idea.id, { destination: d.trip?.destination ?? null, avoidDrinks });
  const video = kit.videos[0]!;
  const pool = PHOTOS.filter((p) => !(avoidDrinks && p.drinks));
  let design: Ready["design"] = null;
  const order = [...kit.designs.filter((x) => !used.has(x)), ...kit.designs.filter((x) => used.has(x))];
  for (const id of order) {
    const t = templateFor(id);
    if (!t || missing(t, d) || !shown(t, d)) continue;
    const { photo, photoB } = startingPhotos(t, d, pool, avoidDrinks, "");
    const o: Opts = { photo, photoB, accent: t.accent, format, qr: false, day: 1, allInSlug: "" };
    const b = build(t, d, o, { ad: true });
    if (b.poster) {
      design = { template: t, poster: b.poster, caption: b.caption };
      break;
    }
  }
  const ctx = captionCtx(d);
  return { video, caption: videoCaption(video, purposeFor(idea, video, ctx), ctx), design };
}

export function useReady(idea: IdeaLike | null, d: StudioData | null): Ready | null {
  return useMemo(() => (idea && d ? readyFor(idea, d) : null), [idea, d]);
}

/** A design as a full-size PNG, ready to share. */
export async function designFile(poster: Poster, name: string): Promise<File> {
  const canvas = document.createElement("canvas");
  await renderPoster(canvas, poster);
  return new File([await canvasToBlob(canvas)], name, { type: "image/png" });
}

export async function videoFile(v: LibraryItem, name: string): Promise<File> {
  const r = await fetch(libraryFile(v));
  if (!r.ok) throw new Error(String(r.status));
  return new File([await r.blob()], name, { type: "video/mp4" });
}

export function DesignThumb({ poster, className }: { poster: Poster; className?: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    setSrc(null);
    posterThumb(poster, 300)
      .then((u) => live && setSrc(u))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [poster]);
  return src ? (
    <img src={src} alt="" className={cn("h-full w-full object-cover", className)} />
  ) : (
    <span className={cn("block h-full w-full skeleton", className)} />
  );
}

/** "Ready to post", on an idea's page: its video and its design, made for them, each one tap from the camera roll. */
export function ReadyToPost({ idea, data }: { idea: IdeaLike; data: StudioData | null }) {
  const ready = useReady(idea, data);
  const slug = fileSlug(`mad-monkey ${data?.uniShort ?? ""} ${idea.id}`);
  // Both files are made as the page opens, so a tap on Save opens the share sheet straight away (phones need that).
  // Keyed on what's in them, not the object: the uni table refreshes every couple of minutes.
  const [vid, setVid] = useState<File | null>(null);
  const [img, setImg] = useState<File | null>(null);
  const video = ready?.video ?? null;
  const designKey = JSON.stringify(ready?.design?.poster ?? null);
  useEffect(() => {
    if (!video) return;
    let live = true;
    setVid(null);
    videoFile(video, `${slug}.mp4`)
      .then((f) => live && setVid(f))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [video, slug]);
  useEffect(() => {
    const poster = JSON.parse(designKey) as Poster | null;
    if (!poster) return;
    let live = true;
    setImg(null);
    designFile(poster, `${slug}.png`)
      .then((f) => live && setImg(f))
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [designKey, slug]);

  if (!ready) return null;
  const both = [vid, img].filter((f): f is File => !!f);
  async function save(files: File[]) {
    if (!files.length) return toast("Still getting it ready. Try again in a second.");
    await saveFiles(files);
  }

  return (
    <Panel tour="ready-to-post">
      <PanelHeader
        title="Ready to post"
        tip="A video and a design for this idea, with your uni, link and trip already in. Save them, then post."
        right={
          canSaveToPhone(both) && both.length === 2 ? (
            <Btn size="sm" variant="primary" onClick={() => save(both)}>
              Save both
            </Btn>
          ) : undefined
        }
      />
      <div className="p-4 grid grid-cols-1 min-[760px]:grid-cols-[minmax(0,400px)_1fr] gap-4 items-start">
        <div className="grid grid-cols-2 gap-3">
          <figure className="min-w-0 space-y-2">
            <div className="aspect-[9/16] overflow-hidden rounded-xl sq bg-ink">
              <video
                src={libraryFile(ready.video)}
                poster={libraryPoster(ready.video)}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="h-full w-full object-cover"
              />
            </div>
            <figcaption className="text-[12px] leading-tight text-secondary">
              <span className="block font-semibold text-ink">{ready.video.title}</span>
              {ready.video.sound ? "Has its own sound" : "Add a trending sound"}
            </figcaption>
            <Btn
              size="sm"
              className="w-full"
              onClick={() => save(vid ? [vid] : [])}
              disabled={!vid}
            >
              {vid ? "Save video" : "Getting it…"}
            </Btn>
          </figure>
          {ready.design ? (
            <figure className="min-w-0 space-y-2">
              <div className="aspect-[9/16] overflow-hidden rounded-xl sq bg-ink">
                <DesignThumb poster={ready.design.poster} />
              </div>
              <figcaption className="text-[12px] leading-tight text-secondary">
                <span className="block font-semibold text-ink">{ready.design.template.label}</span>
                Story size, made for you
              </figcaption>
              <Btn
                size="sm"
                className="w-full"
                onClick={() => save(img ? [img] : [])}
                disabled={!img}
              >
                {img ? "Save design" : "Making it…"}
              </Btn>
            </figure>
          ) : (
            <p className="text-[12.5px] text-muted self-center">
              The design for this one needs your trip or giveaway to be live.
            </p>
          )}
        </div>
        <div className="rounded-xl sq bg-surface-2 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-secondary">Caption for the video</span>
            <CopyBtn text={ready.caption} />
          </div>
          <p className="text-[13px] leading-[1.55] text-ink whitespace-pre-wrap">{ready.caption}</p>
        </div>
      </div>
    </Panel>
  );
}
