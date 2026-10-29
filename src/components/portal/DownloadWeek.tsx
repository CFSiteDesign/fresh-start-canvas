import { useEffect, useState } from "react";

import { CopyBtn } from "@/components/concierge/Reply";
import { Btn, Panel, PanelHeader, toast } from "@/components/desk/kit";
import { designFile, readyFor, videoFile, type IdeaLike } from "@/components/portal/ReadyToPost";
import { CONTENT_IDEAS, STORY_IDEAS, type PlanDay } from "@/lib/content-ideas";
import { libraryPoster } from "@/lib/library";
import { canSaveToPhone, download, fileSlug, saveFiles } from "@/lib/save-files";
import type { StudioData } from "@/lib/story-templates";
import { zip } from "@/lib/zip";

type Post = {
  day: string;
  label: string;
  idea: string;
  /** The design or the video to post that day. */
  file: File;
  preview: string;
  video: boolean;
  /** Carousel and photo days are feed posts (4:5); the rest fill the screen. */
  feed: boolean;
  hook: string | null;
  caption: string;
};

const find = (id: string): IdeaLike | undefined =>
  CONTENT_IDEAS.find((i) => i.id === id) ?? STORY_IDEAS.find((s) => s.id === id);

/** This week's seven posts, made for them in one go: designs for the story and carousel days, videos for the
 *  TikTok and Reel days, and every caption. A phone saves them all to the camera roll; a laptop gets one zip. */
export function DownloadWeek({
  plan,
  data,
  week,
}: {
  plan: PlanDay[];
  data: StudioData | null;
  week: number;
}) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [making, setMaking] = useState<number | null>(null);
  // A new week (or another ambassador) means new posts.
  useEffect(() => {
    setPosts((p) => {
      p?.forEach((x) => !x.video && URL.revokeObjectURL(x.preview));
      return null;
    });
  }, [week, data?.uniShort]);

  async function make() {
    if (!data) return;
    setMaking(0);
    const out: Post[] = [];
    // No design twice in one week: a day passes over one that's been used while it has another.
    const used = new Set<string>();
    try {
      for (const [n, p] of plan.entries()) {
        setMaking(n + 1);
        const idea = find(p.id);
        if (!idea) continue;
        const name = `${n + 1}-${p.day.toLowerCase()}-${fileSlug(idea.name).slice(0, 40)}`;
        const story = "frames" in idea;
        const isVideo = !story && idea.media === "video";
        const feed = !story && !isVideo;
        const ready = readyFor(idea, data, feed ? "post" : "story", used);
        const hook = story ? (idea.frames[0]?.text ?? null) : (idea.hooks[0] ?? null);
        if (isVideo) {
          const file = await videoFile(ready.video, `${name}.mp4`);
          out.push({
            day: p.day,
            label: p.label,
            idea: idea.name,
            file,
            preview: libraryPoster(ready.video),
            video: true,
            feed: false,
            hook,
            caption: ready.caption,
          });
        } else if (ready.design) {
          used.add(ready.design.template.id);
          const file = await designFile(ready.design.poster, `${name}.png`);
          const caption = story
            ? ready.design.caption
            : `${ready.design.caption}\n\n${idea.hashtags}`;
          out.push({
            day: p.day,
            label: p.label,
            idea: idea.name,
            file,
            preview: URL.createObjectURL(file),
            video: false,
            feed,
            hook,
            caption,
          });
        }
      }
      setPosts(out);
    } catch {
      toast.error("Couldn't make them all. Check your connection and try again.");
    } finally {
      setMaking(null);
    }
  }

  const files = posts?.map((p) => p.file) ?? [];
  const phone = canSaveToPhone(files);
  const captions = (posts ?? [])
    .map((p) =>
      [
        `${p.day}: ${p.label}`,
        p.idea,
        ...(p.hook ? [`Open with: ${p.hook}`] : []),
        "",
        p.caption,
      ].join("\n"),
    )
    .join("\n\n----------\n\n");

  async function zipAll() {
    const enc = new TextEncoder();
    const entries = await Promise.all(
      files.map(async (f) => ({ name: f.name, data: new Uint8Array(await f.arrayBuffer()) })),
    );
    entries.push({ name: "captions.txt", data: enc.encode(captions) });
    download(zip(entries), `mad-monkey-${fileSlug(data?.uniShort ?? "")}-week.zip`);
  }

  return (
    <Panel tour="download-week">
      <PanelHeader
        title="Download this week"
        tip="All seven posts, made with your uni, link and trip: the story designs, the videos and the captions."
        right={posts ? <CopyBtn text={captions} /> : undefined}
      />
      <div className="p-4 space-y-4">
        {!posts ? (
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <p className="text-[13.5px] text-secondary max-w-[460px]">
              Get the whole week in one go: four story designs, a carousel cover and two videos,
              with every caption written for you.
            </p>
            <Btn variant="primary" onClick={make} disabled={!data || making != null}>
              {making != null ? `Making ${making} of ${plan.length}…` : "Make this week's posts"}
            </Btn>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-4 min-[640px]:grid-cols-7 gap-2">
              {posts.map((p) => (
                <figure key={p.file.name} className="min-w-0">
                  <div className="aspect-[9/16] overflow-hidden rounded-lg bg-ink relative grid place-items-center">
                    <img
                      src={p.preview}
                      alt=""
                      className={p.feed ? "w-full aspect-[4/5] object-cover" : "h-full w-full object-cover"}
                    />
                    {p.video && (
                      <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 text-[10px] text-white">
                        ▶
                      </span>
                    )}
                  </div>
                  <figcaption className="mt-1 text-[11.5px] font-semibold text-ink">
                    {p.day}
                  </figcaption>
                </figure>
              ))}
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {phone ? (
                <Btn variant="primary" onClick={() => void saveFiles(files)}>
                  Save all {files.length} to your phone
                </Btn>
              ) : (
                <Btn variant="primary" onClick={() => void zipAll()}>
                  Download all (zip)
                </Btn>
              )}
              {phone && (
                <Btn onClick={() => void zipAll()} variant="ghost">
                  Or as a zip
                </Btn>
              )}
            </div>
            <p className="text-[12.5px] text-muted">
              {phone
                ? "Tap Save, then Save Images (or Save to Files). The captions are below: copy each one when you post it."
                : "The zip has every design and video, numbered by day, and captions.txt with the words."}
            </p>
            <details className="rounded-xl sq bg-surface-2 p-3">
              <summary className="cursor-pointer text-[13px] font-medium text-ink">
                The captions, day by day
              </summary>
              <ol className="mt-3 space-y-3">
                {posts.map((p) => (
                  <li key={p.file.name} className="space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-ink">
                        {p.day}: {p.idea}
                      </span>
                      <CopyBtn text={p.caption} />
                    </div>
                    {p.hook && (
                      <p className="text-[12.5px] text-secondary">Open with: “{p.hook}”</p>
                    )}
                    <p className="text-[12.5px] leading-[1.5] text-ink whitespace-pre-wrap">
                      {p.caption}
                    </p>
                  </li>
                ))}
              </ol>
            </details>
          </>
        )}
      </div>
    </Panel>
  );
}
